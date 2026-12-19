export type Platform = 'reddit' | 'tiktok'
export type ItemType = 'post' | 'comment'
export type Sentiment = 'positive' | 'neutral' | 'negative'
export type Region = 'US' | 'CA'
export type Topic =
  | 'Social issues'
  | 'Relationships'
  | 'Pop culture'
  | 'Lifestyle'
  | 'Consumer behavior'
  | 'Technology'

export const TOPICS: Topic[] = [
  'Social issues',
  'Relationships',
  'Pop culture',
  'Lifestyle',
  'Consumer behavior',
  'Technology',
]

export interface Item {
  id: string
  platform: Platform
  type: ItemType
  parentId: string | null
  /** id of the top-level post this item belongs to (equals id for posts) */
  rootId: string
  depth: number
  community: string
  author: string
  title: string | null
  text: string
  hashtags: string[]
  createdAt: string
  likes: number
  comments: number
  shares: number
  views: number
  sentiment: Sentiment
  topic: Topic
  region: Region
}

export interface ItemsFile {
  generatedAt: string
  items: Item[]
}

export type TermType = 'keyword' | 'hashtag'

export interface TrendTerm {
  term: string
  type: TermType
  topic: Topic
  related: string[]
  firstSeen: string
  /** precomputed daily totals (oldest → newest), as an API snapshot would return */
  daily: { date: string; reddit: number; tiktok: number }[]
}

export interface TrendsFile {
  generatedAt: string
  terms: TrendTerm[]
}

export type Schedule = 'manual' | 'hourly' | 'every6h' | 'daily' | 'custom'
export type JobStatus = 'active' | 'paused' | 'completed' | 'failed'
export type RegionChoice = 'US' | 'CA' | 'both'
export type Backfill = '24h' | '7d' | '30d'

export interface Job {
  id: string
  name: string
  includeKeywords: string[]
  excludeKeywords: string[]
  hashtags: string[]
  platforms: Platform[]
  allReddit: boolean
  subreddits: string[]
  tiktokMode: 'hashtags' | 'keywords'
  tiktokHashtags: string[]
  region: RegionChoice
  schedule: Schedule
  /** interval in seconds when schedule is 'custom' */
  customIntervalSec?: number
  startDate: string
  endDate: string | null
  backfill: Backfill
  includeComments: boolean
  maxCommentsPerPost: number
  minEngagement: number
  status: JobStatus
  createdAt: string
  lastRunAt: string | null
  nextRunAt: string | null
  itemsCollected: number
}

export type RunStatus = 'success' | 'failed' | 'running'

export interface JobRun {
  id: string
  jobId: string
  startedAt: string
  status: RunStatus
  itemsFound: number
  newItems: number
  duplicates: number
  durationMs: number
  error?: string
  manual?: boolean
}

export type SourceStatus = 'demo' | 'coming_soon'

export interface Source {
  id: string
  name: string
  status: SourceStatus
  description: string
  collects: string[]
  color: string
}

export type RangeDays = 7 | 14 | 30
export type PlatformFilter = 'all' | Platform
export type RegionFilter = 'all' | Region

export interface GlobalFilters {
  range: RangeDays
  platform: PlatformFilter
  region: RegionFilter
}
