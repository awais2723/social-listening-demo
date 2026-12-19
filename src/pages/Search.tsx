import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, Search as SearchIcon, SearchX, X } from 'lucide-react'
import { useData } from '../context/data'
import { useFilters } from '../context/filters'
import { useToast } from '../context/toast'
import { communities, platformSplit, searchItems, timeSeries, toCsvRows, topHashtags, topKeywords, type SearchOptions, type SortKey } from '../lib/dataService'
import { cx, downloadCsv, num } from '../lib/format'
import { TOPICS, type Platform, type Sentiment, type Topic } from '../types'
import { Button, Card, CardHeader, EmptyState, inputCls, PageHeader, Segmented, Skeleton } from '../components/ui'
import { COLORS, MiniMentions } from '../components/charts'
import { ItemCard } from '../components/ItemCard'

const PAGE = 25
const EXAMPLES = ['grocery prices', '"run club"', '#nobuy2027', 'ai agent -leak', 'protein coffee']

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'rounded border px-2 py-0.5 text-xs transition-colors',
        active
          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
          : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600',
      )}
    >
      {children}
    </button>
  )
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-slate-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

export function SearchPage() {
  const { ds } = useData()
  const { filters } = useFilters()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [input, setInput] = useState(params.get('q') ?? '')
  const initialTopic = params.get('topic') as Topic | null
  const [o, setO] = useState<SearchOptions>({
    query: params.get('q') ?? '',
    rangeDays: filters.range,
    platform: filters.platform,
    region: filters.region,
    topics: initialTopic && TOPICS.includes(initialTopic) ? [initialTopic] : [],
    sentiments: [],
    type: 'all',
    minEngagement: 0,
    community: '',
    sort: 'newest',
  })
  const [limit, setLimit] = useState(PAGE)
  const [showFilters, setShowFilters] = useState(() => window.innerWidth >= 1024)
  const set = (p: Partial<SearchOptions>) => {
    setO((x) => ({ ...x, ...p }))
    setLimit(PAGE)
  }

  // global filters in the top bar drive the local ones too
  useEffect(() => set({ rangeDays: filters.range, platform: filters.platform, region: filters.region }), [filters.range, filters.platform, filters.region])

  // live search while typing (deferred so typing stays smooth)
  const deferredInput = useDeferredValue(input)
  useEffect(() => {
    set({ query: deferredInput })
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (deferredInput) n.set('q', deferredInput)
        else n.delete('q')
        n.delete('topic')
        return n
      },
      { replace: true },
    )
  }, [deferredInput, setParams])

  const res = useMemo(() => (ds ? searchItems(ds, o) : null), [ds, o])
  const side = useMemo(() => {
    if (!ds || !res) return null
    const exclude = [...res.parsed.words, ...res.parsed.phrases.flatMap((p) => p.split(' '))]
    return {
      series: timeSeries(res.results, o.rangeDays, ds.now),
      keywords: topKeywords(res.results, 10, exclude),
      hashtags: topHashtags(res.results, 10, res.parsed.hashtags),
      split: platformSplit(res.results),
    }
  }, [ds, res, o.rangeDays])
  const comms = useMemo(() => (ds ? communities(ds) : []), [ds])

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
  const activeCount = o.topics.length + o.sentiments.length + (o.type !== 'all' ? 1 : 0) + (o.minEngagement ? 1 : 0) + (o.community ? 1 : 0)

  const exportCsv = () => {
    if (!res?.results.length) return
    downloadCsv(`search-${(o.query || 'all').replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}-${new Date().toISOString().slice(0, 10)}.csv`, toCsvRows(res.results))
    toast('success', 'CSV exported', `${num(res.results.length)} rows downloaded`)
  }

  const createJob = () => {
    const p = res!.parsed
    navigate('/jobs/new', {
      state: {
        prefill: {
          name: o.query ? `Search: ${o.query.slice(0, 40)}` : 'New search job',
          includeKeywords: [...p.phrases, ...(p.words.length ? [p.words.join(' ')] : [])],
          excludeKeywords: p.excludes,
          hashtags: p.hashtags.map((h) => '#' + h),
          tiktokHashtags: p.hashtags.map((h) => '#' + h),
          tiktokMode: p.hashtags.length ? 'hashtags' : 'keywords',
          platforms: o.platform === 'all' ? ['reddit', 'tiktok'] : [o.platform],
          region: o.region === 'all' ? 'both' : o.region,
          allReddit: !o.community.startsWith('r/'),
          subreddits: o.community.startsWith('r/') ? [o.community] : [],
          minEngagement: o.minEngagement,
          includeComments: o.type !== 'post',
        },
      },
    })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Search"
        subtitle="Search every collected post and comment. Everything runs in your browser."
        actions={
          <>
            <Button onClick={exportCsv} disabled={!res?.results.length}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
            <Button variant="primary" onClick={createJob} disabled={!res}>
              Create job from this search
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Try: grocery prices -costco   "run club"   #nobuy2027'
            className="h-11 w-full rounded-md border border-slate-300 bg-white pr-10 pl-10 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-slate-500"
          />
          {input && (
            <button onClick={() => setInput('')} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <span>
            <code className="num">"exact phrase"</code> · <code className="num">-exclude</code> · <code className="num">#hashtag</code> · words are combined with AND
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            Examples:
            {EXAMPLES.map((e) => (
              <button key={e} onClick={() => setInput(e)} className="num text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900 hover:decoration-slate-500 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-white">
                {e}
              </button>
            ))}
          </span>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[260px_1fr_300px] lg:grid-cols-[240px_1fr]">
        {/* filters */}
        <div className="space-y-4">
          <Card className="p-4">
            <button onClick={() => setShowFilters(!showFilters)} className="flex w-full items-center justify-between text-sm font-semibold text-slate-900 dark:text-white">
              <span className="flex items-center gap-2">Filters {activeCount > 0 && <span className="num rounded bg-slate-900 px-1.5 text-[10px] text-white dark:bg-slate-100 dark:text-slate-900">{activeCount}</span>}</span>
              <span className="text-xs font-normal text-slate-400">{showFilters ? 'Hide' : 'Show'}</span>
            </button>
            {showFilters && (
              <div className="mt-4 space-y-5">
                <FilterGroup label="Date range">
                  <Segmented value={o.rangeDays} onChange={(v) => set({ rangeDays: v })} size="sm" options={[{ value: 1, label: '24h' }, { value: 7, label: '7d' }, { value: 14, label: '14d' }, { value: 30, label: '30d' }]} />
                </FilterGroup>
                <FilterGroup label="Platform">
                  <Segmented<'all' | Platform> value={o.platform} onChange={(v) => set({ platform: v })} size="sm" options={[{ value: 'all', label: 'All' }, { value: 'reddit', label: 'Reddit' }, { value: 'tiktok', label: 'TikTok' }]} />
                </FilterGroup>
                <FilterGroup label="Region">
                  <Segmented value={o.region} onChange={(v) => set({ region: v })} size="sm" options={[{ value: 'all', label: 'Both' }, { value: 'US', label: 'US' }, { value: 'CA', label: 'Canada' }]} />
                </FilterGroup>
                <FilterGroup label="Type">
                  <Segmented value={o.type} onChange={(v) => set({ type: v })} size="sm" options={[{ value: 'all', label: 'All' }, { value: 'post', label: 'Posts' }, { value: 'comment', label: 'Comments' }]} />
                </FilterGroup>
                <FilterGroup label="Topic">
                  {TOPICS.map((t) => (
                    <Chip key={t} active={o.topics.includes(t)} onClick={() => set({ topics: toggle(o.topics, t) })}>
                      {t}
                    </Chip>
                  ))}
                </FilterGroup>
                <FilterGroup label="Sentiment">
                  {(['positive', 'neutral', 'negative'] as Sentiment[]).map((s) => (
                    <Chip key={s} active={o.sentiments.includes(s)} onClick={() => set({ sentiments: toggle(o.sentiments, s) })}>
                      <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: COLORS[s] }} />
                      {s[0].toUpperCase() + s.slice(1)}
                    </Chip>
                  ))}
                </FilterGroup>
                <div>
                  <p className="mb-2 flex justify-between text-xs font-medium text-slate-500">
                    Min. engagement <span className="normal-case tabular-nums text-slate-600 dark:text-slate-300">{num(o.minEngagement)}+</span>
                  </p>
                  <input type="range" min={0} max={2000} step={25} value={o.minEngagement} onChange={(e) => set({ minEngagement: Number(e.target.value) })} className="w-full accent-slate-800 dark:accent-slate-300" />
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-slate-500">Community</p>
                  <select value={o.community} onChange={(e) => set({ community: e.target.value })} className={inputCls}>
                    <option value="">All communities</option>
                    {comms.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                {activeCount > 0 && (
                  <Button size="sm" variant="ghost" className="w-full" onClick={() => set({ topics: [], sentiments: [], type: 'all', minEngagement: 0, community: '' })}>
                    Clear filters
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* results */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-slate-500">{res ? <><span className="num text-slate-900 dark:text-white">{num(res.results.length)}</span> results</> : 'Loading…'}</p>
            <Segmented<SortKey> value={o.sort} onChange={(v) => set({ sort: v })} size="sm" options={[{ value: 'newest', label: 'Newest' }, { value: 'engaged', label: 'Most engaged' }, { value: 'growing', label: 'Fastest growing' }]} />
          </div>
          {!res ? (
            Array.from({ length: 4 }, (_, i) => (
              <Card key={i} className="space-y-2 p-4">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </Card>
            ))
          ) : res.results.length === 0 ? (
            <Card>
              <EmptyState icon={<SearchX className="h-6 w-6" />} title="No conversations match" body="Try fewer words, remove an exclusion, widen the date range or clear some filters." action={activeCount > 0 ? <Button onClick={() => set({ topics: [], sentiments: [], type: 'all', minEngagement: 0, community: '' })}>Clear filters</Button> : undefined} />
            </Card>
          ) : (
            <>
              <Card className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
                {res.results.slice(0, limit).map((i) => (
                  <ItemCard key={i.id} item={i} highlights={res.parsed.highlights} flat />
                ))}
              </Card>
              {limit < res.results.length && (
                <div className="flex justify-center pt-2">
                  <Button onClick={() => setLimit(limit + PAGE)}>Load more ({num(res.results.length - limit)} remaining)</Button>
                </div>
              )}
            </>
          )}
        </div>

        {/* insight panel */}
        <div className="space-y-4 lg:col-span-2 xl:col-span-1">
          {side && (
            <div className="grid gap-4 md:grid-cols-2 xl:sticky xl:top-24 xl:grid-cols-1">
              <Card>
                <CardHeader title="Mentions over time" subtitle={o.query ? `For “${o.query}”` : 'All matching results'} />
                <div className="px-2 pb-3">
                  <MiniMentions data={side.series} />
                </div>
              </Card>
              <Card>
                <CardHeader title="Platform split" />
                <div className="space-y-2.5 px-5 pb-5">
                  {side.split.map((s) => {
                    const share = res!.results.length ? (s.count / res!.results.length) * 100 : 0
                    return (
                      <div key={s.platform}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-300">{s.platform === 'reddit' ? 'Reddit' : 'TikTok'}</span>
                          <span className="tabular-nums text-slate-500">{num(s.count)} · {Math.round(share)}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${share}%`, background: COLORS[s.platform] }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </Card>
              <Card className="md:col-span-2 xl:col-span-1">
                <CardHeader title="Co-occurring terms" subtitle="Click to add to your search" />
                <div className="space-y-3 px-5 pb-5">
                  <div className="flex flex-wrap gap-1.5">
                    {side.keywords.map((k) => (
                      <button key={k.term} onClick={() => setInput((s) => `${s} ${k.term}`.trim())} className="rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:text-slate-300">
                        {k.term} <span className="opacity-60">{k.count}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {side.hashtags.map((k) => (
                      <button key={k.term} onClick={() => setInput((s) => `${s} ${k.term}`.trim())} className="rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-500 hover:border-slate-400 dark:border-slate-700 dark:text-slate-400">
                        {k.term} <span className="opacity-60">{k.count}</span>
                      </button>
                    ))}
                    {!side.hashtags.length && <span className="text-xs text-slate-400">No hashtags in these results.</span>}
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
