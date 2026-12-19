/**
 * dataService — the ONLY place that knows where data comes from.
 *
 * Today it loads static JSON bundled with the app and does all filtering, search and
 * aggregation in the browser. To connect a real backend, replace `loadDataset()` (and,
 * if you want server-side search, `searchItems()` / `computeTrends()`) with API calls
 * that return the same shapes. Nothing else in the app touches the JSON files.
 */
import type {
  GlobalFilters,
  Item,
  ItemsFile,
  Job,
  JobRun,
  Platform,
  Region,
  Sentiment,
  Source,
  Topic,
  TrendTerm,
  TrendsFile,
  TermType,
} from '../types'
import { TOPICS } from '../types'
import { haystack, matchesJob, matchesQuery, matchesTerm, parseQuery, type ParsedQuery } from './match'
import { DAY, HOUR } from './format'
import { intervalMs } from './simulator'

export interface Dataset {
  now: number
  items: Item[]
  byId: Map<string, Item>
  children: Map<string, Item[]>
  terms: TrendTerm[]
  seedJobs: Job[]
  seedRuns: JobRun[]
  sources: Source[]
}

let cache: Promise<Dataset> | null = null

/** Load every JSON file once. Dates are shifted so the newest data lines up with "now". */
export function loadDataset(): Promise<Dataset> {
  if (cache) return cache
  cache = (async () => {
    const [itemsMod, trendsMod, jobsMod, runsMod, sourcesMod] = await Promise.all([
      import('../data/items.json'),
      import('../data/trends.json'),
      import('../data/jobs.json'),
      import('../data/job_runs.json'),
      import('../data/sources.json'),
      new Promise((r) => setTimeout(r, 450)), // small pause so loading skeletons are visible in the demo
    ])
    const itemsFile = itemsMod.default as unknown as ItemsFile
    const trendsFile = trendsMod.default as unknown as TrendsFile
    const jobsFile = jobsMod.default as unknown as { jobs: Job[] }
    const runsFile = runsMod.default as unknown as { runs: JobRun[] }
    const now = Date.now()
    const offset = now - new Date(itemsFile.generatedAt).getTime()
    const shift = (iso: string) => new Date(new Date(iso).getTime() + offset).toISOString()
    const shiftN = (iso: string | null) => (iso ? shift(iso) : null)

    const items = itemsFile.items.map((it) => ({ ...it, createdAt: shift(it.createdAt) }))
    const byId = new Map(items.map((i) => [i.id, i]))
    const children = new Map<string, Item[]>()
    for (const it of items) {
      if (!it.parentId) continue
      const arr = children.get(it.parentId) ?? []
      arr.push(it)
      children.set(it.parentId, arr)
    }
    for (const arr of children.values()) arr.sort((a, b) => b.likes - a.likes)

    return {
      now,
      items,
      byId,
      children,
      terms: trendsFile.terms.map((t) => ({ ...t, firstSeen: shift(t.firstSeen) })),
      seedJobs: jobsFile.jobs.map((j) => ({
        ...j,
        startDate: shift(j.startDate),
        endDate: shiftN(j.endDate),
        createdAt: shift(j.createdAt),
        lastRunAt: shiftN(j.lastRunAt),
        nextRunAt: shiftN(j.nextRunAt),
      })),
      seedRuns: runsFile.runs.map((r) => ({ ...r, startedAt: shift(r.startedAt) })),
      sources: sourcesMod.default as unknown as Source[],
    }
  })()
  return cache
}

// ---------------------------------------------------------------- basics

export const engagementOf = (i: Item) => i.likes + i.comments * 2 + i.shares * 3
export const ageMs = (i: Item, now: number) => now - new Date(i.createdAt).getTime()
/** index of the rolling 24h window an item falls in (0 = last 24h) */
export const dayIdx = (iso: string, now: number) => Math.floor((now - new Date(iso).getTime()) / DAY)

export interface ItemFilter {
  rangeDays?: number
  platform?: 'all' | Platform
  region?: 'all' | Region
  /** shift the window back, e.g. offsetDays=7 with rangeDays=7 means "the 7 days before last week" */
  offsetDays?: number
}

