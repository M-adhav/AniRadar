import { useEffect, useMemo, useState } from 'react'
import { PosterIcon, StarIcon } from './Icons.tsx'
import { useI18n } from './i18n.tsx'

export type ScheduleMedia = {
  id: number
  title: string
  cover: string | null
  format: string | null
  status: string | null
  startDate: { year: number | null; month: number | null; day: number | null } | null
  episodes: number | null
  nextEp: { episode: number; airingAt: number } | null
  description: string | null
  score: number | null
  malId: number | null
}

type AiringItem = {
  id: number
  airingAt: number
  episode: number
  media: ScheduleMedia
}

type RawAiring = {
  id: number
  airingAt: number
  episode: number
  media: {
    id: number
    isAdult: boolean
    title: { romaji: string | null; english: string | null }
    coverImage: { large: string | null }
    format: string | null
    status: string | null
    startDate: { year: number | null; month: number | null; day: number | null }
    episodes: number | null
    nextAiringEpisode: { episode: number; airingAt: number } | null
    description: string | null
    averageScore: number | null
    idMal: number | null
  }
}

const SCHEDULE_QUERY = `
query ($start: Int, $end: Int, $page: Int) {
  Page(page: $page, perPage: 50) {
    pageInfo { hasNextPage }
    airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
      id
      airingAt
      episode
      media {
        id
        isAdult
        title { romaji english }
        coverImage { large }
        format
        status
        startDate { year month day }
        episodes
        nextAiringEpisode { episode airingAt }
        description(asHtml: false)
        averageScore
        idMal
      }
    }
  }
}
`

function cleanDesc(text: string | null): string | null {
  if (!text) return null
  const clean = text
    .replace(/~!.*?!~/gs, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\(Source:.*?\)/gi, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (!clean) return null
  return clean.length > 900 ? `${clean.slice(0, 900).trimEnd()}…` : clean
}

function getLocalDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function buildWeekDays(): { key: string; date: Date }[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(today)
  start.setDate(today.getDate() - today.getDay()) // Sunday

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return { key: getLocalDayKey(d), date: d }
  })
}

async function fetchWeekSchedule(startSec: number, endSec: number): Promise<AiringItem[]> {
  const items: AiringItem[] = []
  for (let page = 1; page <= 5; page++) {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: SCHEDULE_QUERY,
        variables: { start: startSec, end: endSec, page },
      }),
    })
    if (!res.ok) throw new Error('Request failed')
    const json = (await res.json()) as {
      data?: {
        Page?: {
          pageInfo?: { hasNextPage: boolean }
          airingSchedules?: RawAiring[]
        }
      }
    }

    const batch = json.data?.Page?.airingSchedules ?? []
    for (const row of batch) {
      if (!row.media || row.media.isAdult) continue
      items.push({
        id: row.id,
        airingAt: row.airingAt,
        episode: row.episode,
        media: {
          id: row.media.id,
          title: row.media.title.english ?? row.media.title.romaji ?? 'Unknown title',
          cover: row.media.coverImage.large,
          format: row.media.format,
          status: row.media.status,
          startDate: row.media.startDate,
          episodes: row.media.episodes,
          nextEp: row.media.nextAiringEpisode,
          description: cleanDesc(row.media.description),
          score: row.media.averageScore,
          malId: row.media.idMal,
        },
      })
    }

    if (!json.data?.Page?.pageInfo?.hasNextPage) break
  }
  return items
}

type Props = {
  ownedIds: Set<number>
  adding: boolean
  onAdd: (anime: ScheduleMedia) => void
  onOpen: (id: number) => void
}

