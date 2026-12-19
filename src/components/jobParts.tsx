import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, Loader2, Pause, Pencil, Play, RotateCw, Trash2 } from 'lucide-react'
import type { Job, JobStatus } from '../types'
import { useJobs } from '../context/jobs'
import { useToast } from '../context/toast'
import { Badge, Button, Modal } from './ui'

export function StatusBadge({ status, running }: { status: JobStatus; running?: boolean }) {
  if (running)
    return (
      <Badge tone="indigo">
        <Loader2 className="h-3 w-3 animate-spin" /> Running
      </Badge>
    )
  const m = {
    active: { tone: 'green' as const, label: 'Active', dot: 'bg-emerald-600' },
    paused: { tone: 'amber' as const, label: 'Paused', dot: 'bg-amber-500' },
    completed: { tone: 'blue' as const, label: 'Completed', dot: 'bg-sky-500' },
    failed: { tone: 'red' as const, label: 'Failed', dot: 'bg-red-500' },
  }[status]
  return (
    <Badge tone={m.tone}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </Badge>
  )
}

export function JobActions({ job, running, size = 'sm', onDeleted }: { job: Job; running: boolean; size?: 'sm' | 'md'; onDeleted?: () => void }) {
  const { pauseJob, resumeJob, runNow, duplicateJob, deleteJob } = useJobs()
  const toast = useToast()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)
  const stop = (f: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation()
    f()
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <Button size={size} variant="secondary" disabled={running} onClick={stop(() => runNow(job.id))} title="Run now">
        {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} Run now
      </Button>
      {job.status === 'active' ? (
        <Button size={size} variant="ghost" onClick={stop(() => { pauseJob(job.id); toast('info', `Paused “${job.name}”`) })} title="Pause">
          <Pause className="h-3.5 w-3.5" /> Pause
        </Button>
      ) : (
        <Button size={size} variant="ghost" onClick={stop(() => { resumeJob(job.id); toast('success', `${job.status === 'failed' ? 'Retrying' : 'Resumed'} “${job.name}”`) })} title={job.status === 'failed' ? 'Retry' : 'Resume'}>
          {job.status === 'failed' ? <RotateCw className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} {job.status === 'failed' ? 'Retry' : 'Resume'}
        </Button>
      )}
      <Button size={size} variant="ghost" onClick={stop(() => navigate(`/jobs/${job.id}/edit`))} title="Edit" aria-label="Edit">
        <Pencil className="h-3.5 w-3.5" />
      </Button>
      <Button
        size={size}
        variant="ghost"
        onClick={stop(() => {
          const id = duplicateJob(job.id)
          toast('success', 'Job duplicated', 'The copy is paused until you resume it.')
          if (id) navigate(`/jobs/${id}`)
        })}
        title="Duplicate"
        aria-label="Duplicate"
      >
        <Copy className="h-3.5 w-3.5" />
      </Button>
      <Button size={size} variant="ghost" className="text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10" onClick={stop(() => setConfirm(true))} title="Delete" aria-label="Delete">
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete job?">
        <div className="p-5">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            “{job.name}” and its run history will be removed. Collected items stay in the dataset.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirm(false)
                deleteJob(job.id)
                toast('info', `Deleted “${job.name}”`)
                onDeleted?.()
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