export function filterItems(items: Item[], f: ItemFilter, now: number): Item[] {
  const from = (f.offsetDays ?? 0) + (f.rangeDays ?? 9999)
  const to = f.offsetDays ?? 0
  return items.filter((i) => {
    if (f.platform && f.platform !== 'all' && i.platform !== f.platform) return false
    if (f.region && f.region !== 'all' && i.region !== f.region) return false
    const age = ageMs(i, now)
    return age < from * DAY && age >= to * DAY
  })
}

export const globalItems = (ds: Dataset, g: GlobalFilters) => filterItems(ds.items, { rangeDays: g.range, platform: g.platform, region: g.region }, ds.now)

// ---------------------------------------------------------------- time series

export interface DayPoint {
  key: string
  label: string
  reddit: number
  tiktok: number
  total: number
  positive: number
  neutral: number
  negative: number
}

export function timeSeries(items: Item[], days: number, now: number): DayPoint[] {
  const pts: DayPoint[] = Array.from({ length: days }, (_, k) => {
    const end = new Date(now - (days - 1 - k) * DAY)
    return {
      key: end.toISOString().slice(0, 10),
      label: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      reddit: 0,
      tiktok: 0,
      total: 0,
      positive: 0,
      neutral: 0,
      negative: 0,
    }
  })
  for (const i of items) {
    const d = dayIdx(i.createdAt, now)
    if (d < 0 || d >= days) continue
    const p = pts[days - 1 - d]
    p[i.platform]++
    p[i.sentiment]++
    p.total++
  }
  return pts
}

export function countBy<K extends string>(items: Item[], key: (i: Item) => K): Record<K, number> {
  const out = {} as Record<K, number>
  for (const i of items) out[key(i)] = (out[key(i)] ?? 0) + 1
  return out
}

export function topicBreakdown(items: Item[]) {
  const c = countBy(items, (i) => i.topic)
  return TOPICS.map((t) => ({ topic: t, count: c[t] ?? 0 })).sort((a, b) => b.count - a.count)
}

export function platformSplit(items: Item[]) {
  const c = countBy(items, (i) => i.platform)
  return [
    { platform: 'reddit' as Platform, count: c.reddit ?? 0 },
    { platform: 'tiktok' as Platform, count: c.tiktok ?? 0 },
  ]
}

export interface SentimentSummary {
  positive: number
  neutral: number
  negative: number
  total: number
  /** net score from -100 (all negative) to +100 (all positive) */
  score: number
}

export function sentimentSummary(items: Item[]): SentimentSummary {
  const c = countBy(items, (i) => i.sentiment) as Partial<Record<Sentiment, number>>
  const positive = c.positive ?? 0
  const neutral = c.neutral ?? 0
  const negative = c.negative ?? 0
  const total = positive + neutral + negative
  return { positive, neutral, negative, total, score: total ? Math.round(((positive - negative) / total) * 100) : 0 }
}

// ---------------------------------------------------------------- trends

export interface TrendRow {
  term: string
  type: TermType
  topic: Topic
  platform: 'reddit' | 'tiktok' | 'both'
  m24: number
  m7: number
  prev7: number
  inRange: number
  /** % change last 7d vs previous 7d; null when there was nothing before */
  growth: number | null
  sentiment: SentimentSummary
  firstSeen: string | null
  spark: number[]
  emerging: boolean
  related: string[]
}

const termCache = new WeakMap<Item[], Map<string, Item[]>>()

/** All items that mention a term (respecting platform/region but not range). */
export function itemsForTerm(items: Item[], term: string, type: TermType): Item[] {
  let m = termCache.get(items)
  if (!m) termCache.set(items, (m = new Map()))
  const k = type + ':' + term
  let hit = m.get(k)
  if (!hit) {
    hit = items.filter((i) => matchesTerm(i, term, type))
    m.set(k, hit)
  }
  return hit
}