export default function ScheduleView({ ownedIds, adding, onAdd, onOpen }: Props) {
  const { lang, t } = useI18n()
  const days = useMemo(() => buildWeekDays(), [])
  const todayKey = useMemo(() => getLocalDayKey(new Date()), [])

  const [selectedDay, setSelectedDay] = useState(todayKey)
  const [onlyMine, setOnlyMine] = useState(false)
  const [items, setItems] = useState<AiringItem[] | null>(null)
  const [error, setError] = useState(false)
  const [retryTick, setRetryTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    const startSec = Math.floor(days[0].date.getTime() / 1000) - 1
    const endDate = new Date(days[6].date)
    endDate.setDate(endDate.getDate() + 1)
    const endSec = Math.floor(endDate.getTime() / 1000)

    fetchWeekSchedule(startSec, endSec)
      .then((data) => {
        if (!cancelled) {
          setItems(data)
          setError(false)
        }
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })

    return () => {
      cancelled = true
    }
  }, [days, retryTick])

  const dayFormatter = useMemo(
    () => new Intl.DateTimeFormat(lang, { weekday: 'short' }),
    [lang],
  )
  const timeFormatter = useMemo(
    () => new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }),
    [lang],
  )

  const grouped = useMemo(() => {
    const map = new Map<string, AiringItem[]>()
    for (const d of days) map.set(d.key, [])
    for (const item of items ?? []) {
      const key = getLocalDayKey(new Date(item.airingAt * 1000))
      const bucket = map.get(key)
      if (!bucket) continue
      if (onlyMine && !ownedIds.has(item.media.id)) continue
      bucket.push(item)
    }
    return map
  }, [days, items, onlyMine, ownedIds])

  const dayItems = grouped.get(selectedDay) ?? []

  return (
    <div className="schedule-view">
      <div className="day-strip" role="tablist" aria-label={t.schedule}>
        {days.map((day) => {
          const isActive = day.key === selectedDay
          const isToday = day.key === todayKey
          const count = grouped.get(day.key)?.length ?? 0

          return (
            <button
              key={day.key}
              role="tab"
              aria-selected={isActive}
              className={`day-pill${isActive ? ' active' : ''}${isToday ? ' today' : ''}`}
              onClick={() => setSelectedDay(day.key)}
            >
              <span className="day-name">{dayFormatter.format(day.date)}</span>
              <span className="day-num">{day.date.getDate()}</span>
              {items !== null && <span className="day-count">{count}</span>}
              {isToday && <span className="day-dot" aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      <div className="schedule-filters">
        <button
          className={!onlyMine ? 'chip active' : 'chip'}
          onClick={() => setOnlyMine(false)}
        >
          {t.allAiring}
        </button>
        <button
          className={onlyMine ? 'chip active' : 'chip'}
          onClick={() => setOnlyMine(true)}
        >
          {t.inMyList}
        </button>
      </div>

      {error ? (
        <div className="empty-state">
          <h3>{t.scheduleError}</h3>
          <p>{t.discoverErrorSub}</p>
          <button
            className="retry-button"
            onClick={() => {
              setError(false)
              setItems(null)
              setRetryTick((n) => n + 1)
            }}
          >
            {t.tryAgain}
          </button>
        </div>
      ) : items === null ? (
        <p className="search-message">{t.loading}</p>
      ) : dayItems.length === 0 ? (
        <div className="empty-state">
          <h3>{t.noAiringToday}</h3>
          <p>{onlyMine ? t.noMatchingSub : t.discoverErrorSub}</p>
        </div>
      ) : (
        <div className="anime-list">
          {dayItems.map((entry) => {
            const added = ownedIds.has(entry.media.id)
            const timeLabel = timeFormatter.format(new Date(entry.airingAt * 1000))
            const score = entry.media.score ? (entry.media.score / 10).toFixed(1) : null

            return (
              <div
                className={`anime-card schedule-row${added ? ' clickable' : ''}`}
                key={entry.id}
                onClick={(event) => {
                  if (!added) return
                  if ((event.target as HTMLElement).closest('button')) return
                  onOpen(entry.media.id)
                }}
              >
                <span className="schedule-time">{timeLabel}</span>

                <div className="anime-cover">
                  {entry.media.cover ? (
                    <img src={entry.media.cover} alt="" />
                  ) : (
                    <PosterIcon size={18} />
                  )}
                </div>

                <div className="anime-info">
                  <h3>{entry.media.title}</h3>
                  <p>
                    <span className="schedule-ep">
                      {t.epShort(entry.episode)}
                    </span>
                    {entry.media.format && (
                      <span>{entry.media.format.replace('_', ' ')}</span>
                    )}
                    {score && (
                      <span className="discover-score">
                        <StarIcon size={10} />
                        {score}
                      </span>
                    )}
                  </p>
                </div>

                <button
                  className="discover-add schedule-add"
                  disabled={added || adding}
                  onClick={() => onAdd(entry.media)}
                >
                  {added ? t.inList : adding ? t.adding : t.add}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
