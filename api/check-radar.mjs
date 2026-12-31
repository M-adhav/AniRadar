import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { handleSchedule } from '@vercel/schedules'

function getFirebase() {
  if (getApps().length === 0) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT
    if (!raw) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT env var')
    const serviceAccount = JSON.parse(raw)
    initializeApp({
      credential: cert(serviceAccount),
    })
  }
  return { db: getFirestore(), messaging: getMessaging() }
}

const ANILIST_QUERY = `
query ($ids: [Int]) {
  Page(page: 1, perPage: 50) {
    media(id_in: $ids, type: ANIME) {
      id
      status
      startDate { year month day }
      nextAiringEpisode { episode airingAt }
      relations {
        edges {
          relationType
          node {
            id
            type
            format
            title { english romaji }
            startDate { year month day }
          }
        }
      }
    }
  }
}
`

async function fetchAniList(ids) {
  const map = new Map()
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50)
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { ids: chunk } }),
    })
    const json = await res.json()
    for (const m of json?.data?.Page?.media ?? []) {
      map.set(m.id, m)
    }
  }
  return map
}

function hasDate(d) {
  return Boolean(d && (d.year || d.month || d.day))
}

function formatDate(d) {
  if (!d?.year) return 'TBA'
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  if (d.month && d.day) return `${months[d.month - 1]} ${d.day}, ${d.year}`
  if (d.month) return `${months[d.month - 1]} ${d.year}`
  return `${d.year}`
}

export const POST = handleSchedule(async (metadata) => {
  console.log(`check-radar run ${metadata.executionId} at ${metadata.scheduledAt.toISOString()}`)
  const { db, messaging } = getFirebase()

  const usersSnap = await db.collection('users').get()
  const userEntries = []
  const allIds = new Set()

  for (const userDoc of usersSnap.docs) {
    const devicesSnap = await userDoc.ref.collection('devices').get()
    if (devicesSnap.empty) continue

    const raw = userDoc.data()?.data
    if (!raw) continue

    let parsed
    try {
      parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    } catch {
      continue
    }

    const animeList = Array.isArray(parsed?.anime) ? parsed.anime : []
    const removedSet = new Set(Array.isArray(parsed?.removed) ? parsed.removed : [])
    if (animeList.length === 0) continue

    for (const a of animeList) allIds.add(a.id)
    userEntries.push({
      uid: userDoc.id,
      ref: userDoc.ref,
      tokens: devicesSnap.docs.map((d) => d.id),
      animeList,
      removedSet,
      sentKeys: new Set(userDoc.data()?.notifiedKeys ?? []),
    })
  }

  if (allIds.size === 0) return

  const mediaMap = await fetchAniList([...allIds])
  const nowSec = Math.floor(Date.now() / 1000)

  for (const u of userEntries) {
    const ownedIds = new Set(u.animeList.map((a) => a.id))
    const alerts = []

    for (const item of u.animeList) {
      const live = mediaMap.get(item.id)
      if (!live) continue

      if (!hasDate(item.startDate) && hasDate(live.startDate)) {
        const key = `date:${item.id}:${live.startDate.year}-${live.startDate.month ?? 0}-${live.startDate.day ?? 0}`
        if (!u.sentKeys.has(key)) {
          u.sentKeys.add(key)
          alerts.push({
            title: `${item.title} — Release Date Announced`,
            body: `Premieres ${formatDate(live.startDate)}.`,
          })
        }
      }

      if ((item.watch ?? 'planned') === 'watching' && item.nextEp) {
        const airedAgo = nowSec - item.nextEp.airingAt
        if (airedAgo >= 0 && airedAgo <= 7200) {
          const key = `ep:${item.id}:${item.nextEp.episode}`
          if (!u.sentKeys.has(key)) {
            u.sentKeys.add(key)
            alerts.push({
              title: item.title,
              body: `Episode ${item.nextEp.episode} is out now!`,
            })
          }
        }
      }

      for (const edge of live.relations?.edges ?? []) {
        if (edge.relationType !== 'SEQUEL') continue
        const rel = edge.node
        if (!rel || rel.type !== 'ANIME') continue
        if (ownedIds.has(rel.id) || u.removedSet.has(rel.id)) continue

        const key = `sequel:${rel.id}`
        if (!u.sentKeys.has(key)) {
          u.sentKeys.add(key)
          const relTitle = rel.title?.english || rel.title?.romaji || 'New Season'
          const when = hasDate(rel.startDate) ? ` (${formatDate(rel.startDate)})` : ''
          alerts.push({
            title: `New Season Announced: ${item.title}`,
            body: `${relTitle}${when} was added to AniList.`,
          })
        }
      }
    }

    if (alerts.length === 0) continue

    for (const alert of alerts) {
      const response = await messaging.sendEachForMulticast({
        tokens: u.tokens,
        notification: { title: alert.title, body: alert.body },
      })

      response.responses.forEach((res, idx) => {
        if (!res.success && res.error?.code === 'messaging/registration-token-not-registered') {
          u.ref.collection('devices').doc(u.tokens[idx]).delete().catch(() => {})
        }
      })
    }

    await u.ref.set({ notifiedKeys: [...u.sentKeys].slice(-200) }, { merge: true })
  }
})
