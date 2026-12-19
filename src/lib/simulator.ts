// Simulated job activity: active jobs run on their real schedule while the app is open,
// and each run produces random (but plausible) counts.
import type { Job, JobRun, Schedule } from '../types'
import { DAY, HOUR } from './format'

export const SCHEDULE_MS: Record<Exclude<Schedule, 'custom'>, number> = { manual: 0, hourly: HOUR, every6h: 6 * HOUR, daily: DAY }

/** custom intervals are limited to this range */
export const MIN_CUSTOM_SEC = 10
export const MAX_CUSTOM_SEC = 7 * 24 * 3600

export const SCHEDULE_LABEL: Record<Schedule, string> = {
  manual: 'Manual',
  hourly: 'Hourly',
  every6h: 'Every 6 hours',
  daily: 'Daily',
  custom: 'Custom',
}

/** Real interval between runs for a job, in ms (0 = manual). */
export function intervalMs(job: Pick<Job, 'schedule' | 'customIntervalSec'>): number {
  if (job.schedule === 'custom') return Math.max(MIN_CUSTOM_SEC, job.customIntervalSec ?? 3600) * 1000
  return SCHEDULE_MS[job.schedule]
}

/** "45 seconds", "1 hour 30 minutes", "2 days" */
export function formatInterval(sec: number): string {
  const parts: string[] = []
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const add = (n: number, unit: string) => n && parts.push(`${n} ${unit}${n === 1 ? '' : 's'}`)
  add(d, 'day')
  add(h, 'hour')
  add(m, 'minute')
  add(s, 'second')
  return parts.slice(0, 2).join(' ') || '0 seconds'
}

/** Human label for a job's schedule, e.g. "Every 6 hours" or "Every 45 seconds". */
export function scheduleLabel(job: Pick<Job, 'schedule' | 'customIntervalSec'>): string {
  if (job.schedule !== 'custom') return SCHEDULE_LABEL[job.schedule]
  return `Every ${formatInterval(job.customIntervalSec ?? 3600)}`
}

export const RUN_DURATION_MS = 2600

const ERRORS = [
  'Source rate limit reached, will retry next run',
  'Request timed out after 30s while fetching page 3',
  'Upstream returned 503 Service Unavailable, will retry next run',
  'Partial results: comment pagination token expired',
]

const rnd = (a: number, b: number) => Math.floor(a + Math.random() * (b - a + 1))
export const newId = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function startRun(job: Job, manual: boolean): JobRun {
  return {
    id: newId('run'),
    jobId: job.id,
    startedAt: new Date().toISOString(),
    status: 'running',
    itemsFound: 0,
    newItems: 0,
    duplicates: 0,
    durationMs: 0,
    manual,
  }
}

/** Complete a running run with random counts. ~1 in 15 runs fails. */
export function finishRun(run: JobRun, job: Job, firstRun: boolean): JobRun {
  const failed = Math.random() < 1 / 15
  // longer gaps between runs collect more items; manual runs behave like a ~6h catch-up
  const hours = job.schedule === 'manual' ? 6 : intervalMs(job) / HOUR
  const scale = Math.min(14, Math.max(0.12, hours ** 0.8)) * job.platforms.length * (firstRun ? 4 : 1)
  const found = failed ? rnd(0, 5) : Math.max(1, Math.round(rnd(6, 22) * scale))
  const dup = failed ? 0 : Math.round(found * (0.05 + Math.random() * 0.25))
  return {
    ...run,
    status: failed ? 'failed' : 'success',
    itemsFound: found,
    newItems: found - dup,
    duplicates: dup,
    durationMs: rnd(failed ? 3_000 : 9_000, failed ? 25_000 : 95_000),
    ...(failed ? { error: ERRORS[rnd(0, ERRORS.length - 1)] } : {}),
  }
}

/** Record a finished run on its job and schedule the next one. Manual runs don't shift the schedule. */
export function applyRun(job: Job, run: JobRun): Job {
  const now = Date.now()
  const step = intervalMs(job)
  const keepSchedule = run.manual && job.nextRunAt && new Date(job.nextRunAt).getTime() > now
  return {
    ...job,
    lastRunAt: run.startedAt,
    nextRunAt: job.status === 'active' && step ? (keepSchedule ? job.nextRunAt : new Date(now + step).toISOString()) : job.nextRunAt,
    itemsCollected: job.itemsCollected + run.newItems,
  }
}