export function computeTrends(ds: Dataset, g: GlobalFilters): TrendRow[] {
  const scoped = filterItems(ds.items, { platform: g.platform, region: g.region }, ds.now)
  return ds.terms
    .map((t) => {
      const hits = itemsForTerm(scoped, t.term, t.type)
      let m24 = 0, m7 = 0, prev7 = 0, inRange = 0, reddit = 0
      const spark = new Array(g.range).fill(0)
      let first: string | null = null
      const inRangeItems: Item[] = []
      for (const i of hits) {
        const d = dayIdx(i.createdAt, ds.now)
        if (d < 1) m24++
        if (d < 7) m7++
        else if (d < 14) prev7++
        if (d < g.range) {
          inRange++
          spark[g.range - 1 - d]++
          inRangeItems.push(i)
          if (i.platform === 'reddit') reddit++
        }
        if (!first || i.createdAt < first) first = i.createdAt
      }
      const share = inRange ? reddit / inRange : 0.5
      const firstAge = first ? ds.now - new Date(first).getTime() : Infinity
      // "new" (null) only for terms first seen within the last two weeks; otherwise compare against at least 1
      const growth = !prev7 && firstAge < 14 * DAY ? (m7 ? null : 0) : ((m7 - prev7) / Math.max(1, prev7)) * 100
      const emerging = m7 >= 8 && (firstAge < 8 * DAY || growth === null || growth >= 200)
      return {
        term: t.term,
        type: t.type,
        topic: t.topic,
        platform: share > 0.7 ? 'reddit' : share < 0.3 ? 'tiktok' : 'both',
        m24,
        m7,
        prev7,
        inRange,
        growth,
        sentiment: sentimentSummary(inRangeItems),
        firstSeen: first,
        spark,
        emerging,
        related: t.related,
      } satisfies TrendRow
    })
    .filter((r) => r.inRange > 0 || r.m7 > 0)
}

export const growthSortValue = (r: TrendRow) => (r.growth === null ? 100_000 + r.m7 : r.growth)

export function risingTerms(rows: TrendRow[], type: TermType, n = 6): TrendRow[] {
  return rows
    .filter((r) => r.type === type && r.m7 >= 3)
    .sort((a, b) => growthSortValue(b) - growthSortValue(a))
    .slice(0, n)
}

// ---------------------------------------------------------------- keywords

const STOP = new Set(
  `the and for that this with have just from they what your about there their would were when will been more like than them into some only also because which other really even still much people does dont didnt cant its it's i'm im you're doesn't don't can't i've that's here there's what's actually honestly every everyone anyone someone something thing things going being make made over after before same back first last week weeks month months year years time day days anything literally getting tried trying feel feels look looks know think want need sure lol okay ngl real talk agreed please thank thanks always never were here's let's isn't wasn't aren't could should might where while those these then them most many very well right left down off out our ours you yours his hers him her she he who why how can did had has was are not but all any one two three new now get got see say said use used using way yes`.split(
    /\s+/,
  ),
)

export interface TermCount {
  term: string
  count: number
}

export function topKeywords(items: Item[], n = 12, exclude: string[] = []): TermCount[] {
  const ex = new Set(exclude.map((e) => e.toLowerCase()))
  const c = new Map<string, number>()
  for (const i of items) {
    const seen = new Set<string>()
    for (const w of `${i.title ?? ''} ${i.text}`.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []) {
      const word = w.replace(/^'+|'+$/g, '')
      if (STOP.has(word) || ex.has(word) || seen.has(word)) continue
      seen.add(word)
      c.set(word, (c.get(word) ?? 0) + 1)
    }
  }
  return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([term, count]) => ({ term, count }))
}

const GENERIC_TAGS = new Set(['fyp', 'foryou', 'viral', 'storytime'])

