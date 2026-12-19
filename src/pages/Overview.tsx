import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../context/data'
import { useFilters } from '../context/filters'
import { useJobs } from '../context/jobs'
import {
  computeTrends,
  dayIdx,
  filterItems,
  globalItems,
  platformSplit,
  risingTerms,
  sentimentSummary,
  timeSeries,
  topicBreakdown,
  type TrendRow,
} from '../lib/dataService'
import { num, pct } from '../lib/format'
import type { Platform } from '../types'
import { Badge, Button, Card, CardHeader, PageHeader, Skeleton } from '../components/ui'
import { COLORS, Legend, MentionsChart, PlatformDonut, SentimentBars, TopicBars } from '../components/charts'
import { KpiSkeleton, KpiStrip, RisingList, TermCloud } from '../components/widgets'
import { ItemRow } from '../components/ItemCard'

export function OverviewSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-14 w-72" />
      <Card className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <KpiSkeleton key={i} />
        ))}
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4 md:col-span-2"><Skeleton className="h-72" /></Card>
        <Card className="p-4"><Skeleton className="h-72" /></Card>
      </div>
    </div>
  )
}

export function Overview() {
  const { ds } = useData()
  const { filters } = useFilters()
  const { jobs, runs } = useJobs()
  const navigate = useNavigate()

  const m = useMemo(() => {
    if (!ds) return null
    const items = globalItems(ds, filters)
    const scoped = filterItems(ds.items, { platform: filters.platform, region: filters.region }, ds.now)
    const prev = filters.range * 2 <= 30 ? filterItems(scoped, { rangeDays: filters.range, offsetDays: filters.range }, ds.now) : null
    const last24 = scoped.filter((i) => dayIdx(i.createdAt, ds.now) < 1).length
    const prev24 = scoped.filter((i) => dayIdx(i.createdAt, ds.now) === 1).length
    const series = timeSeries(items, filters.range, ds.now)
    const trends = computeTrends(ds, filters)
    const sent = sentimentSummary(items)
    const prevSent = prev ? sentimentSummary(prev) : null
    return {
      items,
      total: items.length,
      totalDelta: prev && prev.length ? ((items.length - prev.length) / prev.length) * 100 : null,
      last24,
      last24Delta: prev24 ? ((last24 - prev24) / prev24) * 100 : null,
      series,
      spark14: timeSeries(scoped, 14, ds.now).map((p) => p.total),
      trends,
      emerging: trends.filter((t) => t.emerging),
      emergingKw: trends.filter((t) => t.emerging && t.type === 'keyword').sort((a, b) => b.m7 - a.m7),
      risingKw: risingTerms(trends, 'keyword'),
      risingTags: risingTerms(trends, 'hashtag'),
      topics: topicBreakdown(items),
      split: platformSplit(items),
      sent,
      sentDelta: prevSent ? sent.score - prevSent.score : null,
      latest: [...items].filter((i) => i.type === 'post').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    }
  }, [ds, filters])

  if (!ds || !m) return <OverviewSkeleton />

  const platforms: Platform[] = filters.platform === 'all' ? ['reddit', 'tiktok'] : [filters.platform]
  const activeJobs = jobs.filter((j) => j.status === 'active').length
  const runsToday = runs.filter((r) => Date.now() - new Date(r.startedAt).getTime() < 86_400_000).length
  const openTrend = (r: TrendRow) => navigate(`/trends?term=${encodeURIComponent(r.term)}`)
  const emergingNames = m.emerging.filter((e) => e.type === 'keyword').slice(0, 4).map((e) => `“${e.term}”`)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Overview"
        subtitle={<>Reddit and TikTok conversations in the US and Canada, last {filters.range} days.</>}
        actions={<Button onClick={() => navigate('/search')}>Search conversations</Button>}
      />

      <KpiStrip
        items={[
          { label: 'Mentions', value: num(m.total), delta: m.totalDelta, hint: m.totalDelta === null ? 'no earlier period to compare' : 'vs previous period', spark: m.series.map((p) => p.total) },
          { label: 'New in last 24h', value: num(m.last24), delta: m.last24Delta, hint: 'vs day before', spark: m.spark14 },
          { label: 'Active jobs', value: activeJobs, hint: `${runsToday} runs in the last 24h` },
          { label: 'Emerging trends', value: m.emergingKw.length, hint: m.emergingKw.slice(0, 2).map((e) => e.term).join(', ') + (m.emergingKw.length > 2 ? ' and more' : '') },
          {
            label: 'Net sentiment',
            value: <span className={m.sent.score > 0 ? 'text-emerald-700 dark:text-emerald-400' : m.sent.score < 0 ? 'text-red-700 dark:text-red-400' : ''}>{m.sent.score > 0 ? '+' : ''}{m.sent.score}</span>,
            delta: m.sentDelta,
            deltaUnit: 'pts',
            hint: `${Math.round((m.sent.positive / Math.max(1, m.sent.total)) * 100)}% positive`,
          },
        ]}
      />

      <p className="section-label pt-2">Volume</p>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader title="Mentions per day" subtitle="Posts and comments" action={<Legend items={platforms.map((p) => ({ label: p === 'reddit' ? 'Reddit' : 'TikTok', color: COLORS[p] }))} />} />
          <div className="px-2 pb-3">
            <MentionsChart data={m.series} platforms={platforms} />
          </div>
        </Card>
        <Card>
          <CardHeader title="By platform" />
          <div className="px-4 pb-4">
            <PlatformDonut data={m.split} height={190} />
            <table className="mt-3 w-full text-[13px]">
              <tbody>
                {m.split.map((s) => (
                  <tr key={s.platform} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-1.5">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <span className="h-2 w-2 rounded-[2px]" style={{ background: COLORS[s.platform] }} />
                        {s.platform === 'reddit' ? 'Reddit' : 'TikTok'}
                      </span>
                    </td>
                    <td className="num py-1.5 text-right text-slate-900 dark:text-white">{num(s.count)}</td>
                    <td className="num w-14 py-1.5 text-right text-slate-400">{Math.round((s.count / Math.max(1, m.total)) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <p className="section-label pt-2">What's rising · this week vs last week</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Keywords" />
          <div className="pb-2"><RisingList rows={m.risingKw} onSelect={openTrend} /></div>
        </Card>
        <Card>
          <CardHeader title="Hashtags" />
          <div className="pb-2"><RisingList rows={m.risingTags} onSelect={openTrend} /></div>
        </Card>
      </div>

      <p className="section-label pt-2">Conversation mix</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Topics" subtitle="Select a topic to open it in Search" />
          <div className="px-2 pb-3">
            <TopicBars data={m.topics} onSelect={(t) => navigate(`/search?topic=${encodeURIComponent(t)}`)} />
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Sentiment per day"
            action={<Legend items={[{ label: 'Positive', color: COLORS.positive }, { label: 'Neutral', color: COLORS.neutral }, { label: 'Negative', color: COLORS.negative }]} />}
          />
          <div className="px-2 pb-3">
            <SentimentBars data={m.series} />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Most-mentioned terms"
            subtitle="Larger = more mentions in this period"
            action={
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--c-emerging)]" /> Emerging
              </span>
            }
          />
          <TermCloud rows={m.trends} onSelect={openTrend} />
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Analyst notes" action={<Badge>AI summary · coming soon</Badge>} />
          <div className="space-y-3 px-4 pb-4 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              Volume is {m.totalDelta !== null && m.totalDelta >= 0 ? <strong className="font-medium text-slate-900 dark:text-white">up {pct(m.totalDelta)}</strong> : 'steady'} on the previous period. Most of the lift comes from a few new topics{emergingNames.length ? <>: {emergingNames.join(', ')}</> : null}.
            </p>
            <p>Cost of living is still the biggest negative thread (grocery prices, rent). Lifestyle and dating topics lean positive, mostly on TikTok.</p>
            <p className="border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-slate-800">
              This note is placeholder text. In the full product it will be written from live data, with links to the conversations behind each point.
            </p>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Latest posts" action={<button onClick={() => navigate('/search')} className="text-xs text-slate-500 hover:text-slate-900 hover:underline dark:hover:text-white">View all in Search</button>} />
        <div className="grid gap-x-6 px-1 pb-2 md:grid-cols-2">
          {m.latest.map((i) => (
            <ItemRow key={i.id} item={i} />
          ))}
        </div>
      </Card>
    </div>
  )
}
