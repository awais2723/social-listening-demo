import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Search as SearchIcon, TrendingUp } from 'lucide-react'
import { useData } from '../context/data'
import { useFilters } from '../context/filters'
import { computeTrends, describeFilters, growthSortValue, type TrendRow } from '../lib/dataService'
import { compact, cx, shortDate } from '../lib/format'
import { Card, EmptyState, inputCls, PageHeader, PlatformChip, Segmented, SentimentScore, Skeleton, Toggle } from '../components/ui'
import { COLORS, Sparkline } from '../components/charts'
import { EmergingBadge, GrowthBadge, TrendDetail } from '../components/widgets'

type SortCol = 'term' | 'm24' | 'm7' | 'inRange' | 'growth' | 'sentiment' | 'firstSeen'

function SentimentBar({ row }: { row: TrendRow }) {
  const s = row.sentiment
  const t = Math.max(1, s.total)
  return (
    <div className="flex items-center gap-2" title={`${s.positive} positive · ${s.neutral} neutral · ${s.negative} negative`}>
      <div className="flex h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div style={{ width: `${(s.positive / t) * 100}%`, background: COLORS.positive }} />
        <div style={{ width: `${(s.neutral / t) * 100}%`, background: COLORS.neutral }} />
        <div style={{ width: `${(s.negative / t) * 100}%`, background: COLORS.negative }} />
      </div>
      <SentimentScore score={s.score} />
    </div>
  )
}

export function Trends() {
  const { ds } = useData()
  const { filters } = useFilters()
  const [params, setParams] = useSearchParams()
  const [type, setType] = useState<'all' | 'keyword' | 'hashtag'>('all')
  const [emergingOnly, setEmergingOnly] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ col: SortCol; dir: 1 | -1 }>({ col: 'growth', dir: -1 })

  const rows = useMemo(() => (ds ? computeTrends(ds, filters) : []), [ds, filters])
  const visible = useMemo(() => {
    const val = (r: TrendRow): number | string => {
      switch (sort.col) {
        case 'term': return r.term.replace('#', '')
        case 'm24': return r.m24
        case 'm7': return r.m7
        case 'inRange': return r.inRange
        case 'growth': return growthSortValue(r)
        case 'sentiment': return r.sentiment.score
        case 'firstSeen': return r.firstSeen ?? ''
      }
    }
    return rows
      .filter((r) => (type === 'all' || r.type === type) && (!emergingOnly || r.emerging) && r.term.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => {
        const va = val(a), vb = val(b)
        return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir
      })
  }, [rows, type, emergingOnly, q, sort])

  const selectedTerm = params.get('term')
  const selected = rows.find((r) => r.term === selectedTerm) ?? null
  const select = (r: TrendRow | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      if (r) n.set('term', r.term)
      else n.delete('term')
      return n
    })

  const Th = ({ col, children, className }: { col: SortCol; children: React.ReactNode; className?: string }) => (
    <th className={cx('px-3 py-2.5 text-left text-xs font-medium text-slate-500', className)}>
      <button onClick={() => setSort((s) => ({ col, dir: s.col === col ? (s.dir === 1 ? -1 : 1) : -1 }))} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
        {children}
        {sort.col === col && (sort.dir === -1 ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
      </button>
    </th>
  )

  const emergingCount = rows.filter((r) => r.emerging).length

  return (
    <div className="space-y-5">
      <PageHeader title="Trends" subtitle={`Tracked keywords and hashtags · ${describeFilters(filters)} · growth compares the last 7 days with the 7 days before`} />

      {ds && emergingCount > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {rows
            .filter((r) => r.emerging && r.type === 'keyword')
            .sort((a, b) => b.m7 - a.m7)
            .slice(0, 4)
            .map((r) => (
              <Card key={r.term} hover className="cursor-pointer overflow-hidden">
                <button onClick={() => select(r)} className="block w-full p-4 text-left">
                  <div className="flex items-center justify-between">
                    <EmergingBadge />
                    <GrowthBadge growth={r.growth} />
                  </div>
                  <p className="mt-2 truncate text-base font-semibold text-slate-900 dark:text-white">{r.term}</p>
                  <p className="text-xs text-slate-500"><span className="num">{compact(r.m24)}</span> in 24h · <span className="num">{compact(r.m7)}</span> this week</p>
                  <Sparkline data={r.spark} color="var(--c-emerging)" width={240} height={36} className="mt-2 w-full" />
                </button>
              </Card>
            ))}
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="relative w-full max-w-60">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter terms…" className={cx(inputCls, 'pl-9')} />
          </div>
          <Segmented value={type} onChange={setType} options={[{ value: 'all', label: 'All' }, { value: 'keyword', label: 'Keywords' }, { value: 'hashtag', label: 'Hashtags' }]} />
          <Toggle checked={emergingOnly} onChange={setEmergingOnly} label={<span className="text-slate-600 dark:text-slate-300">Emerging only <span className="num text-slate-400">{emergingCount}</span></span>} />
          <span className="ml-auto text-xs text-slate-400">{visible.length} terms</span>
        </div>
        <div className="scrollbar-thin overflow-x-auto">
          {!ds ? (
            <div className="space-y-2 p-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-9" />)}</div>
          ) : visible.length === 0 ? (
            <EmptyState icon={<TrendingUp className="h-6 w-6" />} title="No trends match" body="Try a different term filter or turn off “Emerging only”." />
          ) : (
            <table className="w-full min-w-[900px] text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <Th col="term">Term</Th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-slate-500">Type</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-slate-500">Platform</th>
                  <Th col="m24" className="text-right">24h</Th>
                  <Th col="m7" className="text-right">7d</Th>
                  {filters.range !== 7 && <Th col="inRange" className="text-right">{filters.range}d</Th>}
                  <Th col="growth">Growth</Th>
                  <Th col="sentiment">Sentiment</Th>
                  <Th col="firstSeen">First seen</Th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-slate-500">Trend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visible.map((r) => (
                  <tr key={r.term} onClick={() => select(r)} className={cx('cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40', selected?.term === r.term && 'bg-slate-100 dark:bg-slate-800/60')}>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900 dark:text-white">{r.term}</span>
                        {r.emerging && <EmergingBadge />}
                      </div>
                      <span className="text-xs text-slate-400">{r.topic}</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs capitalize text-slate-500">{r.type}</td>
                    <td className="px-3 py-2.5">
                      {r.platform === 'both' ? (
                        <span className="flex gap-1"><PlatformChip platform="reddit" label="" /><PlatformChip platform="tiktok" label="" /></span>
                      ) : (
                        <PlatformChip platform={r.platform} />
                      )}
                    </td>
                    <td className="num px-3 py-2.5 text-right text-slate-700 dark:text-slate-200">{compact(r.m24)}</td>
                    <td className="num px-3 py-2.5 text-right text-slate-700 dark:text-slate-200">{compact(r.m7)}</td>
                    {filters.range !== 7 && <td className="num px-3 py-2.5 text-right text-slate-700 dark:text-slate-200">{compact(r.inRange)}</td>}
                    <td className="px-3 py-2.5"><GrowthBadge growth={r.growth} /></td>
                    <td className="px-3 py-2.5"><SentimentBar row={r} /></td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">{r.firstSeen ? shortDate(r.firstSeen) : '—'}</td>
                    <td className="px-3 py-2.5"><Sparkline data={r.spark} color={r.emerging ? 'var(--c-emerging)' : COLORS.accent} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {ds && <TrendDetail ds={ds} row={selected} filters={filters} rows={rows} onSelect={select} onClose={() => select(null)} />}
    </div>
  )
}
