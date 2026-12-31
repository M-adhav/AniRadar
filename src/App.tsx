import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db, logOut } from './firebase.ts'
import LoginModal from './LoginModal.tsx'
import SeasonDetail from './SeasonDetail.tsx'
import ScheduleView from './ScheduleView.tsx'
import { LanguageSelect, useI18n } from './i18n.tsx'
import {
  ArrowLeftIcon,
  BrandMark,
  ChevronRightIcon,
  CloseIcon,
  CloudIcon,
  CompassIcon,
  GridIcon,
  HomeIcon,
  ListIcon,
  PosterIcon,
  SearchIcon,
  StarIcon,
  UserIcon,
} from './Icons.tsx'
import {
  canNotify,
  clearNotifications,
  enableNotifications,
  registerPush,
  syncNotifications,
  type PlannedNotice,
} from './notifications.ts'
import './App.css'

type DateParts = {
  year: number | null
  month: number | null
  day: number | null
}

type NextEp = { episode: number; airingAt: number }

type Anime = {
  id: number
  title: string
  cover: string | null
  format: string | null
  status?: string | null
  startDate?: DateParts | null
  watch?: WatchStatus
  series?: number
  isNew?: boolean
  dateNote?: string
  episodes?: number | null
  nextEp?: NextEp | null
  description?: string | null
  score?: number | null
  malId?: number | null
}

type ApiBase = {
  id: number
  title: { romaji: string | null; english: string | null }
  coverImage: { large: string | null }
  startDate: DateParts
  status: string | null
  format: string | null
  episodes: number | null
  nextAiringEpisode: { episode: number; airingAt: number } | null
  description: string | null
  averageScore: number | null
  idMal: number | null
}

type ApiEdges = {
  edges: { relationType: string; node: ApiBase & { type: string } }[]
}

type ApiMedia = ApiBase & { relations?: ApiEdges }

type SearchState = 'idle' | 'loading' | 'done' | 'error'

type Tab = 'all' | 'upcoming' | 'airing' | 'finished'

type Page = 'home' | 'watchlist' | 'library' | 'discover' | 'profile'

type WatchStatus = 'watching' | 'planned' | 'completed'

type WatchFilter = WatchStatus | 'any'

const FIELDS = `
  id
  title { romaji english }
  coverImage { large }
  startDate { year month day }
  status
  format
  episodes
  nextAiringEpisode { episode airingAt }
  description(asHtml: false)
  averageScore
  idMal
`

const SEARCH_QUERY = `
query ($search: String) {
  Page(page: 1, perPage: 6) {
    media(search: $search, type: ANIME, isAdult: false, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
      ${FIELDS}
    }
  }
}
`

const IDS_QUERY = `
query ($ids: [Int]) {
  Page(page: 1, perPage: 50) {
    media(id_in: $ids, type: ANIME) {
      ${FIELDS}
    }
  }
}
`