export function topHashtags(items: Item[], n = 12, exclude: string[] = []): TermCount[] {
  const ex = new Set(exclude.map((e) => e.toLowerCase().replace(/^#/, '')))
  const c = new Map<string, number>()
  for (const i of items)
    for (const h of i.hashtags) if (!GENERIC_TAGS.has(h) && !ex.has(h)) c.set(h, (c.get(h) ?? 0) + 1)
  return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([term, count]) => ({ term: '#' + term, count }))
}

// ---------------------------------------------------------------- search

export type SortKey = 'newest' | 'engaged' | 'growing'

export interface SearchOptions {
  query: string
  rangeDays: number
  platform: 'all' | Platform
  region: 'all' | Region
  topics: Topic[]
  sentiments: Sentiment[]
  type: 'all' | 'post' | 'comment'
  minEngagement: number
  community: string
  sort: SortKey
}

/** engagement per hour since posting — used for "fastest growing" */
export const velocity = (i: Item, now: number) => engagementOf(i) / Math.max(1, ageMs(i, now) / HOUR)

export function searchItems(ds: Dataset, o: SearchOptions): { results: Item[]; parsed: ParsedQuery } {
  const parsed = parseQuery(o.query)
  const base = filterItems(ds.items, { rangeDays: o.rangeDays, platform: o.platform, region: o.region }, ds.now)
  const results = base.filter((i) => {
    if (o.topics.length && !o.topics.includes(i.topic)) return false
    if (o.sentiments.length && !o.sentiments.includes(i.sentiment)) return false
    if (o.type !== 'all' && i.type !== o.type) return false
    if (o.minEngagement && engagementOf(i) < o.minEngagement) return false
    if (o.community && i.community !== o.community) return false
    return parsed.isEmpty || matchesQuery(i, parsed, haystack(i))
  })
  const now = ds.now
  if (o.sort === 'newest') results.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  else if (o.sort === 'engaged') results.sort((a, b) => engagementOf(b) - engagementOf(a))
  else results.sort((a, b) => velocity(b, now) - velocity(a, now))
  return { results, parsed }
}

export function communities(ds: Dataset): string[] {
  return [...new Set(ds.items.map((i) => i.community))].sort((a, b) => a.localeCompare(b))
}

export function toCsvRows(items: Item[]) {
  return items.map((i) => ({
    id: i.id,
    platform: i.platform,
    type: i.type,
    parent_id: i.parentId,
    community: i.community,
    author: i.author,
    title: i.title,
    text: i.text,
    hashtags: i.hashtags.map((h) => '#' + h).join(' '),
    created_at: i.createdAt,
    likes: i.likes,
    comments: i.comments,
    shares: i.shares,
    views: i.views,
    sentiment: i.sentiment,
    topic: i.topic,
    region: i.region,
  }))
}

// ---------------------------------------------------------------- conversations

export function getItem(ds: Dataset, id: string) {
  return ds.byId.get(id)
}

export const getChildren = (ds: Dataset, id: string) => ds.children.get(id) ?? []

export function relatedItems(ds: Dataset, item: Item, n = 4): Item[] {
  const root = ds.byId.get(item.rootId) ?? item
  const words = new Set(topKeywords([root], 8).map((t) => t.term))
  return ds.items
    .filter((i) => i.type === 'post' && i.id !== root.id && i.topic === root.topic)
    .map((i) => {
      const hay = haystack(i)
      let score = 0
      for (const w of words) if (hay.includes(w)) score++
      for (const h of root.hashtags) if (i.hashtags.includes(h)) score += 2
      return { i, score: score + engagementOf(i) / 1e6 }
    })
    .sort((a, b) => b.score - a.score)
    .filter((x, idx, arr) => arr.findIndex((y) => y.i.text.slice(0, 40) === x.i.text.slice(0, 40)) === idx && x.i.text.slice(0, 40) !== root.text.slice(0, 40))
    .slice(0, n)
    .map((x) => x.i)
}

/** A plausible engagement curve from the item's final numbers (fast early growth, then flattening). */
export function engagementCurve(item: Item, now: number) {
  const age = Math.max(HOUR, ageMs(item, now))
  const steps = 12
  let seed = [...item.id].reduce((a, c) => a + c.charCodeAt(0), 0)
  const jitter = () => {
    seed = (seed * 9301 + 49297) % 233280
    return 0.92 + (seed / 233280) * 0.16
  }
  let prevShape = 0
  return Array.from({ length: steps + 1 }, (_, k) => {
    const f = k / steps
    // cumulative counts never go down, so clamp to the previous step
    const raw = k === steps ? 1 : Math.min(1, ((1 - Math.exp(-4.2 * f)) / (1 - Math.exp(-4.2))) * jitter())
    const shape = (prevShape = Math.max(prevShape, raw))
    const hours = (age * f) / HOUR
    return {
      label: hours < 3 ? `${Math.round(hours * 60)}m` : hours < 48 ? `${Math.round(hours)}h` : `${Math.round(hours / 24)}d`,
      likes: Math.round(item.likes * shape),
      comments: Math.round(item.comments * shape),
      shares: Math.round(item.shares * shape),
    }
  })
}

// ---------------------------------------------------------------- jobs & sources

export function itemsForJob(ds: Dataset, job: Job): Item[] {
  return ds.items.filter((i) => {
    if (!job.platforms.includes(i.platform)) return false
    if (job.region !== 'both' && i.region !== job.region) return false
    if (!job.includeComments && i.type === 'comment') return false
    if (job.minEngagement && engagementOf(i) < job.minEngagement) return false
    if (i.platform === 'reddit' && !job.allReddit && job.subreddits.length && !job.subreddits.includes(i.community)) return false
    const tiktokTags = i.platform === 'tiktok' && job.tiktokMode === 'hashtags' ? job.tiktokHashtags : []
    return matchesJob(i, { ...job, hashtags: [...job.hashtags, ...tiktokTags] })
  })
}

/** fake but stable "estimated items per run" for the job form review step */
export function estimateItemsPerRun(ds: Dataset, job: Job): { perRun: number; perDay: number; matches30d: number } {
  const matches = itemsForJob(ds, job).length
  const perDay = Math.round((matches / 30) * 40) // the demo dataset is a ~1/40 sample of real volume
  const runsPerDay = job.schedule === 'manual' ? 1 : Math.max(1 / 7, DAY / intervalMs(job))
  return { perRun: Math.max(job.schedule === 'manual' ? perDay : 1, Math.round(perDay / runsPerDay)), perDay, matches30d: matches }
}

export function sourceStats(ds: Dataset, platform: Platform, g?: GlobalFilters) {
  const its = ds.items.filter((i) => i.platform === platform && (!g || ((g.region === 'all' || i.region === g.region) && dayIdx(i.createdAt, ds.now) < g.range)))
  const last = its.reduce((m, i) => (i.createdAt > m ? i.createdAt : m), '')
  return { items: its.length, posts: its.filter((i) => i.type === 'post').length, last24: its.filter((i) => dayIdx(i.createdAt, ds.now) < 1).length, lastItemAt: last }
}

// ---------------------------------------------------------------- global filters for jobs

/** Does a job collect from the platform/region chosen in the top bar? */
export function jobMatchesFilters(job: Job, g: GlobalFilters): boolean {
  if (g.platform !== 'all' && !job.platforms.includes(g.platform)) return false
  if (g.region !== 'all' && job.region !== 'both' && job.region !== g.region) return false
  return true
}

/** Runs that started within the selected date range (running ones always included). */
export function runsInRange<T extends { startedAt: string; status: string }>(runs: T[], rangeDays: number, now = Date.now()): T[] {
  return runs.filter((r) => r.status === 'running' || now - new Date(r.startedAt).getTime() < rangeDays * DAY)
}

/** A short human description of the active top-bar filters, e.g. "last 14 days · Reddit · Canada". */
export function describeFilters(g: GlobalFilters): string {
  const parts = [`last ${g.range} days`]
  if (g.platform !== 'all') parts.push(g.platform === 'reddit' ? 'Reddit' : 'TikTok')
  if (g.region !== 'all') parts.push(g.region === 'US' ? 'US' : 'Canada')
  return parts.join(' · ')
}
