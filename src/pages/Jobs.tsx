import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Briefcase, CalendarClock, Clock, Database, Plus } from 'lucide-react'
import { useJobs } from '../context/jobs'
import { useFilters } from '../context/filters'
import { describeFilters, jobMatchesFilters, runsInRange } from '../lib/dataService'
import { compact, timeAgo, timeUntil } from '../lib/format'
import { scheduleLabel } from '../lib/simulator'
import type { JobStatus } from '../types'
import { Button, Card, EmptyState, PageHeader, PlatformIcon, Segmented, Skeleton } from '../components/ui'
import { Sparkline } from '../components/charts'
import { JobActions, StatusBadge } from '../components/jobParts'

/** re-render every second so "next run in 12s" counts down */
export function useTicker(ms = 1000) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

export function Jobs() {
  const { jobs: allJobs, runs, ready } = useJobs()
  const { filters, setFilters } = useFilters()
  const navigate = useNavigate()
  // top-bar platform/region decide which jobs show; the date range scopes collected counts and sparklines
  const jobs = allJobs.filter((j) => jobMatchesFilters(j, filters))
  const hiddenByFilters = allJobs.length - jobs.length
  const [tab, setTab] = useState<'all' | JobStatus>('all')
  useTicker()

  const runningIds = useMemo(() => new Set(runs.filter((r) => r.status === 'running').map((r) => r.jobId)), [runs])
  const { recent, collected } = useMemo(() => {
    const recent = new Map<string, number[]>()
    const collected = new Map<string, number>()
    for (const r of runsInRange(runs, filters.range)) {
      if (r.status === 'running') continue
      const arr = recent.get(r.jobId) ?? []
      if (arr.length < 24) arr.push(r.newItems)
      recent.set(r.jobId, arr)
      collected.set(r.jobId, (collected.get(r.jobId) ?? 0) + r.newItems)
    }
    return { recent, collected }
  }, [runs, filters.range])

  const counts = { all: jobs.length, active: 0, paused: 0, completed: 0, failed: 0 } as Record<'all' | JobStatus, number>
  jobs.forEach((j) => counts[j.status]++)
  const list = jobs.filter((j) => tab === 'all' || j.status === tab)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Jobs"
        subtitle={<>Collection jobs decide what to track, where, and how often. Showing {describeFilters(filters)}.{hiddenByFilters > 0 && <> {hiddenByFilters} {hiddenByFilters === 1 ? 'job is' : 'jobs are'} hidden by the filters. <button onClick={() => setFilters({ platform: 'all', region: 'all' })} className="underline underline-offset-2 hover:text-slate-900 dark:hover:text-white">Show all</button></>}</>}
        actions={
          <Link to="/jobs/new">
            <Button variant="primary">
              <Plus className="h-4 w-4" /> New job
            </Button>
          </Link>
        }
      />

      <Segmented
        value={tab}
        onChange={setTab}
        options={(['all', 'active', 'paused', 'completed', 'failed'] as const).map((s) => ({
          value: s,
          label: (
            <>
              {s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)} <span className="tabular-nums opacity-60">{counts[s]}</span>
            </>
          ),
        }))}
      />

      {!ready ? (
        <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Card key={i} className="p-5"><Skeleton className="h-36" /></Card>)}</div>
      ) : list.length === 0 ? (
        <Card>
          {hiddenByFilters > 0 && tab === 'all' ? (
            <EmptyState icon={<Briefcase className="h-6 w-6" />} title="No jobs match the filters" body={`None of your jobs collect from ${describeFilters(filters).split(' · ').slice(1).join(' in ')}.`} action={<Button onClick={() => setFilters({ platform: 'all', region: 'all' })}>Show all jobs</Button>} />
          ) : (
            <EmptyState icon={<Briefcase className="h-6 w-6" />} title={tab === 'all' ? 'No jobs yet' : `No ${tab} jobs`} body="Create a job to start collecting conversations about a topic." action={<Link to="/jobs/new"><Button variant="primary"><Plus className="h-4 w-4" /> New job</Button></Link>} />
          )}
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((j) => {
            const running = runningIds.has(j.id)
            const spark = (recent.get(j.id) ?? []).slice().reverse()
            return (
              <Card key={j.id} hover className="cursor-pointer">
                <div onClick={() => navigate(`/jobs/${j.id}`)} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-semibold text-slate-900 dark:text-white">{j.name}</h3>
                        <StatusBadge status={j.status} running={running} />
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {[...j.includeKeywords, ...j.hashtags].slice(0, 5).map((k) => (
                          <span key={k} className="rounded border border-slate-200 px-1.5 py-px text-[11px] text-slate-600 dark:border-slate-700 dark:text-slate-300">{k}</span>
                        ))}
                        {j.includeKeywords.length + j.hashtags.length > 5 && <span className="text-[11px] text-slate-400">+{j.includeKeywords.length + j.hashtags.length - 5}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {j.platforms.map((p) => <PlatformIcon key={p} platform={p} className="h-5 w-5" />)}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div>
                      <p className="flex items-center gap-1 text-slate-400"><CalendarClock className="h-3 w-3" /> Schedule</p>
                      <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{scheduleLabel(j)}</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-slate-400"><Clock className="h-3 w-3" /> Last run</p>
                      <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{running ? 'running now…' : j.lastRunAt ? timeAgo(j.lastRunAt) : 'never'}</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-slate-400"><Clock className="h-3 w-3" /> Next run</p>
                      <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{j.status === 'active' && j.schedule !== 'manual' ? timeUntil(j.nextRunAt) : '—'}</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-slate-400"><Database className="h-3 w-3" /> Collected · {filters.range}d</p>
                      <p className="num mt-0.5 text-slate-700 dark:text-slate-200" title={`${compact(j.itemsCollected)} collected in total`}>{compact(collected.get(j.id) ?? 0)}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <JobActions job={j} running={running} />
                    {spark.length > 1 && <Sparkline data={spark} width={90} height={26} />}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