const RELATIONS_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    ${FIELDS}
    relations {
      edges {
        relationType
        node { id type }
      }
    }
  }
}
`

const SEQUELS_QUERY = `
query ($ids: [Int]) {
  Page(page: 1, perPage: 50) {
    media(id_in: $ids, type: ANIME) {
      id
      relations {
        edges {
          relationType
          node {
            ${FIELDS}
            type
          }
        }
      }
    }
  }
}
`

const DISCOVER_QUERY = `
query ($season: MediaSeason, $year: Int, $status: MediaStatus, $sort: [MediaSort]) {
  Page(page: 1, perPage: 18) {
    media(type: ANIME, isAdult: false, format_in: [TV, ONA, MOVIE], season: $season, seasonYear: $year, status: $status, sort: $sort) {
      ${FIELDS}
    }
  }
}
`

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

const STATUS_LABELS: Record<string, string> = {
  NOT_YET_RELEASED: 'Not yet released',
  RELEASING: 'Releasing',
  FINISHED: 'Finished',
  CANCELLED: 'Cancelled',
  HIATUS: 'On hiatus',
}

const STORAGE_KEY = 'aniradar-watchlist'

// Anime you removed, so the radar does not add them back
const REMOVED_KEY = 'aniradar-removed'

// Remembers which account this device was last synced with
const LINK_KEY = 'aniradar-linked-user'

// Remembers if you turned notifications on
const NOTIFY_KEY = 'aniradar-notify'

// This phone's push address, so it can be removed when you sign out
const PUSH_TOKEN_KEY = 'aniradar-push-token'

function loadRemoved(): number[] {
  try {
    const saved = localStorage.getItem(REMOVED_KEY)
    return saved ? (JSON.parse(saved) as number[]) : []
  } catch {
    return []
  }
}

function rememberRemoved(id: number) {
  try {
    const removed = loadRemoved()
    if (!removed.includes(id)) removed.push(id)
    localStorage.setItem(REMOVED_KEY, JSON.stringify(removed))
  } catch {
    // Storage not available: nothing to remember
  }
}

// Which kinds of entries go into a series folder (seasons, movies, OVAs, specials)
const SEASON_FORMATS = ['TV', 'ONA', 'MOVIE', 'OVA', 'SPECIAL']

// Links that connect the parts of one series (sequels, side stories, specials)
const SERIES_LINKS = ['PREQUEL', 'SEQUEL', 'SIDE_STORY', 'PARENT']

// Safety limit for how many related entries we look through per anime
const MAX_RELATED = 30

// What the radar adds when it finds a new sequel
const RADAR_FORMATS = SEASON_FORMATS

function loadAnime(): Anime[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? (JSON.parse(saved) as Anime[]) : []
  } catch {
    return []
  }
}

// Combines two lists (anime with the same id are kept once, the cloud copy wins)
function mergeLists(local: Anime[], cloud: Anime[]): Anime[] {
  const byId = new Map<number, Anime>()
  for (const anime of local) byId.set(anime.id, anime)
  for (const anime of cloud) byId.set(anime.id, anime)
  return [...byId.values()]
}

// Cleans an AniList description: no spoilers, no tags, not too long
function cleanDescription(text: string | null): string | null {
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

function toAnime(media: ApiBase): Anime {
  return {
    id: media.id,
    title: media.title.english ?? media.title.romaji ?? 'Unknown title',
    cover: media.coverImage.large,
    format: media.format,
    status: media.status,
    startDate: media.startDate,
    episodes: media.episodes,
    nextEp: media.nextAiringEpisode,
    description: cleanDescription(media.description),
    score: media.averageScore,
    malId: media.idMal,
  }
}

async function anilist<T>(
  query: string,
  variables: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query, variables }),
    signal,
  })

  if (!response.ok) throw new Error('Request failed')

  const json = (await response.json()) as { data: T }
  return json.data
}

async function fetchMedia(
  query: string,
  variables: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<Anime[]> {
  const data = await anilist<{ Page: { media: ApiMedia[] } }>(
    query,
    variables,
    signal,
  )
  return data.Page.media.map(toAnime)
}

function dateKey(date?: DateParts | null) {
  if (!date || !date.year) return 99999999
  return date.year * 10000 + (date.month ?? 0) * 100 + (date.day ?? 0)
}

// Follows prequel/sequel links to find every season of a series
async function fetchFranchise(startId: number): Promise<Anime[]> {
  const visited = new Set<number>()
  const queue: number[] = [startId]
  const found: Anime[] = []

  while (queue.length > 0 && visited.size < MAX_RELATED) {
    const id = queue.shift()
    if (id === undefined || visited.has(id)) continue
    visited.add(id)

    const data = await anilist<{ Media: ApiMedia }>(RELATIONS_QUERY, { id })
    found.push(toAnime(data.Media))

    for (const edge of data.Media.relations?.edges ?? []) {
      const inSeries = SERIES_LINKS.includes(edge.relationType)

      if (inSeries && edge.node.type === 'ANIME') queue.push(edge.node.id)
    }
  }

  return found
    .filter(
      (anime) =>
        anime.id === startId ||
        (anime.format !== null && SEASON_FORMATS.includes(anime.format)),
    )
    .sort((a, b) => dateKey(a.startDate) - dateKey(b.startDate))
}

// The radar: finds sequels (new seasons or movies) that are not in your list yet
async function findNewSeasons(
  list: Anime[],
  skip: number[],
): Promise<Anime[]> {
  const known = new Set([...list.map((anime) => anime.id), ...skip])
  const seriesOf = new Map<number, number | undefined>(
    list.map((anime): [number, number | undefined] => [anime.id, anime.series]),
  )
  const found: Anime[] = []
  let toCheck = list.map((anime) => anime.id)

  for (let round = 0; round < 5 && toCheck.length > 0; round++) {
    const nextIds: number[] = []

    for (let i = 0; i < toCheck.length; i += 50) {
      const data = await anilist<{
        Page: { media: { id: number; relations?: ApiEdges }[] }
      }>(SEQUELS_QUERY, { ids: toCheck.slice(i, i + 50) })

      for (const media of data.Page.media) {
        for (const edge of media.relations?.edges ?? []) {
          const node = edge.node

          if (
            edge.relationType !== 'SEQUEL' ||
            node.type !== 'ANIME' ||
            known.has(node.id)
          ) {
            continue
          }

          known.add(node.id)
          const parentSeries = seriesOf.get(media.id) ?? media.id
          seriesOf.set(node.id, parentSeries)
          nextIds.push(node.id)

          const anime = toAnime(node)
          if (!anime.format || RADAR_FORMATS.includes(anime.format)) {
            found.push({ ...anime, series: parentSeries })
          }
        }
      }
    }

    toCheck = nextIds
  }

  return found
}

function formatDate(date?: DateParts | null) {
  if (!date || !date.year) return 'Date TBA'
  if (!date.month) return String(date.year)

  const month = MONTHS[date.month - 1]
  return date.day
    ? `${month} ${date.day}, ${date.year}`
    : `${month} ${date.year}`
}

// Rating out of 10, like "8.4"
function scoreLabel(anime: Anime): string | null {
  return anime.score ? `${(anime.score / 10).toFixed(1)}` : null
}

function describe(anime: Anime, withScore = true) {
  const parts: string[] = []
  if (anime.format) parts.push(anime.format.replace('_', ' '))
  parts.push(formatDate(anime.startDate))

  const score = withScore ? scoreLabel(anime) : null
  if (score) parts.push(score)

  return parts.join(' · ')
}

// Compares an old and new release date. Returns a note if it changed.
function dateNoteFor(
  oldDate: DateParts | null | undefined,
  newDate: DateParts | null | undefined,
): string | null {
  if (!oldDate) return null

  const before = formatDate(oldDate)
  const after = formatDate(newDate)
  if (before === after) return null

  return before === 'Date TBA' ? 'Date announced' : `Date changed · was ${before}`
}

// Days from today until a full release date (null if the date is incomplete)
function daysUntil(date?: DateParts | null): number | null {
  if (!date || !date.year || !date.month || !date.day) return null

  const target = new Date(date.year, date.month - 1, date.day)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

function countdownLabel(anime: Anime): string | null {
  if (anime.status !== 'NOT_YET_RELEASED') return null

  const days = daysUntil(anime.startDate)
  if (days === null || days < 0) return null
  if (days === 0) return 'Releases today'
  if (days === 1) return 'Releases tomorrow'
  return `Releases in ${days} days`
}

function mergeNotice(previous: string, text: string) {
  if (previous.includes(text)) return previous
  return previous ? `${previous} ${text}` : text
}

// How many episodes have already come out
function releasedEpisodes(anime: Anime): number | null {
  if (anime.status === 'NOT_YET_RELEASED') return 0

  if (anime.status === 'RELEASING' || anime.status === 'HIATUS') {
    if (anime.nextEp) return anime.nextEp.episode - 1
    return anime.episodes ?? null
  }

  if (anime.status === 'FINISHED') return anime.episodes ?? null
  return null
}

function episodeLabel(anime: Anime): string | null {
  if (anime.format === 'MOVIE') return null

  const total = anime.episodes ?? null
  const released = releasedEpisodes(anime)

  if (anime.status === 'NOT_YET_RELEASED') {
    return total ? `${total} episodes planned` : null
  }

  if (released === null) return null

  const word = (total ?? released) === 1 ? 'episode' : 'episodes'
  return total
    ? `${released} / ${total} ${word} released`
    : `${released} ${word} released`
}

function nextEpisodeLabel(anime: Anime): string | null {
  if (!anime.nextEp) return null

  const seconds = anime.nextEp.airingAt - Math.floor(Date.now() / 1000)
  if (seconds <= 0) return null

  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)

  let when = 'under an hour'
  if (days >= 1) when = `${days} day${days === 1 ? '' : 's'}`
  else if (hours >= 1) when = `${hours} hour${hours === 1 ? '' : 's'}`

  return `Ep ${anime.nextEp.episode} in ${when}`
}

// Short episode info for poster cards, like "7/12 eps"
function episodeShort(anime: Anime): string | null {
  if (anime.format === 'MOVIE') return null

  const released = releasedEpisodes(anime)
  if (released === null) return null

  return anime.episodes ? `${released}/${anime.episodes} eps` : `${released} eps`
}

function shortCountdown(seconds: number) {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)

  if (days >= 1) return `${days}d`
  if (hours >= 1) return `${hours}h`
  return '<1h'
}

// Badge for the next episode, like "Ep 8 · 3d"
function episodeBadge(anime: Anime): string | null {
  if (!anime.nextEp) return null

  const seconds = anime.nextEp.airingAt - Math.floor(Date.now() / 1000)
  if (seconds <= 0) return null

  return `Ep ${anime.nextEp.episode} · ${shortCountdown(seconds)}`
}

// Badge for a release date, like "40 days" or "Apr 2027"
function releaseBadge(anime: Anime): string | null {
  const days = daysUntil(anime.startDate)

  if (days === null) return formatDate(anime.startDate)
  if (days < 0) return null
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `${days} days`
}

// The very next thing coming out: an episode or a release
function findUpNext(list: Anime[]): { anime: Anime; label: string } | null {
  let best: { anime: Anime; label: string } | null = null
  let bestAt = Number.MAX_SAFE_INTEGER
  const now = Date.now()

  for (const anime of list) {
    let at: number | null = null
    let label: string | null = null
    const date = anime.startDate

    if (anime.nextEp && anime.nextEp.airingAt * 1000 > now) {
      at = anime.nextEp.airingAt * 1000
      label = nextEpisodeLabel(anime)
    } else if (anime.status === 'NOT_YET_RELEASED') {
      const days = daysUntil(date)

      if (days !== null && days >= 0 && date?.year && date.month && date.day) {
        at = new Date(date.year, date.month - 1, date.day).getTime()
        label = countdownLabel(anime)
      }
    }

    if (at !== null && label && at < bestAt) {
      bestAt = at
      best = { anime, label }
    }
  }

  return best
}

// Longer countdown, like "3 days" or "5 hours"
function longCountdown(seconds: number) {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)

  if (days >= 1) return `${days} day${days === 1 ? '' : 's'}`
  if (hours >= 1) return `${hours} hour${hours === 1 ? '' : 's'}`
  return 'under an hour'
}

// When the next episode (or the premiere) comes out
function nextReleaseText(anime: Anime): string {
  if (anime.nextEp) {
    const seconds = anime.nextEp.airingAt - Math.floor(Date.now() / 1000)

    const date = new Date(anime.nextEp.airingAt * 1000).toLocaleString(
      undefined,
      {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      },
    )

    const when = seconds > 0 ? ` · in ${longCountdown(seconds)}` : ''
    return `Episode ${anime.nextEp.episode} · ${date}${when}`
  }

  if (anime.status === 'NOT_YET_RELEASED') {
    const date = formatDate(anime.startDate)
    if (date === 'Date TBA') return 'Release date not announced yet'

    const days = daysUntil(anime.startDate)
    const when =
      days !== null && days > 0 ? ` · in ${days} day${days === 1 ? '' : 's'}` : ''

    return `Premieres ${date}${when}`
  }

  return 'No upcoming episode'
}

// Works out which reminders the phone should have
function buildNotificationPlan(list: Anime[]): PlannedNotice[] {
  const plan: PlannedNotice[] = []
  const now = Date.now()
  const week = 7 * 86400000

  for (const anime of list) {
    // New episodes of anime you are watching (the next few weeks)
    if (watchOf(anime) === 'watching' && anime.nextEp) {
      const first = anime.nextEp.airingAt * 1000

      for (let step = 0; step < 4; step++) {
        const episode = anime.nextEp.episode + step
        if (anime.episodes && episode > anime.episodes) break

        const at = first + step * week
        if (at <= now) continue

        plan.push({
          id: anime.id * 10 + step + 1,
          title: anime.title,
          body:
            step === 0
              ? `Episode ${episode} is airing now.`
              : `Episode ${episode} should be out now.`,
          at: new Date(at),
        })
      }
    }

    // Upcoming releases: the day before and on the day, at 9 AM
    if (anime.status === 'NOT_YET_RELEASED' && watchOf(anime) !== 'completed') {
      const date = anime.startDate

      if (date?.year && date.month && date.day) {
        const day = new Date(date.year, date.month - 1, date.day, 9, 0, 0)
        const before = new Date(day.getTime() - 86400000)

        if (before.getTime() > now) {
          plan.push({
            id: anime.id * 10 + 5,
            title: anime.title,
            body: 'Releases tomorrow.',
            at: before,
          })
        }

        if (day.getTime() > now) {
          plan.push({
            id: anime.id * 10 + 6,
            title: anime.title,
            body: 'Releases today!',
            at: day,
          })
        }
      }
    }
  }

  return plan
}

function releaseLine(anime: Anime) {
  const label = anime.status
    ? (STATUS_LABELS[anime.status] ?? anime.status)
    : null

  return [label, describe(anime, false)].filter(Boolean).join(' · ')
}

function statusClass(status?: string | null) {
  if (status === 'NOT_YET_RELEASED') return 'upcoming'
  if (status === 'RELEASING') return 'releasing'
  if (status === 'CANCELLED' || status === 'HIATUS') return 'warning'
  return 'finished'
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'airing', label: 'Airing' },
  { id: 'finished', label: 'Finished' },
]

function tabOf(status?: string | null): Tab | null {
  if (status === 'NOT_YET_RELEASED') return 'upcoming'
  if (status === 'RELEASING' || status === 'HIATUS') return 'airing'
  if (status === 'FINISHED' || status === 'CANCELLED') return 'finished'
  return null
}

const WATCH_OPTIONS: { id: WatchStatus; label: string }[] = [
  { id: 'watching', label: 'Watching' },
  { id: 'planned', label: 'Plan to watch' },
  { id: 'completed', label: 'Completed' },
]

const WATCH_FILTERS: { id: WatchFilter; label: string }[] = [
  { id: 'any', label: 'Any' },
  ...WATCH_OPTIONS,
]

// Anime saved before watch status existed count as "Plan to watch"
function watchOf(anime: Anime): WatchStatus {
  return anime.watch ?? 'planned'
}

// The anime season we are in right now (Winter, Spring, Summer or Fall)
function currentSeason() {
  const now = new Date()
  const month = now.getMonth()
  const season =
    month < 3 ? 'WINTER' : month < 6 ? 'SPRING' : month < 9 ? 'SUMMER' : 'FALL'

  return { season, year: now.getFullYear() }
}

// A folder holds all the seasons of one series
type Folder = {
  key: number
  title: string
  cover: string | null
  seasons: Anime[]
}

function buildFolders(list: Anime[]): Folder[] {
  const groups = new Map<number, Anime[]>()

  for (const anime of list) {
    const key = anime.series ?? anime.id
    const group = groups.get(key) ?? []
    group.push(anime)
    groups.set(key, group)
  }

  return [...groups.entries()].map(([key, seasons]) => {
    const sorted = [...seasons].sort(
      (a, b) => dateKey(a.startDate) - dateKey(b.startDate),
    )

    // The folder is named after the first TV season (or the first entry)
    const lead = sorted.find((anime) => anime.format === 'TV') ?? sorted[0]

    return {
      key,
      title: lead.title,
      cover: lead.cover,
      seasons: sorted,
    }
  })
}

function folderStats(folder: Folder) {
  const watching = folder.seasons.filter(
    (anime) => watchOf(anime) === 'watching',
  ).length
  const hasNew = folder.seasons.some((anime) => anime.isNew)

  let nextDays: number | null = null
  let next: string | null = null

  for (const anime of folder.seasons) {
    const label = countdownLabel(anime)
    const days = daysUntil(anime.startDate)

    if (label && days !== null && (nextDays === null || days < nextDays)) {
      nextDays = days
      next = label
    }
  }

  const scores = folder.seasons
    .map((anime) => anime.score)
    .filter((value): value is number => typeof value === 'number' && value > 0)

  const average = scores.length
    ? scores.reduce((sum, value) => sum + value, 0) / scores.length
    : null

  return {
    watching,
    hasNew,
    next,
    score: average ? `${(average / 10).toFixed(1)}` : null,
  }
}

function App() {
  const { t } = useI18n()
  const [animeList, setAnimeList] = useState<Anime[]>(loadAnime)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Anime[]>([])
  const [searchState, setSearchState] = useState<SearchState>('idle')
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<Tab>('all')
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const [watchFilter, setWatchFilter] = useState<WatchFilter>('any')
  const [openSeries, setOpenSeries] = useState<number | null>(null)
  const [page, setPage] = useState<Page>('home')
  const [librarySearch, setLibrarySearch] = useState('')
  const [discover, setDiscover] = useState<{
    trending: Anime[]
    airing: Anime[]
    upcoming: Anime[]
  } | null>(null)
  const [discoverError, setDiscoverError] = useState(false)
  const [discoverTry, setDiscoverTry] = useState(0)
  const [discoverMode, setDiscoverMode] = useState<'catalog' | 'schedule'>('catalog')
  const [detailId, setDetailId] = useState<number | null>(null)
  const [previewAnime, setPreviewAnime] = useState<Anime | null>(null)
  const [notifyOn, setNotifyOn] = useState(
    () => canNotify && localStorage.getItem(NOTIFY_KEY) === '1',
  )
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [synced, setSynced] = useState(false)
  const syncedJson = useRef('')
  const searchRef = useRef<HTMLInputElement>(null)
  const refreshedOnce = useRef(false)
  const wantSearch = useRef(false)

  // The phone's back button closes an open folder
  useEffect(() => {
    const onBack = (event: PopStateEvent) => {
      const state = event.state as { folder?: number } | null
      setDetailId(null)
      setPreviewAnime(null)
      setOpenSeries(state?.folder ?? null)
    }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  // Messages disappear after a few seconds
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  // Coming from the Home search bar: put the cursor in the Discover search box
  useEffect(() => {
    if (page === 'discover' && wantSearch.current) {
      wantSearch.current = false
      searchRef.current?.focus()
    }
  }, [page])

  // Keep the phone's reminders in step with your list
  useEffect(() => {
    if (!notifyOn) return

    const timer = setTimeout(() => {
      syncNotifications(buildNotificationPlan(animeList)).catch(() => {
        // Could not schedule: it tries again on the next change
      })
    }, 2500)

    return () => clearTimeout(timer)
  }, [animeList, notifyOn])

  // Notifications on and signed in: save this phone's push address to your account
  useEffect(() => {
    if (!notifyOn || !user) return

    const uid = user.uid

    registerPush({
      onToken: (token) => {
        localStorage.setItem(PUSH_TOKEN_KEY, token)

        setDoc(doc(db, 'users', uid, 'devices', token), {
          platform: 'android',
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Not saved this time: it tries again next time the app opens
        })
      },
      onMessage: (title, body) => setNotice(`${title}: ${body}`),
    }).catch(() => {
      // Push not available on this device
    })
  }, [notifyOn, user])

  // Watch the login state
  useEffect(() => {
    return onAuthStateChanged(auth, (current) => {
      setUser(current)
      setAuthReady(true)
      if (!current) setSynced(false)
    })
  }, [])

  // After login, load the list saved in your account
  useEffect(() => {
    if (!user) return

    const uid = user.uid
    let cancelled = false

    async function loadFromCloud() {
      try {
        const snap = await getDoc(doc(db, 'users', uid))
        if (cancelled) return

        const firstTime = localStorage.getItem(LINK_KEY) !== uid
        let raw = ''

        if (snap.exists()) {
          raw = String(snap.data().data ?? '')

          const cloud = JSON.parse(raw) as {
            anime?: Anime[]
            removed?: number[]
          }
          const cloudAnime = Array.isArray(cloud.anime) ? cloud.anime : []

          // First time on this device: combine both lists. After that, your account copy wins.
          setAnimeList((previous) =>
            firstTime ? mergeLists(previous, cloudAnime) : cloudAnime,
          )

          const removed = new Set<number>([
            ...(firstTime ? loadRemoved() : []),
            ...(cloud.removed ?? []),
          ])
          localStorage.setItem(REMOVED_KEY, JSON.stringify([...removed]))
        }

        syncedJson.current = raw
        localStorage.setItem(LINK_KEY, uid)
        setSynced(true)
      } catch {
        setNotice('Could not load your saved list. Check your internet.')
      }
    }

    loadFromCloud()

    return () => {
      cancelled = true
    }
  }, [user])

  // Save the list to your account a moment after every change
  useEffect(() => {
    if (!user || !synced) return

    const uid = user.uid
    const json = JSON.stringify({ anime: animeList, removed: loadRemoved() })
    if (json === syncedJson.current) return

    const timer = setTimeout(async () => {
      try {
        await setDoc(doc(db, 'users', uid), {
          data: json,
          updatedAt: serverTimestamp(),
        })
        syncedJson.current = json
      } catch {
        // Offline or not allowed: it tries again on the next change
      }
    }, 1500)

    return () => clearTimeout(timer)
  }, [animeList, user, synced])

  // Load the Discover lists the first time that page opens
  useEffect(() => {
    if (page !== 'discover' || discover !== null) return

    let cancelled = false

    async function load() {
      const { season, year } = currentSeason()

      try {
        const [trending, airing, upcoming] = await Promise.all([
          fetchMedia(DISCOVER_QUERY, { sort: ['TRENDING_DESC'] }),
          fetchMedia(DISCOVER_QUERY, { season, year, sort: ['POPULARITY_DESC'] }),
          fetchMedia(DISCOVER_QUERY, {
            status: 'NOT_YET_RELEASED',
            sort: ['POPULARITY_DESC'],
          }),
        ])

        if (!cancelled) {
          setDiscover({ trending, airing, upcoming })
          setDiscoverError(false)
        }
      } catch {
        if (!cancelled) setDiscoverError(true)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [page, discover, discoverTry])

  // Save the watchlist whenever it changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(animeList))
  }, [animeList])

  // When the app opens, refresh saved anime with the latest release info
  useEffect(() => {
    // Wait until we know who is signed in and the account list has loaded,
    // otherwise the loaded list would overwrite the fresh info
    if (!authReady) return
    if (user && !synced) return
    if (refreshedOnce.current) return
    refreshedOnce.current = true

    const saved = loadAnime()
    if (saved.length === 0) return

    const ids = saved.map((anime) => anime.id)

    async function refresh() {
      try {
        const chunks: number[][] = []
        for (let i = 0; i < ids.length; i += 50) {
          chunks.push(ids.slice(i, i + 50))
        }

        const batches = await Promise.all(
          chunks.map((chunk) => fetchMedia(IDS_QUERY, { ids: chunk })),
        )
        const updated = batches.flat()

        setAnimeList((previous) =>
          previous.map((anime) => {
            const fresh = updated.find((item) => item.id === anime.id)
            if (!fresh) return anime

            const note = dateNoteFor(anime.startDate, fresh.startDate)

            return {
              ...fresh,
              watch: anime.watch,
              series: anime.series,
              isNew: anime.isNew,
              dateNote: note ?? anime.dateNote,
            }
          }),
        )

        const changes = saved.filter((anime) => {
          const fresh = updated.find((item) => item.id === anime.id)
          return fresh
            ? dateNoteFor(anime.startDate, fresh.startDate) !== null
            : false
        }).length

        if (changes > 0) {
          const text = `${changes} release date${changes === 1 ? '' : 's'
            } changed or announced.`
          setNotice((previous) => mergeNotice(previous, text))
        }
      } catch {
        // No internet: keep showing the saved info
      }

      // Radar: look for newly announced sequels of the saved anime
      try {
        const newSeasons = await findNewSeasons(saved, loadRemoved())
        if (newSeasons.length === 0) return

        setAnimeList((previous) => {
          const have = new Set(previous.map((anime) => anime.id))
          const fresh = newSeasons
            .filter((anime) => !have.has(anime.id))
            .map((anime): Anime => ({ ...anime, watch: 'planned', isNew: true }))

          return [...previous, ...fresh]
        })

        const text = `Radar found ${newSeasons.length} new ${newSeasons.length === 1 ? 'release' : 'releases'
          } for your series.`
        setNotice((previous) => mergeNotice(previous, text))
      } catch {
        // Radar skipped this time
      }
    }

    refresh()
  }, [authReady, user, synced])

  // Search AniList 0.4 seconds after the user stops typing
  useEffect(() => {
    const text = query.trim()
    const controller = new AbortController()

    const timer = setTimeout(async () => {
      if (text.length < 2) {
        setResults([])
        setSearchState('idle')
        return
      }

      setSearchState('loading')

      try {
        const found = await fetchMedia(
          SEARCH_QUERY,
          { search: text },
          controller.signal,
        )
        setResults(found)
        setSearchState('done')
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }
        setSearchState('error')
      }
    }, 400)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  // Adds the chosen anime and all of its other seasons
  async function addAnime(anime: Anime) {
    setAdding(true)
    setNotice('')

    let toAdd: Anime[] = [anime]
    let failed = false

    try {
      toAdd = await fetchFranchise(anime.id)
    } catch {
      failed = true
    }

    // The season you picked is "Watching", earlier seasons are "Completed",
    // later seasons are "Plan to watch"
    // All parts share one series id. Reuse the id of any part you already saved.
    const existingSeries = animeList.find(
      (item) =>
        item.series !== undefined && toAdd.some((added) => added.id === item.id),
    )?.series
    const series = existingSeries ?? toAdd[0].id
    const marked = toAdd.map(
      (item): Anime => ({
        ...item,
        watch:
          item.id === anime.id
            ? 'watching'
            : dateKey(item.startDate) < dateKey(anime.startDate)
              ? 'completed'
              : 'planned',
        series,
      }),
    )

    const known = new Set(animeList.map((item) => item.id))
    const fresh = marked.filter((item) => !known.has(item.id))

    setAnimeList((previous) => {
      const ids = new Set(previous.map((item) => item.id))

      // Older saved seasons of this series get the series id too
      const updated = previous.map((item): Anime =>
        item.series === undefined && marked.some((m) => m.id === item.id)
          ? { ...item, series }
          : item,
      )

      return [...updated, ...marked.filter((item) => !ids.has(item.id))]
    })

    if (failed) {
      setNotice('Added 1 anime. Could not load the other seasons. Check your internet.')
    } else if (fresh.length === 1) {
      setNotice('Added 1 anime.')
    } else {
      setNotice(`Added ${fresh.length} anime from this series.`)
    }

    setQuery('')
    setResults([])
    setSearchState('idle')
    setAdding(false)
  }

  function dismissDateNote(id: number) {
    setAnimeList((previous) =>
      previous.map((anime) =>
        anime.id === id ? { ...anime, dateNote: undefined } : anime,
      ),
    )
  }

  function dismissNew(id: number) {
    setAnimeList((previous) =>
      previous.map((anime) =>
        anime.id === id ? { ...anime, isNew: false } : anime,
      ),
    )
  }

  async function handleSignOut() {
    if (
      !window.confirm(
        'Sign out? Your list stays saved in your account and is cleared from this device.',
      )
    ) {
      return
    }

    try {
      setSynced(false)
      if (user) await forgetPushToken(user.uid)
      await logOut()
      setAnimeList([])
      localStorage.removeItem(REMOVED_KEY)
      localStorage.removeItem(LINK_KEY)
      setNotice('Signed out.')
    } catch {
      setSynced(true)
      setNotice('Could not sign out. Try again.')
    }
  }

  async function forgetPushToken(uid: string) {
    const token = localStorage.getItem(PUSH_TOKEN_KEY)
    if (!token) return

    try {
      await deleteDoc(doc(db, 'users', uid, 'devices', token))
    } catch {
      // Could not remove it now
    }

    localStorage.removeItem(PUSH_TOKEN_KEY)
  }

  async function toggleNotifications() {
    if (notifyOn) {
      localStorage.setItem(NOTIFY_KEY, '0')
      setNotifyOn(false)
      await clearNotifications()
      if (user) await forgetPushToken(user.uid)
      setNotice('Notifications turned off.')
      return
    }

    try {
      const allowed = await enableNotifications()

      if (!allowed) {
        setNotice('Notifications are blocked. Allow them for AniRadar in your phone settings.')
        return
      }

      localStorage.setItem(NOTIFY_KEY, '1')
      setNotifyOn(true)
      setNotice(
        user
          ? 'Notifications turned on.'
          : 'Notifications turned on. Sign in too, so announcement alerts can reach you.',
      )
    } catch {
      setNotice('Could not turn on notifications.')
    }
  }
  function openDetail(id: number) {
    setPreviewAnime(null)
    setDetailId(id)
    window.history.pushState({ detail: id }, '')
  }

  function openPreview(anime: Anime) {
    const saved = animeList.find((item) => item.id === anime.id)
    if (saved) {
      openDetail(saved.id)
      return
    }
    setPreviewAnime(anime)
    setDetailId(anime.id)
    window.history.pushState({ detail: anime.id }, '')
  }

  function closeDetail() {
    window.history.back()
  }

  function openFolderView(key: number) {
    setOpenSeries(key)
    window.history.pushState({ folder: key }, '')
  }

  function closeFolder() {
    window.history.back()
  }

  function removeSeries(folder: Folder) {
    if (!window.confirm(`Remove "${folder.title}" and all its seasons?`)) return

    folder.seasons.forEach((anime) => rememberRemoved(anime.id))
    const ids = new Set(folder.seasons.map((anime) => anime.id))
    setAnimeList((previous) => previous.filter((anime) => !ids.has(anime.id)))
    closeFolder()
  }

  function removeAnime(id: number) {
    rememberRemoved(id)

    // Removing the last season of an open folder closes it
    const inFolder = animeList.filter(
      (anime) => (anime.series ?? anime.id) === openSeries,
    ).length
    if (openSeries !== null && inFolder <= 1) closeFolder()

    setAnimeList((previous) =>
      previous.filter((anime) => anime.id !== id),
    )
  }

  async function setWatch(id: number, watch: WatchStatus) {
    const target = animeList.find((anime) => anime.id === id)
    if (!target) return

    // Update this season right away
    setAnimeList((previous) =>
      previous.map((anime) => (anime.id === id ? { ...anime, watch } : anime)),
    )
    setNotice('')

    if (watch !== 'completed') return

    // Anime saved earlier don't know their series yet, so look up the other seasons
    let series = target.series
    let family: number[] = []

    if (series === undefined) {
      try {
        const seasons = await fetchFranchise(id)
        series = seasons[0].id
        family = seasons.map((season) => season.id)
      } catch {
        return
      }
    }

    const inSeries = (anime: Anime) =>
      anime.series === series || family.includes(anime.id)

    const isEarlier = (anime: Anime) =>
      anime.id !== id &&
      inSeries(anime) &&
      dateKey(anime.startDate) < dateKey(target.startDate)

    const changed = animeList.filter(
      (anime) => isEarlier(anime) && watchOf(anime) !== 'completed',
    ).length

    setAnimeList((previous) =>
      previous.map((anime): Anime => {
        if (!inSeries(anime)) return anime

        const linked: Anime = { ...anime, series }
        return isEarlier(anime) ? { ...linked, watch: 'completed' } : linked
      }),
    )

    if (changed > 0) {
      setNotice(
        `Marked ${changed} earlier season${changed === 1 ? '' : 's'} as Completed.`,
      )
    }
  }

  // Watchlist page: every season in one list
  const filteredAnime = animeList.filter(
    (anime) =>
      (tab === 'all' || tabOf(anime.status) === tab) &&
      (watchFilter === 'any' || watchOf(anime) === watchFilter) &&
      anime.title.toLowerCase().includes(search.toLowerCase()),
  )

  // Library page: one folder per series
  const folderNeedle = librarySearch.toLowerCase()

  const allFolders = buildFolders(animeList)

  const initial = user?.email ? user.email.charAt(0).toUpperCase() : ''

  const detail =
    detailId === null
      ? null
      : (animeList.find((anime) => anime.id === detailId) ??
          (previewAnime?.id === detailId ? previewAnime : null))
  const detailInList = detail !== null && animeList.some((item) => item.id === detail.id)

  // Home page lists
  const watchingNow = animeList
    .filter((anime) => watchOf(anime) === 'watching')
    .sort(
      (a, b) =>
        (a.nextEp?.airingAt ?? Number.MAX_SAFE_INTEGER) -
        (b.nextEp?.airingAt ?? Number.MAX_SAFE_INTEGER),
    )

  const upcomingAll = animeList
    .filter((anime) => anime.status === 'NOT_YET_RELEASED')
    .sort((a, b) => dateKey(a.startDate) - dateKey(b.startDate))

  const releasingSoon = upcomingAll.slice(0, 12)

  const radarNew = animeList.filter((anime) => anime.isNew)

  const upNext = findUpNext(animeList)

  const visibleFolders = allFolders.filter(
    (folder) =>
      folder.title.toLowerCase().includes(folderNeedle) ||
      folder.seasons.some((anime) =>
        anime.title.toLowerCase().includes(folderNeedle),
      ),
  )

  function switchPage(next: Page) {
    setPage(next)
    setOpenSeries(null)
    setDetailId(null)
    setPreviewAnime(null)
  }

  const openFolder =
    openSeries === null
      ? null
      : (allFolders.find((folder) => folder.key === openSeries) ?? null)

  function countFor(id: Tab) {
    if (id === 'all') return animeList.length
    return animeList.filter((anime) => tabOf(anime.status) === id).length
  }

  function countWatch(id: WatchFilter) {
    if (id === 'any') return animeList.length
    return animeList.filter((anime) => watchOf(anime) === id).length
  }

  function openInLibrary(anime: Anime) {
    switchPage('library')
    openFolderView(anime.series ?? anime.id)
  }

  function goToSearch() {
    wantSearch.current = true
    setDiscoverMode('catalog')
    switchPage('discover')
  }

  function goToSchedule() {
    setDiscoverMode('schedule')
    switchPage('discover')
  }

  function renderHomePoster(anime: Anime, kind: 'watching' | 'soon' | 'new') {
    const watching = kind === 'watching'
    const badge = watching ? episodeBadge(anime) : releaseBadge(anime)
    const sub = watching ? (episodeShort(anime) ?? describe(anime)) : describe(anime)

    const released = releasedEpisodes(anime)
    const total = anime.episodes ?? null
    const progress =
      watching && anime.format !== 'MOVIE' && total && released !== null
        ? Math.min(1, released / total)
        : null

    return (
      <div className="poster-card" key={anime.id}>
        <button className="poster" onClick={() => openInLibrary(anime)}>
          <span className="poster-frame">
            {anime.cover ? (
              <img className="poster-img" src={anime.cover} alt="" />
            ) : (
              <span className="poster-img placeholder">
                <PosterIcon size={22} />
              </span>
            )}

            {badge && (
              <span className={kind === 'new' ? 'poster-badge new-tag' : 'poster-badge'}>
                {badge}
              </span>
            )}

            {progress !== null && (
              <span className="poster-bar">
                <span style={{ width: `${Math.round(progress * 100)}%` }}></span>
              </span>
            )}
          </span>

          <span className="poster-info">
            <span className="poster-title">{anime.title}</span>
            <span className="poster-sub">{sub}</span>
          </span>
        </button>

        {kind === 'new' && (
          <button
            className="poster-dismiss"
            onClick={() => dismissNew(anime.id)}
            title="Dismiss"
            aria-label="Dismiss"
          >
            <CloseIcon size={12} />
          </button>
        )}
      </div>
    )
  }

  function renderHomeRow(
    title: string,
    note: string,
    list: Anime[],
    emptyText: string,
    kind: 'watching' | 'soon' | 'new',
  ) {
    return (
      <div className="home-section" key={title}>
        <div className="section-bar">
          <div className="discover-heading">
            <h3>
              {title}
              {list.length > 0 && <span className="home-count">{list.length}</span>}
            </h3>
            <p>{note}</p>
          </div>
        </div>

        {list.length === 0 ? (
          <p className="home-empty">{emptyText}</p>
        ) : (
          <div className="discover-row">
            {list.map((anime) => renderHomePoster(anime, kind))}
          </div>
        )}
      </div>
    )
  }

  function renderRow(title: string, note: string, list: Anime[]) {
    return (
      <div className="discover-section" key={title}>
        <div className="section-bar">
          <div className="discover-heading">
            <h3>{title}</h3>
            <p>{note}</p>
          </div>
        </div>

        <div className="discover-row">
          {list.map((item) => {
            const added = animeList.some((anime) => anime.id === item.id)

            return (
              <div className="discover-card" key={item.id}>
                <button
                  type="button"
                  className="discover-open"
                  onClick={() => openPreview(item)}
                >
                  <div className="discover-poster">
                    {item.cover ? <img src={item.cover} alt="" /> : <PosterIcon size={22} />}
                  </div>

                  <span className="discover-title">{item.title}</span>
                  <div className="discover-meta-row">
                    <span className="discover-meta">
                      {[
                        item.format ? item.format.replace('_', ' ') : null,
                        item.startDate?.year ?? 'TBA',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    {scoreLabel(item) && (
                      <span className="discover-score">
                        <StarIcon size={10} />
                        {scoreLabel(item)}
                      </span>
                    )}
                  </div>
                </button>

                <button
                  className="discover-add"
                  disabled={added || adding}
                  onClick={() => addAnime(item)}
                >
                  {added ? t.inList : adding ? t.adding : t.add}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // Simple row for a Library folder: just the name. Details are on the season page.
  function renderSeasonRow(anime: Anime, order: number) {
    return (
      <div
        className="anime-card season-row clickable"
        key={anime.id}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('button')) return
          openDetail(anime.id)
        }}
      >
        <div className="order-badge">{String(order).padStart(2, '0')}</div>

        <div className="anime-cover">
          {anime.cover ? <img src={anime.cover} alt="" /> : <PosterIcon size={18} />}
        </div>

        <div className="anime-info">
          <h3>
            {anime.title}
            {anime.isNew && (
              <button
                className="new-badge"
                onClick={() => dismissNew(anime.id)}
                title="Tap to dismiss"
              >
                NEW
              </button>
            )}
          </h3>
          {anime.format && (
            <p className="season-type">{anime.format.replace('_', ' ')}</p>
          )}
        </div>

        <span className="season-arrow">
          <ChevronRightIcon size={16} />
        </span>

        <button
          className="remove-button"
          onClick={() => removeAnime(anime.id)}
          title="Remove anime"
          aria-label="Remove anime"
        >
          <CloseIcon size={14} />
        </button>
      </div>
    )
  }

  function renderCard(anime: Anime, order?: number) {
    return (
      <div
        className="anime-card clickable"
        key={anime.id}
        onClick={(event) => {
          // Buttons and the watch dropdown keep their own jobs
          if ((event.target as HTMLElement).closest('button, select')) return
          openDetail(anime.id)
        }}
      >
        {order !== undefined && <div className="order-badge">{order}</div>}

        <div className="anime-cover">
          {anime.cover ? <img src={anime.cover} alt="" /> : <PosterIcon size={18} />}
        </div>

        <div className="anime-info">
          <h3>
            {anime.title}
            {anime.isNew && (
              <button
                className="new-badge"
                onClick={() => dismissNew(anime.id)}
                title="Tap to dismiss"
              >
                NEW
              </button>
            )}
          </h3>
          <p>
            <span className={`status-dot ${statusClass(anime.status)}`}></span>
            {releaseLine(anime)}
          </p>

          {episodeLabel(anime) && (
            <p className="episode-line">{episodeLabel(anime)}</p>
          )}

          <div className="card-actions">
            {scoreLabel(anime) && (
              <span className="rating">
                <StarIcon size={11} />
                {scoreLabel(anime)}
              </span>
            )}

            {countdownLabel(anime) && (
              <span className="countdown">{countdownLabel(anime)}</span>
            )}

            {nextEpisodeLabel(anime) && (
              <span className="countdown">{nextEpisodeLabel(anime)}</span>
            )}

            {anime.dateNote && (
              <button
                className="date-note"
                onClick={() => dismissDateNote(anime.id)}
                title="Tap to dismiss"
              >
                {anime.dateNote}
              </button>
            )}

            <select
              className={`watch-select ${watchOf(anime)}`}
              value={watchOf(anime)}
              onChange={(event) =>
                setWatch(anime.id, event.target.value as WatchStatus)
              }
            >
              {WATCH_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.id === 'watching'
                    ? t.watching
                    : option.id === 'planned'
                      ? t.planned
                      : t.completed}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          className="remove-button"
          onClick={() => removeAnime(anime.id)}
          title={t.remove}
          aria-label={t.remove}
        >
          <CloseIcon size={14} />
        </button>
      </div>
    )
  }

  if (!authReady) {
    return (
      <div className="gate-screen">
        <p className="gate-loading">{t.checkingSession}</p>
      </div>
    )
  }

  if (!user) {
    return <LoginModal required />
  }

  return (
    <div className="app">
      {notice && (
        <div className="toast">{notice}</div>
      )}

      <header className="navbar">
        <button className="brand" onClick={() => switchPage('home')}>
          <span className="brand-mark">
            <BrandMark size={22} />
          </span>
          <span>AniRadar</span>
        </button>

        <div className="nav-right">
          <nav className="nav-tabs" aria-label="Primary navigation">
            <button
              className={page === 'home' ? 'nav-tab active' : 'nav-tab'}
              onClick={() => switchPage('home')}
            >
              <span className="nav-tab-icon"><HomeIcon size={16} /></span>
              {t.navHome}
            </button>
            <button
              className={page === 'watchlist' ? 'nav-tab active' : 'nav-tab'}
              onClick={() => switchPage('watchlist')}
            >
              <span className="nav-tab-icon"><ListIcon size={16} /></span>
              {t.navWatchlist}
            </button>
            <button
              className={page === 'library' ? 'nav-tab active' : 'nav-tab'}
              onClick={() => switchPage('library')}
            >
              <span className="nav-tab-icon"><GridIcon size={16} /></span>
              {t.navLibrary}
            </button>
            <button
              className={page === 'discover' ? 'nav-tab active' : 'nav-tab'}
              onClick={() => switchPage('discover')}
            >
              <span className="nav-tab-icon"><CompassIcon size={16} /></span>
              {t.navDiscover}
            </button>
          </nav>

          <button
            className={page === 'profile' ? 'profile-button active' : 'profile-button'}
            onClick={() => switchPage('profile')}
            title={t.profile}
            aria-label={t.profile}
          >
            {initial || <UserIcon size={15} />}
          </button>
        </div>
      </header>

      <main className="main">
        {detail ? (
          <SeasonDetail
            key={detail.id}
            title={detail.title}
            cover={detail.cover}
            info={releaseLine(detail)}
            rating={scoreLabel(detail)}
            description={detail.description ?? null}
            status={detail.status ?? null}
            released={releasedEpisodes(detail)}
            total={detail.episodes ?? null}
            nextRelease={nextReleaseText(detail)}
            watch={watchOf(detail)}
            onWatch={(watch) => setWatch(detail.id, watch)}
            onBack={closeDetail}
            inList={detailInList}
            adding={adding}
            onAdd={() => addAnime(detail)}
          />
        ) : (
          <>
            {page === 'home' ? (
              <div className="home">
                <div className="home-top">
                  <div>
                    <h1>{t.radarTitle}</h1>
                    <p className="home-subtitle">
                      {animeList.length > 0
                        ? t.radarCountSub(allFolders.length, animeList.length)
                        : t.radarEmptySub}
                    </p>
                  </div>

                  <div className="home-actions">
                    <button className="home-search" onClick={goToSearch}>
                      <SearchIcon size={15} />
                      <span>{t.searchAnimeAdd}</span>
                    </button>
                    <button className="schedule-shortcut" onClick={goToSchedule}>
                      <span>{t.todaysSchedule}</span>
                      <ChevronRightIcon size={14} />
                    </button>
                  </div>
                </div>

                {animeList.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">
                      <PosterIcon size={20} />
                    </div>
                    <h3>{t.nothingTracked}</h3>
                    <p>{t.nothingTrackedSub}</p>
                    <button className="retry-button" onClick={goToSearch}>
                      {t.browseAnime}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="home-stats">
                      <div className="home-stat">
                        <span>{t.statWatching}</span>
                        <strong>{watchingNow.length}</strong>
                      </div>
                      <div className="home-stat">
                        <span>{t.statUpcoming}</span>
                        <strong>{upcomingAll.length}</strong>
                      </div>
                      <div className="home-stat">
                        <span>{t.statNew}</span>
                        <strong>{radarNew.length}</strong>
                      </div>
                    </div>

                    {upNext && (
                      <button
                        className="up-next"
                        onClick={() => openInLibrary(upNext.anime)}
                      >
                        <span className="up-next-cover">
                          {upNext.anime.cover ? (
                            <img src={upNext.anime.cover} alt="" />
                          ) : (
                            <PosterIcon size={20} />
                          )}
                        </span>

                        <span className="up-next-info">
                          <span className="up-next-label">
                            <span className="live-dot"></span>
                            {t.upNext}
                          </span>
                          <span className="up-next-title">{upNext.anime.title}</span>
                          <span className="up-next-when">{upNext.label}</span>
                        </span>

                        <span className="up-next-arrow">
                          <ChevronRightIcon size={18} />
                        </span>
                      </button>
                    )}

                    {renderHomeRow(
                      t.currentlyWatching,
                      t.currentlyWatchingNote,
                      watchingNow,
                      t.currentlyWatchingEmpty,
                      'watching',
                    )}
                    {renderHomeRow(
                      t.releasingSoon,
                      t.releasingSoonNote,
                      releasingSoon,
                      t.releasingSoonEmpty,
                      'soon',
                    )}
                    {renderHomeRow(
                      t.newFromRadar,
                      t.newFromRadarNote,
                      radarNew,
                      t.newFromRadarEmpty,
                      'new',
                    )}
                  </>
                )}
              </div>
            ) : page === 'profile' ? (
              <section className="profile">
                <div className="profile-head">
                  <div className="profile-avatar">
                    {initial || <UserIcon size={22} />}
                  </div>

                  <div className="profile-info">
                    <h2>{user ? t.account : t.guest}</h2>
                    <p>{user ? (user.email ?? t.signedIn) : t.notSignedIn}</p>
                  </div>
                </div>

                <p className="profile-note">
                  <CloudIcon size={15} />
                  {user
                    ? synced
                      ? t.syncedMsg
                      : t.connectingMsg
                    : t.signInSyncMsg}
                </p>

                <div className="profile-stats">
                  <div className="stat">
                    <strong>{allFolders.length}</strong>
                    <span>{t.statSeries}</span>
                  </div>
                  <div className="stat">
                    <strong>{animeList.length}</strong>
                    <span>{t.statTitles}</span>
                  </div>
                  <div className="stat">
                    <strong>{countWatch('watching')}</strong>
                    <span>{t.watching}</span>
                  </div>
                  <div className="stat">
                    <strong>{countWatch('planned')}</strong>
                    <span>{t.planned}</span>
                  </div>
                  <div className="stat">
                    <strong>{countWatch('completed')}</strong>
                    <span>{t.completed}</span>
                  </div>
                </div>

                <div className="notify-card">
                  <h3>{t.language}</h3>
                  <p>{t.languageDesc}</p>
                  <LanguageSelect />
                </div>

                <div className="notify-card">
                  <h3>{t.notifications}</h3>
                  <p>
                    {user ? t.notificationsDescSignedIn : t.notificationsDescGuest}
                  </p>

                  {canNotify ? (
                    <div className="notify-row">
                      <button
                        className={
                          notifyOn ? 'account-button' : 'account-button primary'
                        }
                        onClick={toggleNotifications}
                      >
                        {notifyOn ? t.turnOff : t.turnOn}
                      </button>
                    </div>
                  ) : (
                    <p className="notify-note">
                      {t.notificationsAndroidOnly}
                    </p>
                  )}
                </div>

                <button className="account-button" onClick={handleSignOut}>
                  {t.signOut}
                </button>
              </section>
            ) : (
              <section className="page-section">
                <div className="page-header">
                  <div>
                    <h1>
                      {page === 'watchlist'
                        ? t.watchlistTitle
                        : page === 'library'
                          ? t.libraryTitle
                          : t.discoverTitle}
                    </h1>
                    <p>
                      {page === 'watchlist'
                        ? t.watchlistSub
                        : page === 'library'
                          ? t.librarySub
                          : t.discoverSub}
                    </p>
                  </div>

                  {page !== 'discover' && (
                    <span className="header-meta">
                      {page === 'watchlist'
                        ? t.titlesCount(animeList.length)
                        : t.seriesCount(allFolders.length)}
                    </span>
                  )}
                </div>

                {page === 'discover' && (
                  <div className="filters-row sub-tabs">
                    <div className="tabs">
                      <button
                        className={discoverMode === 'catalog' ? 'tab active' : 'tab'}
                        onClick={() => setDiscoverMode('catalog')}
                      >
                        {t.catalog}
                      </button>
                      <button
                        className={discoverMode === 'schedule' ? 'tab active' : 'tab'}
                        onClick={() => setDiscoverMode('schedule')}
                      >
                        {t.schedule}
                      </button>
                    </div>
                  </div>
                )}

                {page === 'discover' && discoverMode === 'catalog' && (
                  <>
                    <div className="add-form">
                      <span className="input-icon">
                        <SearchIcon size={16} />
                      </span>
                      <input
                        type="text"
                        ref={searchRef}
                        placeholder={t.searchAnimeAdd}
                        value={query}
                        onChange={(event) => {
                          setQuery(event.target.value)
                          setNotice('')
                        }}
                      />
                    </div>

                    {query.trim().length >= 2 && (
                      <div className="search-results">
                        {adding && (
                          <p className="search-message">{t.addingSeasons}</p>
                        )}

                        {searchState === 'loading' && (
                          <p className="search-message">{t.searching}</p>
                        )}

                        {searchState === 'error' && (
                          <p className="search-message">{t.searchError}</p>
                        )}

                        {searchState === 'done' && results.length === 0 && (
                          <p className="search-message">{t.searchNoResults}</p>
                        )}

                        {results.map((result) => {
                          const alreadyAdded = animeList.some(
                            (item) => item.id === result.id,
                          )

                          return (
                            <button
                              className="result-item"
                              key={result.id}
                              disabled={alreadyAdded || adding}
                              onClick={() => addAnime(result)}
                            >
                              {result.cover ? (
                                <img
                                  className="result-cover"
                                  src={result.cover}
                                  alt=""
                                />
                              ) : (
                                <span className="result-cover">
                                  <PosterIcon size={16} />
                                </span>
                              )}

                              <span className="result-info">
                                <span className="result-title">{result.title}</span>
                                <span className="result-meta">{describe(result)}</span>
                              </span>

                              <span className="result-action">
                                {alreadyAdded ? t.inList : t.add}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </>
                )}

                {page === 'watchlist' ? (
                  <>
                    {animeList.length > 0 && (
                      <div className="filters-row">
                        <div className="tabs">
                          {TABS.map((item) => (
                            <button
                              key={item.id}
                              className={tab === item.id ? 'tab active' : 'tab'}
                              onClick={() => setTab(item.id)}
                            >
                              {item.id === 'all'
                                ? t.all
                                : item.id === 'upcoming'
                                  ? t.upcoming
                                  : item.id === 'airing'
                                    ? t.airing
                                    : t.finished}
                              <span className="tab-count">{countFor(item.id)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {animeList.length > 0 && (
                      <div className="watch-filter-group">
                        {WATCH_FILTERS.map((item) => (
                          <button
                            key={item.id}
                            className={watchFilter === item.id ? 'chip active' : 'chip'}
                            onClick={() => setWatchFilter(item.id)}
                          >
                            {item.id === 'any'
                              ? t.any
                              : item.id === 'watching'
                                ? t.watching
                                : item.id === 'planned'
                                  ? t.planned
                                  : t.completed}
                            <span className="tab-count">{countWatch(item.id)}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {animeList.length > 0 && (
                      <input
                        className="search-input"
                        type="text"
                        placeholder={t.filterWatchlist}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                      />
                    )}

                    <div className="anime-list">
                      {filteredAnime.length === 0 ? (
                        <div className="empty-state">
                          <div className="empty-icon">
                            <ListIcon size={20} />
                          </div>

                          <h3>
                            {animeList.length === 0 ? t.watchlistEmpty : t.noMatching}
                          </h3>

                          <p>
                            {animeList.length === 0 ? t.watchlistEmptySub : t.noMatchingSub}
                          </p>
                          {animeList.length === 0 && (
                            <button className="retry-button" onClick={goToSearch}>
                              {t.browseAnime}
                            </button>
                          )}
                        </div>
                      ) : (
                        filteredAnime.map((anime) => renderCard(anime))
                      )}
                    </div>
                  </>
                ) : page === 'discover' ? (
                  discoverMode === 'schedule' ? (
                    <ScheduleView
                      ownedIds={new Set(animeList.map((anime) => anime.id))}
                      adding={adding}
                      onAdd={(item) => addAnime(item)}
                      onOpen={(item) => openPreview(item)}
                    />
                  ) : (
                  <div className="discover">
                    {discoverError ? (
                      <div className="empty-state">
                        <div className="empty-icon">
                          <CompassIcon size={20} />
                        </div>
                        <h3>{t.discoverErrorTitle}</h3>
                        <p>{t.discoverErrorSub}</p>
                        <button
                          className="retry-button"
                          onClick={() => {
                            setDiscoverError(false)
                            setDiscoverTry((count) => count + 1)
                          }}
                        >
                          {t.tryAgain}
                        </button>
                      </div>
                    ) : discover === null ? (
                      <p className="search-message">{t.loading}</p>
                    ) : (
                      <>
                        {renderRow(t.trendingNow, t.trendingNote, discover.trending)}
                        {renderRow(
                          t.airingThisSeason,
                          `${currentSeason().season.charAt(0)}${currentSeason().season.slice(1).toLowerCase()} ${currentSeason().year}`,
                          discover.airing,
                        )}
                        {renderRow(
                          t.mostAnticipated,
                          t.mostAnticipatedNote,
                          discover.upcoming,
                        )}
                      </>
                    )}
                  </div>
                  )
                ) : openFolder ? (
                  <div className="folder-view">
                    <div className="folder-header">
                      <button className="back-button" onClick={closeFolder}>
                        <ArrowLeftIcon size={14} />
                        {t.library}
                      </button>

                      <div className="folder-title">
                        <h3>{openFolder.title}</h3>
                        <p>{t.titlesCount(openFolder.seasons.length)}</p>
                      </div>

                      <button
                        className="folder-remove"
                        onClick={() => removeSeries(openFolder)}
                      >
                        {t.removeAll}
                      </button>
                    </div>

                    <div className="anime-list">
                      {openFolder.seasons.map((anime, index) => renderSeasonRow(anime, index + 1))}
                    </div>
                  </div>
                ) : (
                  <>
                    {animeList.length > 0 && (
                      <input
                        className="search-input"
                        type="text"
                        placeholder={t.filterLibrary}
                        value={librarySearch}
                        onChange={(event) => setLibrarySearch(event.target.value)}
                      />
                    )}

                    {visibleFolders.length === 0 ? (
                      <div className="empty-state">
                        <div className="empty-icon">
                          <GridIcon size={20} />
                        </div>

                        <h3>
                          {animeList.length === 0 ? t.libraryEmpty : t.noSeriesFound}
                        </h3>

                        <p>
                          {animeList.length === 0 ? t.libraryEmptySub : t.noSeriesFoundSub}
                        </p>
                        {animeList.length === 0 && (
                          <button className="retry-button" onClick={goToSearch}>
                            {t.browseAnime}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="folder-grid">
                        {visibleFolders.map((folder) => {
                          const stats = folderStats(folder)

                          return (
                            <button
                              className="folder-card"
                              key={folder.key}
                              onClick={() => openFolderView(folder.key)}
                            >
                              <span className="folder-frame">
                                {folder.cover ? (
                                  <img
                                    className="folder-cover"
                                    src={folder.cover}
                                    alt=""
                                  />
                                ) : (
                                  <span className="folder-cover placeholder">
                                    <PosterIcon size={22} />
                                  </span>
                                )}

                                {stats.hasNew && (
                                  <span className="folder-flag">NEW</span>
                                )}
                              </span>

                              <span className="folder-info">
                                <span className="folder-name">{folder.title}</span>
                                <span className="folder-meta">
                                  {t.titlesCount(folder.seasons.length)}
                                  {stats.score ? ` · ${stats.score}` : ''}
                                  {stats.watching > 0
                                    ? ` · ${stats.watching} ${t.watching.toLowerCase()}`
                                    : ''}
                                </span>
                                {stats.next && (
                                  <span className="folder-next">{stats.next}</span>
                                )}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </>
        )}

        <footer>
          <span>ANIRADAR</span>
          <span>{t.dataVia}</span>
        </footer>
      </main>
    </div>
  )
}

export default App
