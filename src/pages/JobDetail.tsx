import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, Hand, Loader2, Timer } from 'lucide-react'
import { useData } from '../context/data'
import { useJobs } from '../context/jobs'
import { useFilters } from '../context/filters'
import { describeFilters, filterItems, itemsForJob, runsInRange } from '../lib/dataService'
import { compact, cx, dateTime, duration, num, timeAgo, timeUntil } from '../lib/format'
import { scheduleLabel } from '../lib/simulator'
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, PlatformChip, Skeleton } from '../components/ui'
import { COLORS, Legend, RunsChart } from '../components/charts'
import { JobActions, StatusBadge } from '../components/jobParts'
import { ItemRow } from '../components/ItemCard'
import { useTicker } from './Jobs'

export function JobDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { ds } = useData()
  const { jobs, runs, ready } = useJobs()
  const { filters } = useFilters()
  const [shown, setShown] = useState(15)
  const [itemsShown, setItemsShown] = useState(8)
  useTicker()

  const job = jobs.find((j) => j.id === id)
  const allJobRuns = useMemo(() => runs.filter((r) => r.jobId === id), [runs, id])
  // the top-bar date range scopes runs; platform/region/range scope the matching conversations
  const jobRuns = useMemo(() => runsInRange(allJobRuns, filters.range), [allJobRuns, filters.range])
  const matches = useMemo(
    () =>
      ds && job
        ? filterItems(itemsForJob(ds, job), { rangeDays: filters.range, platform: filters.platform, region: filters.region }, ds.now).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [ds, job, filters],
  )

  if (!ready) return <Skeleton className="h-96" />
  if (!job)
    return (
      <Card>
        <EmptyState title="Job not found" body="It may have been deleted, or the demo was reset." action={<Button onClick={() => navigate('/jobs')}>Back to jobs</Button>} />
      </Card>
    )

  const running = jobRuns.some((r) => r.status === 'running')
  const done = jobRuns.filter((r) => r.status !== 'running')
  const ok = done.filter((r) => r.status === 'success')
  const successRate = done.length ? Math.round((ok.length / done.length) * 100) : null
  const avgNew = ok.length ? Math.round(ok.reduce((s, r) => s + r.newItems, 0) / ok.length) : 0
  const collectedInRange = ok.reduce((s, r) => s + r.newItems, 0)
  // up to 48 runs are shown one bar each; more than that are summed per day
  const perDay = done.length > 48
  const chartData = perDay
    ? Object.values(
        done.reduce<Record<string, { label: string; newItems: number; duplicates: number; failed: boolean; t: number }>>((acc, r) => {
          const d = new Date(r.startedAt)
          const key = d.toDateString()
          acc[key] ??= { label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), newItems: 0, duplicates: 0, failed: false, t: d.getTime() }
          acc[key].newItems += r.newItems
          acc[key].duplicates += r.duplicates
          return acc
        }, {}),
      ).sort((a, b) => a.t - b.t)
    : done
        .slice()
        .reverse()
        .map((r) => ({ label: new Date(r.startedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric' }), newItems: r.newItems, duplicates: r.duplicates, failed: r.status === 'failed' }))

  const settings: [string, React.ReactNode][] = [
    ['Include', job.includeKeywords.join(', ') || '—'],
    ['Exclude', job.excludeKeywords.join(', ') || '—'],
    ['Hashtags', job.hashtags.join(' ') || '—'],
    ['Platforms', <span className="flex gap-1">{job.platforms.map((p) => <PlatformChip key={p} platform={p} />)}</span>],
    ...(job.platforms.includes('reddit') ? [['Reddit', job.allReddit ? 'All Reddit' : job.subreddits.join(', ')] as [string, string]] : []),
    ...(job.platforms.includes('tiktok') ? [['TikTok', job.tiktokMode === 'hashtags' ? job.tiktokHashtags.join(' ') : 'Keyword search'] as [string, string]] : []),
    ['Region', { both: 'US + Canada', US: 'United States', CA: 'Canada' }[job.region]],
    ['Schedule', scheduleLabel(job)],
    ['Window', `${new Date(job.startDate).toLocaleDateString()} → ${job.endDate ? new Date(job.endDate).toLocaleDateString() : 'until stopped'}`],
    ['Backfill', job.backfill],
    ['Comments', job.includeComments ? `Up to ${job.maxCommentsPerPost} / post` : 'Off'],
    ['Min. engagement', String(job.minEngagement)],
  ]

  return (
    <div className="space-y-5">
      <Link to="/jobs" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
        <ArrowLeft className="h-4 w-4" /> All jobs
      </Link>
      <PageHeader title={job.name} subtitle={`Created ${dateTime(job.createdAt)}`} actions={<JobActions job={job} running={running} size="md" onDeleted={() => navigate('/jobs')} />} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          ['Status', <StatusBadge status={job.status} running={running} />],
          [`Collected · ${filters.range}d`, <span className="num text-xl font-medium" title={`${compact(job.itemsCollected)} collected in total`}>{compact(collectedInRange)}</span>],
          ['Success rate', <span className="num text-xl font-medium">{successRate === null ? '—' : `${successRate}%`}</span>],
          ['Avg new / run', <span className="num text-xl font-medium">{num(avgNew)}</span>],
          ['Next run', <span className="num text-xl font-medium">{job.status === 'active' && job.schedule !== 'manual' ? timeUntil(job.nextRunAt) : job.schedule === 'manual' ? 'Manual' : '—'}</span>],
        ].map(([l, v], i) => (
          <Card key={i} className="p-4">
            <p className="text-xs text-slate-500">{l}</p>
            <div className="mt-1.5 text-slate-900 dark:text-white">{v}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Items collected per run" subtitle={chartData.length ? (perDay ? `Daily totals · last ${filters.range} days` : `${chartData.length} runs · last ${filters.range} days`) : `No runs in the last ${filters.range} days`} action={<Legend items={[{ label: 'New items', color: COLORS.accent }, { label: 'Duplicates skipped', color: COLORS.neutral }, { label: 'Failed run', color: COLORS.negative }]} />} />
          <div className="px-3 pb-4">{chartData.length ? <RunsChart data={chartData} height={300} /> : <EmptyState title="No runs yet" body="Press “Run now” or wait for the schedule." />}</div>
        </Card>
        <Card>
          <CardHeader title="Settings" action={<Link to={`/jobs/${job.id}/edit`} className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">Edit</Link>} />
          <dl className="space-y-2 px-5 pb-5 text-sm">
            {settings.map(([k, v]) => (
              <div key={k} className="flex gap-3">
                <dt className="w-28 shrink-0 text-slate-500">{k}</dt>
                <dd className="min-w-0 font-medium break-words text-slate-800 dark:text-slate-200">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Run timeline" subtitle={`${num(jobRuns.length)} runs in the last ${filters.range} days · newest first`} />
          <div className="px-5 pb-5">
            {jobRuns.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No runs yet.</p>
            ) : (
              <ol className="relative space-y-3 border-l-2 border-slate-100 pl-5 dark:border-slate-800">
                {jobRuns.slice(0, shown).map((r) => (
                  <li key={r.id} className="relative">
                    <span
                      className={cx(
                        'absolute top-1 -left-[29px] flex h-4.5 w-4.5 items-center justify-center rounded-full ring-4 ring-white dark:ring-slate-900',
                        r.status === 'success' && 'bg-emerald-500 text-white',
                        r.status === 'failed' && 'bg-red-500 text-white',
                        r.status === 'running' && 'bg-indigo-500 text-white',
                      )}
                    >
                      {r.status === 'running' ? <Loader2 className="h-3 w-3 animate-spin" /> : r.status === 'failed' ? <AlertTriangle className="h-2.5 w-2.5" /> : <CheckCircle2 className="h-3 w-3" />}
                    </span>
                    <div className={cx('rounded-md border p-3', r.status === 'failed' ? 'border-red-200 bg-red-50/50 dark:border-red-500/30 dark:bg-red-500/5' : 'border-slate-100 dark:border-slate-800')}>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">{dateTime(r.startedAt)}</span>
                        <span className="text-slate-400">{timeAgo(r.startedAt)}</span>
                        {r.manual && <Badge tone="indigo"><Hand className="h-3 w-3" /> Manual</Badge>}
                        <span className="ml-auto">
                          {r.status === 'running' ? <Badge tone="indigo">Running…</Badge> : r.status === 'failed' ? <Badge tone="red">Failed</Badge> : <Badge tone="green">Success</Badge>}
                        </span>
                      </div>
                      {r.status !== 'running' && (
                        <div className="mt-2 grid grid-cols-4 gap-2 text-xs">
                          <div><p className="text-slate-400">Found</p><p className="font-medium tabular-nums text-slate-800 dark:text-slate-200">{num(r.itemsFound)}</p></div>
                          <div><p className="text-slate-400">New</p><p className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">+{num(r.newItems)}</p></div>
                          <div><p className="text-slate-400">Duplicates</p><p className="font-medium tabular-nums text-slate-800 dark:text-slate-200">{num(r.duplicates)}</p></div>
                          <div><p className="flex items-center gap-1 text-slate-400"><Timer className="h-3 w-3" />Duration</p><p className="font-medium tabular-nums text-slate-800 dark:text-slate-200">{duration(r.durationMs)}</p></div>
                        </div>
                      )}
                      {r.error && <p className="mt-2 flex items-start gap-1.5 text-xs text-red-700 dark:text-red-300"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{r.error}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {shown < jobRuns.length && (
              <Button size="sm" variant="ghost" className="mt-3 w-full" onClick={() => setShown(shown + 20)}>
                <Clock className="h-3.5 w-3.5" /> Show older runs ({num(jobRuns.length - shown)})
              </Button>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Matching conversations" subtitle={`${num(matches.length)} items match this job's rules · ${describeFilters(filters)}`} />
          <div className="px-2 pb-3">
            {matches.length === 0 ? (
              <EmptyState title="No matches yet" body="Nothing in the sample data matches these keywords. Real collection would keep looking." />
            ) : (
              <>
                {matches.slice(0, itemsShown).map((i) => <ItemRow key={i.id} item={i} />)}
                {itemsShown < matches.length && (
                  <Button size="sm" variant="ghost" className="mt-1 w-full" onClick={() => setItemsShown(itemsShown + 10)}>
                    Show more ({num(matches.length - itemsShown)})
                  </Button>
                )}
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
