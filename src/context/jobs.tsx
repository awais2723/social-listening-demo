import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Job, JobRun } from '../types'
import { useData } from './data'
import { useToast } from './toast'
import { has, load, resetDemoStorage, save } from '../lib/storage'
import { applyRun, finishRun, intervalMs, newId, RUN_DURATION_MS, startRun } from '../lib/simulator'

export type JobDraft = Omit<Job, 'id' | 'status' | 'createdAt' | 'lastRunAt' | 'nextRunAt' | 'itemsCollected'>

interface Ctx {
  ready: boolean
  jobs: Job[]
  runs: JobRun[]
  createJob: (d: JobDraft) => string
  updateJob: (id: string, d: Partial<Job>) => void
  deleteJob: (id: string) => void
  duplicateJob: (id: string) => string | null
  pauseJob: (id: string) => void
  resumeJob: (id: string) => void
  runNow: (id: string) => void
  resetDemo: () => void
}

const JobsCtx = createContext<Ctx>(null!)
const MAX_RUNS = 2500

export function JobsProvider({ children }: { children: ReactNode }) {
  const { ds } = useData()
  const toast = useToast()
  const [jobs, setJobs] = useState<Job[]>([])
  const [runs, setRuns] = useState<JobRun[]>([])
  const [ready, setReady] = useState(false)
  const jobsRef = useRef<Job[]>([])
  const runsRef = useRef<JobRun[]>([])
  const running = useRef(new Set<string>())
  jobsRef.current = jobs
  runsRef.current = runs

  // initialise from localStorage, falling back to the bundled seed data
  useEffect(() => {
    if (!ds || ready) return
    const storedJobs = has('jobs') ? load<Job[]>('jobs', []) : ds.seedJobs
    const storedRuns = has('runs') ? load<JobRun[]>('runs', []) : ds.seedRuns
    // a run that was in progress when the tab closed never finished
    const fixed = storedRuns.map((r) =>
      r.status === 'running' ? { ...r, status: 'failed' as const, error: 'Interrupted: the app was closed during this run', durationMs: 1000 } : r,
    )
    setJobs(storedJobs)
    setRuns(fixed)
    setReady(true)
  }, [ds, ready])

  useEffect(() => {
    if (ready) save('jobs', jobs)
  }, [jobs, ready])
  useEffect(() => {
    if (ready) save('runs', runs.slice(0, MAX_RUNS))
  }, [runs, ready])

  const patchJob = (id: string, f: (j: Job) => Job) => setJobs((js) => js.map((j) => (j.id === id ? f(j) : j)))

  const execute = useCallback(
    (jobId: string, manual: boolean) => {
      const job = jobsRef.current.find((j) => j.id === jobId)
      if (!job || running.current.has(jobId)) return
      running.current.add(jobId)
      const firstRun = !runsRef.current.some((r) => r.jobId === jobId)
      const run = startRun(job, manual)
      setRuns((rs) => [run, ...rs])
      setTimeout(() => {
        running.current.delete(jobId)
        const latest = jobsRef.current.find((j) => j.id === jobId)
        if (!latest) return // deleted mid-run
        const done = finishRun(run, latest, firstRun)
        setRuns((rs) => rs.map((r) => (r.id === run.id ? done : r)))
        patchJob(jobId, (j) => applyRun(j, done))
        if (done.status === 'failed') toast('error', `Run failed — ${latest.name}`, done.error)
        else if (manual) toast('success', `Run complete — ${latest.name}`, `${done.newItems} new items, ${done.duplicates} duplicates skipped`)
      }, RUN_DURATION_MS)
    },
    [toast],
  )

  // The scheduler: checks every second whether an active job is due, using each job's real interval.
  // Jobs only run while the app is open; a job that became due while the tab was closed runs once on return.
  useEffect(() => {
    if (!ready) return
    const t = setInterval(() => {
      const now = Date.now()
      for (const job of jobsRef.current) {
        if (job.status === 'active' && job.endDate && new Date(job.endDate).getTime() < now) {
          patchJob(job.id, (j) => ({ ...j, status: 'completed', nextRunAt: null }))
          continue
        }
        const interval = intervalMs(job)
        if (job.status !== 'active' || !interval || running.current.has(job.id)) continue
        const start = new Date(job.startDate).getTime()
        if (now < start) {
          if (job.nextRunAt !== job.startDate) patchJob(job.id, (j) => ({ ...j, nextRunAt: j.startDate }))
          continue
        }
        if (!job.nextRunAt) {
          patchJob(job.id, (j) => ({ ...j, nextRunAt: new Date(now + interval).toISOString() }))
          continue
        }
        if (now >= new Date(job.nextRunAt).getTime()) execute(job.id, false)
      }
    }, 1000)
    return () => clearInterval(t)
  }, [ready, execute])

  const value: Ctx = {
    ready,
    jobs,
    runs,
    createJob: (d) => {
      const job: Job = {
        ...d,
        id: newId('job'),
        status: 'active',
        createdAt: new Date().toISOString(),
        lastRunAt: null,
        nextRunAt: null,
        itemsCollected: 0,
      }
      setJobs((js) => [job, ...js])
      jobsRef.current = [job, ...jobsRef.current]
      setTimeout(() => execute(job.id, false), 300) // initial backfill run
      return job.id
    },
    updateJob: (id, d) =>
      patchJob(id, (j) => {
        const next = { ...j, ...d }
        // a new schedule takes effect from the last run (or now, if it never ran)
        if (next.status === 'active' && (j.schedule !== next.schedule || j.customIntervalSec !== next.customIntervalSec)) {
          const step = intervalMs(next)
          const base = next.lastRunAt ? new Date(next.lastRunAt).getTime() : Date.now()
          next.nextRunAt = step ? new Date(base + step).toISOString() : null
        }
        return next
      }),
    deleteJob: (id) => {
      setJobs((js) => js.filter((j) => j.id !== id))
      setRuns((rs) => rs.filter((r) => r.jobId !== id))
    },
    duplicateJob: (id) => {
      const src = jobsRef.current.find((j) => j.id === id)
      if (!src) return null
      const copy: Job = {
        ...src,
        id: newId('job'),
        name: `${src.name} (copy)`,
        status: 'paused',
        createdAt: new Date().toISOString(),
        lastRunAt: null,
        nextRunAt: null,
        itemsCollected: 0,
      }
      setJobs((js) => [copy, ...js])
      return copy.id
    },
    pauseJob: (id) => {
      patchJob(id, (j) => ({ ...j, status: 'paused', nextRunAt: null }))
    },
    resumeJob: (id) =>
      patchJob(id, (j) => {
        const step = intervalMs(j)
        return {
          ...j,
          status: 'active',
          endDate: j.endDate && new Date(j.endDate).getTime() < Date.now() ? null : j.endDate,
          nextRunAt: step ? new Date(Date.now() + step).toISOString() : null,
        }
      }),
    runNow: (id) => execute(id, true),
    resetDemo: () => {
      resetDemoStorage()
      window.location.reload()
    },
  }

  return <JobsCtx value={value}>{children}</JobsCtx>
}

export const useJobs = () => useContext(JobsCtx)
