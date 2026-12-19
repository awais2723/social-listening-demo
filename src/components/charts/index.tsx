import { useId } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { DayPoint } from '../../lib/dataService'
import type { Platform } from '../../types'
import { compact, cx, num } from '../../lib/format'

export const COLORS = {
  reddit: 'var(--c-reddit)',
  tiktok: 'var(--c-tiktok)',
  positive: 'var(--c-pos)',
  neutral: 'var(--c-neu)',
  negative: 'var(--c-neg)',
  accent: 'var(--c-accent)',
}

const axisProps = { tickLine: false, axisLine: false, tick: { fontSize: 11 } } as const

// ---------------------------------------------------------------- tooltip & legend

interface TipEntry {
  name?: string | number
  value?: number | string
  color?: string
  dataKey?: string | number
  payload?: Record<string, unknown>
}

export function ChartTooltip({ active, payload, label, total }: { active?: boolean; payload?: TipEntry[]; label?: string | number; total?: boolean }) {
  if (!active || !payload?.length) return null
  const sum = payload.reduce((s, p) => s + Number(p.value ?? 0), 0)
  return (
    <div className="min-w-36 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900">
      {label !== undefined && <p className="mb-1 font-medium text-slate-900 dark:text-white">{label}</p>}
      <div className="space-y-1">
        {payload.map((p) => (
          <div key={String(p.dataKey ?? p.name)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="h-0.5 w-2.5 rounded-full" style={{ background: p.color }} />
              {p.name}
            </span>
            <span className="num text-slate-900 dark:text-slate-100">{num(Number(p.value ?? 0))}</span>
          </div>
        ))}
        {total && payload.length > 1 && (
          <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 dark:border-slate-700">
            <span className="text-slate-500">Total</span>
            <span className="num font-medium text-slate-900 dark:text-white">{num(sum)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- sparkline (pure SVG, cheap for tables)

export function Sparkline({ data, color = COLORS.accent, width = 96, height = 28, className }: { data: number[]; color?: string; width?: number; height?: number; className?: string }) {
  const id = useId().replace(/:/g, '')
  if (!data.length) return null
  const max = Math.max(1, ...data)
  const stepX = width / Math.max(1, data.length - 1)
  const pts = data.map((v, i) => [i * stepX, height - 2 - (v / max) * (height - 4)] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg width={width} height={height} className={cx('overflow-visible', className)} aria-hidden>
      <defs>
        <linearGradient id={`sg${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.12} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sg${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={1.8} fill={color} />
    </svg>
  )
}

// ---------------------------------------------------------------- mentions over time

export function MentionsChart({ data, platforms, height = 280 }: { data: DayPoint[]; platforms: Platform[]; height?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 20, left: -18, bottom: 0 }}>
        <defs>
          {platforms.map((p) => (
            <linearGradient key={p} id={`g${p}${id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={COLORS[p]} stopOpacity={0.12} />
              <stop offset="100%" stopColor={COLORS[p]} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--c-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={24} />
        <YAxis {...axisProps} allowDecimals={false} />
        <Tooltip content={<ChartTooltip total />} cursor={{ stroke: 'var(--c-axis)', strokeDasharray: '3 3' }} />
        {platforms.map((p) => (
          <Area
            key={p}
            type="monotone"
            dataKey={p}
            name={p === 'reddit' ? 'Reddit' : 'TikTok'}
            stroke={COLORS[p]}
            strokeWidth={1.75}
            fill={`url(#g${p}${id})`}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--c-surface)' }}
            animationDuration={600}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function SentimentBars({ data, height = 240 }: { data: DayPoint[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: -18, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="var(--c-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={24} />
        <YAxis {...axisProps} allowDecimals={false} />
        <Tooltip content={<ChartTooltip total />} cursor={{ fill: 'var(--c-grid)', opacity: 0.5 }} />
        <Bar dataKey="negative" name="Negative" stackId="s" fill={COLORS.negative} stroke="var(--c-surface)" strokeWidth={1} animationDuration={600} />
        <Bar dataKey="neutral" name="Neutral" stackId="s" fill={COLORS.neutral} stroke="var(--c-surface)" strokeWidth={1} animationDuration={600} />
        <Bar dataKey="positive" name="Positive" stackId="s" fill={COLORS.positive} stroke="var(--c-surface)" strokeWidth={1} radius={[2, 2, 0, 0]} animationDuration={600} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function TopicBars({ data, height = 240, onSelect }: { data: { topic: string; count: number }[]; height?: number; onSelect?: (t: string) => void }) {
  return (
    <div className="axis-sans">
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 36, left: 8, bottom: 0 }} barCategoryGap="28%">
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="topic" tickLine={false} axisLine={false} width={128} tick={{ fontSize: 12, fill: 'var(--c-axis)', fontFamily: 'var(--font-sans)' }} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--c-grid)', opacity: 0.5 }} />
        <Bar
          dataKey="count"
          name="Mentions"
          fill={COLORS.accent}
          radius={[0, 2, 2, 0]}
          barSize={14}
          animationDuration={600}
          label={{ position: 'right', fontSize: 11, fill: 'var(--c-axis)', fontFamily: 'var(--font-mono)', formatter: (v: unknown) => compact(Number(v)) }}
          onClick={(d: unknown) => onSelect?.((d as { topic: string }).topic)}
          className={onSelect ? 'cursor-pointer' : undefined}
        />
      </BarChart>
    </ResponsiveContainer>
    </div>
  )
}

export function PlatformDonut({ data, height = 200 }: { data: { platform: Platform; count: number }[]; height?: number }) {
  const total = data.reduce((s, d) => s + d.count, 0)
  const rows = data.map((d) => ({ ...d, name: d.platform === 'reddit' ? 'Reddit' : 'TikTok' }))
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip content={<ChartTooltip />} />
          <Pie data={rows} dataKey="count" nameKey="name" innerRadius="70%" outerRadius="90%" paddingAngle={1} stroke="var(--c-surface)" strokeWidth={2} cornerRadius={2} animationDuration={600}>
            {rows.map((d) => (
              <Cell key={d.platform} fill={COLORS[d.platform]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-xl font-medium text-slate-900 dark:text-white">{compact(total)}</span>
        <span className="text-[11px] text-slate-500">mentions</span>
      </div>
    </div>
  )
}

export function MiniMentions({ data, height = 120 }: { data: DayPoint[]; height?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id={`mm${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={COLORS.accent} stopOpacity={0.14} />
            <stop offset="100%" stopColor={COLORS.accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" hide />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--c-axis)', strokeDasharray: '3 3' }} />
        <Area type="monotone" dataKey="total" name="Mentions" stroke={COLORS.accent} strokeWidth={2} fill={`url(#mm${id})`} animationDuration={500} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function EngagementChart({ data, height = 160 }: { data: { label: string; likes: number; comments: number; shares: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--c-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={16} />
        <YAxis {...axisProps} tickFormatter={(v) => compact(v)} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--c-axis)', strokeDasharray: '3 3' }} />
        <Line type="monotone" dataKey="likes" name="Likes / upvotes" stroke="var(--c-accent)" strokeWidth={1.75} dot={false} animationDuration={500} />
        <Line type="monotone" dataKey="comments" name="Comments" stroke="#c2850c" strokeWidth={1.75} dot={false} animationDuration={500} />
        <Line type="monotone" dataKey="shares" name="Shares" stroke="#8a877f" strokeWidth={1.75} dot={false} animationDuration={500} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function RunsChart({ data, height = 200 }: { data: { label: string; newItems: number; duplicates: number; failed: boolean }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }} barCategoryGap="18%" maxBarSize={36}>
        <CartesianGrid vertical={false} stroke="var(--c-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={28} />
        <YAxis {...axisProps} allowDecimals={false} />
        <Tooltip content={<ChartTooltip total />} cursor={{ fill: 'var(--c-grid)', opacity: 0.5 }} />
        <Bar dataKey="newItems" name="New items" stackId="r" fill={COLORS.accent} animationDuration={500}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.failed ? COLORS.negative : COLORS.accent} />
          ))}
        </Bar>
        <Bar dataKey="duplicates" name="Duplicates skipped" stackId="r" fill={COLORS.neutral} radius={[3, 3, 0, 0]} animationDuration={500} />
      </BarChart>
    </ResponsiveContainer>
  )
}
