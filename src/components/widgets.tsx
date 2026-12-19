import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import type { Dataset, TrendRow } from '../lib/dataService'
import { engagementOf, filterItems, itemsForTerm, platformSplit, timeSeries } from '../lib/dataService'
import type { GlobalFilters, Platform } from '../types'
import { compact, cx, pct, shortDate } from '../lib/format'
import { Badge, Button, Card, Drawer, PlatformChip, SentimentScore, Skeleton } from './ui'
import { COLORS, Legend, MentionsChart, PlatformDonut, Sparkline } from './charts'
import { ItemRow } from './ItemCard'

// ---------------------------------------------------------------- KPI strip

export interface Kpi {
  label: string
  value: ReactNode
  delta?: number | null
  deltaUnit?: '%' | 'pts'
  hint?: string
  spark?: number[]
}

function Delta({ delta, unit }: { delta: number | null; unit: '%' | 'pts' }) {
  if (delta === null) return <span className="text-slate-400">—</span>
  const up = delta > 0.5
  const down = delta < -0.5
  const text = unit === 'pts' ? `${delta > 0 ? '+' : ''}${Math.round(delta)} pts` : pct(delta)
  return (
    <span className={cx('num inline-flex items-center gap-0.5', up && 'text-emerald-700 dark:text-emerald-400', down && 'text-red-700 dark:text-red-400', !up && !down && 'text-slate-500')}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : down ? <ArrowDownRight className="h-3 w-3" /> : null}
      {text}
    </span>
  )
}

/** One bordered strip of metrics, divided by hairlines — reads like a real analytics header. */
export function KpiStrip({ items }: { items: Kpi[] }) {
  return (
    <Card className="grid grid-cols-2 divide-slate-200 sm:grid-cols-3 xl:grid-cols-5 xl:divide-x dark:divide-slate-800">
      {items.map((k, i) => (
        <div key={k.label} className={cx('px-4 py-3.5', i > 0 && 'border-t border-slate-200 xl:border-t-0 dark:border-slate-800', i === 1 && 'border-t-0 sm:border-t-0', i === 2 && 'sm:border-t-0')}>
          <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
          <div className="mt-1 flex items-end justify-between gap-2">
            <div className="num text-[22px] font-medium leading-none tracking-tight text-slate-900 dark:text-white">{k.value}</div>
            {k.spark && <Sparkline data={k.spark} width={64} height={22} />}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {k.delta !== undefined && <Delta delta={k.delta} unit={k.deltaUnit ?? '%'} />}
            {k.hint && <span className="truncate text-slate-500">{k.hint}</span>}
          </div>
        </div>
      ))}
    </Card>
  )
}

export function KpiSkeleton() {
  return (
    <div className="p-4">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-6 w-20" />
      <Skeleton className="mt-2 h-3 w-28" />
    </div>
  )
}

export function GrowthBadge({ growth }: { growth: number | null }) {
  if (growth === null) return <span className="text-xs font-medium text-[var(--c-emerging)]">new</span>
  const tone = growth > 0.5 ? 'text-emerald-700 dark:text-emerald-400' : growth < -10 ? 'text-red-700 dark:text-red-400' : 'text-slate-500'
  return <span className={cx('num text-xs', tone)}>{pct(growth)}</span>
}

export function EmergingBadge() {
  return <Badge tone="amber">Emerging</Badge>
}

// ---------------------------------------------------------------- rising terms list

export function RisingList({ rows, onSelect }: { rows: TrendRow[]; onSelect: (r: TrendRow) => void }) {
  if (!rows.length) return <p className="px-4 py-8 text-center text-[13px] text-slate-400">Nothing is rising for these filters.</p>
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-[11px] text-slate-400">
          <th className="py-1.5 pl-4 font-normal">Term</th>
          <th className="py-1.5 text-right font-normal">7d</th>
          <th className="py-1.5 pl-4 font-normal">Last 14 days</th>
          <th className="py-1.5 pr-4 text-right font-normal">Change</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.term} onClick={() => onSelect(r)} className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40">
            <td className="py-2 pl-4">
              <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
                {r.term}
                {r.emerging && <span className="h-1.5 w-1.5 rounded-full bg-[var(--c-emerging)]" title="Emerging" />}
              </span>
            </td>
            <td className="num py-2 text-right text-slate-600 dark:text-slate-300">{compact(r.m7)}</td>
            <td className="py-2 pl-4">
              <Sparkline data={r.spark.slice(-14)} color={r.emerging ? 'var(--c-emerging)' : COLORS.accent} width={84} height={20} />
            </td>
            <td className="py-2 pr-4 text-right">
              <GrowthBadge growth={r.growth} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ---------------------------------------------------------------- term cloud

