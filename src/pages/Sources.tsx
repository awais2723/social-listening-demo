import { useMemo } from 'react'
import { Plug, Activity, Code2 } from 'lucide-react'
import { useData } from '../context/data'
import { useJobs } from '../context/jobs'
import { useFilters } from '../context/filters'
import { describeFilters, jobMatchesFilters, sourceStats } from '../lib/dataService'
import { compact, cx, timeAgo } from '../lib/format'
import type { Platform } from '../types'
import { Badge, Card, PageHeader, PlatformIcon, Skeleton } from '../components/ui'


export function Sources() {
  const { ds } = useData()
  const { jobs, runs } = useJobs()
  const { filters, setFilters } = useFilters()

  const health = useMemo(() => {
    const out: Record<string, { lastRun: string | null; failed24: number; runs24: number; jobs: number }> = {}
    for (const p of ['reddit', 'tiktok'] as Platform[]) {
      const ids = new Set(jobs.filter((j) => j.platforms.includes(p) && jobMatchesFilters(j, { ...filters, platform: 'all' })).map((j) => j.id))
      const rs = runs.filter((r) => ids.has(r.jobId) && r.status !== 'running')
      const recent = rs.filter((r) => Date.now() - new Date(r.startedAt).getTime() < 86_400_000)
      out[p] = { lastRun: rs[0]?.startedAt ?? null, failed24: recent.filter((r) => r.status === 'failed').length, runs24: recent.length, jobs: ids.size }
    }
    return out
  }, [jobs, runs, filters])

  if (!ds)
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 5 }, (_, i) => <Card key={i} className="p-5"><Skeleton className="h-44" /></Card>)}
      </div>
    )

  return (
    <div className="space-y-5">
      <PageHeader title="Sources" subtitle={`Where conversations come from. Reddit and TikTok are live in this demo with sample data. Showing ${describeFilters(filters)}.`} />
      {filters.platform !== 'all' && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Only {filters.platform === 'reddit' ? 'Reddit' : 'TikTok'} is shown because of the platform filter.{' '}
          <button className="font-medium text-indigo-600 hover:underline dark:text-indigo-400" onClick={() => setFilters({ platform: 'all' })}>Show both</button>
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ds.sources.filter((s) => filters.platform === 'all' || s.id === filters.platform).map((s) => {
          const demo = s.status === 'demo'
          const stats = demo ? sourceStats(ds, s.id as Platform, filters) : null
          const h = demo ? health[s.id] : null
          const errRate = h && h.runs24 ? h.failed24 / h.runs24 : 0
          const healthLabel = !demo ? 'Not connected' : errRate > 0.2 ? 'Degraded' : 'Healthy'
          return (
            <Card key={s.id} hover={demo} className={cx('flex flex-col p-5', !demo && 'opacity-80')}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <PlatformIcon platform={s.id as Platform} className="h-9 w-9" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                    {demo ? <Badge tone="amber">Demo</Badge> : <Badge>Coming soon</Badge>}
                  </div>
                </div>
                <span className={cx('inline-flex items-center gap-1.5 text-xs font-medium', !demo ? 'text-slate-400' : errRate > 0.2 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400')}>
                  <span className={cx('h-2 w-2 rounded-full', !demo ? 'bg-slate-300 dark:bg-slate-600' : errRate > 0.2 ? 'bg-amber-500' : 'bg-emerald-600')} />
                  {healthLabel}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{s.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.collects.map((c) => (
                  <span key={c} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{c}</span>
                ))}
              </div>
              <div className="mt-auto grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800" style={{ marginTop: '1.25rem' }}>
                <div>
                  <p className="text-slate-400">Items · {filters.range}d</p>
                  <p className="num mt-0.5 text-base text-slate-900 dark:text-white">{stats ? compact(stats.items) : '—'}</p>
                </div>
                <div>
                  <p className="text-slate-400">Last 24h</p>
                  <p className="num mt-0.5 text-base text-slate-900 dark:text-white">{stats ? compact(stats.last24) : '—'}</p>
                </div>
                <div>
                  <p className="text-slate-400">Last run</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{h?.lastRun ? timeAgo(h.lastRun) : '—'}</p>
                </div>
              </div>
              {h && (
                <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                  <Activity className="h-3 w-3" /> {h.jobs} jobs · {h.runs24} runs in 24h · {h.failed24} failed
                </p>
              )}
            </Card>
          )
        })}

        <Card className="flex flex-col justify-center border-dashed bg-transparent p-5 dark:bg-transparent">
          <Plug className="h-5 w-5 text-slate-400" strokeWidth={1.75} />
          <p className="mt-3 font-semibold text-slate-900 dark:text-white">Real sources plug in here</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Every number in this demo comes from bundled sample data. When collection is built, each source becomes a connector that feeds the same data shape, and this page will show live status, quotas and errors.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <Code2 className="h-3.5 w-3.5" /> Integration point: <code className="num">src/lib/dataService.ts</code>
          </p>
        </Card>
      </div>
    </div>
  )
}