export function TermCloud({ rows, onSelect }: { rows: TrendRow[]; onSelect: (r: TrendRow) => void }) {
  const top = [...rows].sort((a, b) => b.inRange - a.inRange).slice(0, 26)
  const max = Math.max(1, ...top.map((r) => r.inRange))
  const min = Math.min(...top.map((r) => r.inRange))
  // stable, non-alphabetical shuffle so big terms are spread out
  const ordered = top.map((r, i) => ({ r, k: (i * 7919) % 31 })).sort((a, b) => a.k - b.k).map((x) => x.r)
  return (
    <div className="flex min-h-[220px] flex-wrap content-center items-baseline justify-center gap-x-3.5 gap-y-1 px-6 pb-6">
      {ordered.map((r) => {
        const t = (r.inRange - min) / Math.max(1, max - min)
        const size = 12 + Math.sqrt(t) * 18
        return (
          <button
            key={r.term}
            onClick={() => onSelect(r)}
            title={`${r.term}: ${r.inRange} mentions, ${pct(r.growth)} week over week`}
            className={cx(
              'leading-tight tracking-tight transition-colors hover:underline hover:decoration-1 hover:underline-offset-4',
              r.emerging ? 'text-[var(--c-emerging)]' : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              t > 0.45 ? 'font-semibold' : t > 0.15 ? 'font-medium' : 'font-normal',
            )}
            style={{ fontSize: size, opacity: r.emerging ? 1 : 0.5 + t * 0.5 }}
          >
            {r.term}
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- trend detail drawer

export function TrendDetail({ ds, row, filters, rows, onSelect, onClose }: { ds: Dataset; row: TrendRow | null; filters: GlobalFilters; rows: TrendRow[]; onSelect: (r: TrendRow) => void; onClose: () => void }) {
  const navigate = useNavigate()
  if (!row) return null
  const scoped = filterItems(ds.items, { platform: filters.platform, region: filters.region }, ds.now)
  const hits = itemsForTerm(scoped, row.term, row.type)
  const inRange = filterItems(hits, { rangeDays: filters.range }, ds.now)
  const series = timeSeries(inRange, filters.range, ds.now)
  const split = platformSplit(inRange)
  const top = [...inRange].sort((a, b) => (a.type === b.type ? engagementOf(b) - engagementOf(a) : a.type === 'post' ? -1 : 1)).slice(0, 6)
  const platforms: Platform[] = filters.platform === 'all' ? ['reddit', 'tiktok'] : [filters.platform]
  const related = row.related.map((t) => rows.find((r) => r.term === t)).filter(Boolean) as TrendRow[]

  const track = () =>
    navigate('/jobs/new', {
      state: {
        prefill: {
          name: `Track: ${row.term}`,
          includeKeywords: row.type === 'keyword' ? [row.term] : [],
          hashtags: row.type === 'hashtag' ? [row.term] : [],
          tiktokHashtags: row.type === 'hashtag' ? [row.term] : [],
          tiktokMode: row.type === 'hashtag' ? 'hashtags' : 'keywords',
          schedule: 'hourly',
        },
      },
    })

  return (
    <Drawer
      open
      onClose={onClose}
      title="Trend detail"
    >
      <div className="space-y-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">{row.term}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge tone={row.type === 'hashtag' ? 'blue' : 'indigo'}>{row.type}</Badge>
              <Badge>{row.topic}</Badge>
              {row.emerging && <EmergingBadge />}
              {row.firstSeen && <span className="text-xs text-slate-500">First seen {shortDate(row.firstSeen)}</span>}
            </div>
          </div>
          <Button variant="primary" onClick={track}>
            Track this trend
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {[
            ['24h', compact(row.m24)],
            ['7 days', compact(row.m7)],
            ['Growth (7d)', pct(row.growth)],
          ].map(([l, v]) => (
            <div key={l} className="rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">{l}</p>
              <p className="num text-base text-slate-900 dark:text-white">{v}</p>
            </div>
          ))}
          <div className="rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
            <p className="text-[11px] text-slate-500">Net sentiment</p>
            <p className="text-base"><SentimentScore score={row.sentiment.score} /></p>
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Mentions over time · {filters.range}d</p>
            <Legend items={platforms.map((p) => ({ label: p === 'reddit' ? 'Reddit' : 'TikTok', color: COLORS[p] }))} />
          </div>
          <MentionsChart data={series} platforms={platforms} height={200} />
        </div>

        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <div>
            <p className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">Platform split</p>
            <PlatformDonut data={split} height={160} />
            <div className="mt-1 flex justify-center gap-2">
              {split.map((s) => (
                <PlatformChip key={s.platform} platform={s.platform} label={`${s.count}`} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Related terms</p>
            <div className="flex flex-wrap gap-1.5">
              {related.length ? (
                related.map((r) => (
                  <button key={r.term} onClick={() => onSelect(r)} className="rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-500">
                    {r.term} <span className="num text-slate-400">{pct(r.growth)}</span>
                  </button>
                ))
              ) : (
                <span className="text-xs text-slate-400">No related terms in this window.</span>
              )}
            </div>
          </div>
        </div>

        <div>
          <p className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">Top conversations</p>
          <div className="-mx-3">
            {top.length ? top.map((i) => <ItemRow key={i.id} item={i} />) : <p className="px-3 text-sm text-slate-400">No conversations in this window.</p>}
          </div>
        </div>
      </div>
    </Drawer>
  )
}
