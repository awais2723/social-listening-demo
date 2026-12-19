import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CalendarClock, Globe2, Rocket, Settings2, Target, X } from 'lucide-react'
import { useData } from '../context/data'
import { useJobs, type JobDraft } from '../context/jobs'
import { useToast } from '../context/toast'
import { communities, estimateItemsPerRun } from '../lib/dataService'
import { cx, num } from '../lib/format'
import { formatInterval, MAX_CUSTOM_SEC, MIN_CUSTOM_SEC, SCHEDULE_LABEL, scheduleLabel } from '../lib/simulator'
import type { Backfill, Job, Platform, RegionChoice, Schedule } from '../types'
import { Button, Card, EmptyState, Field, inputCls, PageHeader, PlatformIcon, Segmented, Toggle } from '../components/ui'

const STEPS = [
  { title: 'What to track', icon: Target },
  { title: 'Where to search', icon: Globe2 },
  { title: 'Timeline', icon: CalendarClock },
  { title: 'Options', icon: Settings2 },
  { title: 'Review & start', icon: Rocket },
]

const todayIso = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

export const EMPTY_DRAFT: JobDraft = {
  name: '',
  includeKeywords: [],
  excludeKeywords: [],
  hashtags: [],
  platforms: ['reddit', 'tiktok'],
  allReddit: true,
  subreddits: [],
  tiktokMode: 'hashtags',
  tiktokHashtags: [],
  region: 'both',
  schedule: 'every6h',
  startDate: todayIso(),
  endDate: null,
  backfill: '7d',
  includeComments: true,
  maxCommentsPerPost: 50,
  minEngagement: 0,
}

function toDraft(j: Job): JobDraft {
  const d: Partial<Job> = { ...j }
  for (const k of ['id', 'status', 'createdAt', 'lastRunAt', 'nextRunAt', 'itemsCollected'] as const) delete d[k]
  return d as JobDraft
}

/** remount the form on every navigation so "new" and "edit" never share state */
export function JobFormPage() {
  const location = useLocation()
  return <JobForm key={location.key} />
}

function TagInput({ value, onChange, placeholder, prefix, suggestions }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; prefix?: string; suggestions?: string[] }) {
  const [text, setText] = useState('')
  const listId = useMemo(() => 'dl' + Math.random().toString(36).slice(2), [])
  const add = (raw: string) => {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean)
    const norm = parts.map((p) => (prefix && !p.startsWith(prefix) ? prefix + p.replace(/^[#/]|^r\//, '') : p))
    const next = [...value]
    for (const n of norm) if (!next.some((v) => v.toLowerCase() === n.toLowerCase())) next.push(n)
    onChange(next)
    setText('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && text.trim()) {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
  }
  return (
    <div className="flex min-h-8 flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 focus-within:border-slate-400 dark:border-slate-700 dark:bg-slate-800">
      {value.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 py-px pr-0.5 pl-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {v}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700" aria-label={`Remove ${v}`}>
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => text.trim() && add(text)}
        placeholder={value.length ? '' : placeholder}
        list={suggestions ? listId : undefined}
        className="min-w-32 flex-1 bg-transparent px-1 text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  )
}

const UNITS = [
  { value: 1, label: 'seconds' },
  { value: 60, label: 'minutes' },
  { value: 3600, label: 'hours' },
] as const

/** Number + unit input for a custom run interval. Emits seconds (NaN while the field is invalid). */
function CustomInterval({ sec, onChange }: { sec: number; onChange: (sec: number) => void }) {
  const initialUnit = sec % 3600 === 0 ? 3600 : sec % 60 === 0 ? 60 : 1
  const [unit, setUnit] = useState<number>(initialUnit)
  const [amount, setAmount] = useState(String(sec / initialUnit))
  const emit = (a: string, u: number) => {
    const n = Number(a)
    onChange(a.trim() !== '' && Number.isFinite(n) && n > 0 ? Math.round(n * u) : NaN)
  }
  const total = Number(amount) * unit
  const valid = Number.isFinite(total) && total >= MIN_CUSTOM_SEC && total <= MAX_CUSTOM_SEC
  const perDay = valid ? 86400 / total : 0
  return (
    <div className="rounded-md border border-slate-200 p-4 dark:border-slate-700">
      <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">Run every</p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={1}
          step="any"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value)
            emit(e.target.value, unit)
          }}
          aria-label="Interval amount"
          className={cx(inputCls, 'num !w-28')}
        />
        <Segmented
          value={unit}
          onChange={(u) => {
            setUnit(u)
            emit(amount, u)
          }}
          options={UNITS.map((u) => ({ value: u.value, label: u.label }))}
        />
      </div>
      <p className={cx('mt-2 text-xs', valid ? 'text-slate-500' : 'text-red-600 dark:text-red-400')}>
        {valid
          ? `Runs every ${formatInterval(Math.round(total))}, about ${perDay >= 10 ? Math.round(perDay).toLocaleString() : perDay.toFixed(1).replace(/\.0$/, '')} times a day.`
          : `Enter a value between ${MIN_CUSTOM_SEC} seconds and ${MAX_CUSTOM_SEC / 86400} days.`}
      </p>
    </div>
  )
}

function Section({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
        {desc && <p className="mt-0.5 text-sm text-slate-500">{desc}</p>}
      </div>
      {children}
    </div>
  )
}

function OptionCard({ selected, disabled, onClick, children }: { selected: boolean; disabled?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'relative flex items-center gap-3 rounded-md border p-3 text-left transition',
        disabled && 'cursor-not-allowed opacity-50',
        selected ? 'border-slate-900 shadow-[inset_0_0_0_1px_var(--color-slate-900)] dark:border-slate-100 dark:shadow-[inset_0_0_0_1px_var(--color-slate-100)]' : 'border-slate-200 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500',
      )}
    >
      {children}
      {selected && <Check className="absolute top-2 right-2 h-3.5 w-3.5 text-slate-900 dark:text-white" />}
    </button>
  )
}

export function JobForm() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { ds } = useData()
  const { jobs, ready, createJob, updateJob } = useJobs()
  const toast = useToast()
  const editing = id ? jobs.find((j) => j.id === id) : undefined
  const prefill = (location.state as { prefill?: Partial<JobDraft> } | null)?.prefill

  const [draft, setDraft] = useState<JobDraft | null>(null)
  const [step, setStep] = useState(0)
  const [touched, setTouched] = useState(false)

  // initialise once jobs are loaded
  if (!draft && ready) {
    if (id && editing) {
      setDraft(toDraft(editing))
    } else if (!id) setDraft({ ...EMPTY_DRAFT, ...prefill })
  }

  const subs = useMemo(() => (ds ? communities(ds).filter((c) => c.startsWith('r/')) : []), [ds])
  const tags = useMemo(() => (ds ? ds.terms.filter((t) => t.type === 'hashtag').map((t) => t.term) : []), [ds])

  if (ready && id && !editing)
    return (
      <Card>
        <EmptyState title="Job not found" body="It may have been deleted." action={<Button onClick={() => navigate('/jobs')}>Back to jobs</Button>} />
      </Card>
    )
  if (!draft) return null

  const set = (p: Partial<JobDraft>) => setDraft((d) => ({ ...d!, ...p }))
  const togglePlatform = (p: Platform) => set({ platforms: draft.platforms.includes(p) ? draft.platforms.filter((x) => x !== p) : [...draft.platforms, p] })

  const errors: Record<number, string | null> = {
    0: !draft.name.trim() ? 'Give the job a name.' : !draft.includeKeywords.length && !draft.hashtags.length ? 'Add at least one keyword or hashtag to track.' : null,
    1: !draft.platforms.length
      ? 'Pick at least one platform.'
      : draft.platforms.includes('reddit') && !draft.allReddit && !draft.subreddits.length
        ? 'Add at least one subreddit, or choose “All Reddit”.'
        : draft.platforms.includes('tiktok') && draft.tiktokMode === 'hashtags' && !draft.tiktokHashtags.length
          ? 'Add at least one TikTok hashtag, or switch to keyword search.'
          : null,
    2:
      draft.schedule === 'custom' && !(Number.isFinite(draft.customIntervalSec) && draft.customIntervalSec! >= MIN_CUSTOM_SEC && draft.customIntervalSec! <= MAX_CUSTOM_SEC)
        ? `Custom interval must be between ${MIN_CUSTOM_SEC} seconds and ${MAX_CUSTOM_SEC / 86400} days.`
        : draft.endDate && draft.endDate < draft.startDate
          ? 'End date must be after the start date.'
          : null,
    3: null,
    4: null,
  }
  const firstError = [0, 1, 2, 3].find((s) => errors[s])
  const next = () => {
    setTouched(true)
    if (errors[step]) return
    setTouched(false)
    // carry hashtags over to TikTok when moving to step 2 for the first time
    if (step === 0 && !draft.tiktokHashtags.length && draft.hashtags.length) set({ tiktokHashtags: draft.hashtags })
    setStep(step + 1)
  }
  const goTo = (s: number) => {
    if (s <= step || [...Array(s).keys()].every((k) => !errors[k])) {
      setTouched(false)
      setStep(s)
    }
  }

  const asJob: Job = { ...draft, id: editing?.id ?? 'draft', status: 'active', createdAt: '', lastRunAt: null, nextRunAt: null, itemsCollected: 0 }
  const est = ds ? estimateItemsPerRun(ds, asJob) : null

  const submit = () => {
    if (firstError !== undefined) {
      setStep(firstError)
      setTouched(true)
      return
    }
    if (editing) {
      updateJob(editing.id, draft)
      toast('success', 'Job updated', draft.name)
      navigate(`/jobs/${editing.id}`)
    } else {
      const newId = createJob(draft)
      toast('success', 'Job started', `“${draft.name}” is running its first backfill now.`)
      navigate(`/jobs/${newId}`)
    }
  }

  // show dates in the user's local timezone (slicing the UTC string would be off by a day east of UTC)
  const dateVal = (iso: string | null) => {
    if (!iso) return ''
    const d = new Date(iso)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const fromDate = (v: string) => new Date(v + 'T00:00:00').toISOString()

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <button onClick={() => navigate(editing ? `/jobs/${editing.id}` : '/jobs')} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
        <ArrowLeft className="h-4 w-4" /> {editing ? 'Back to job' : 'Back to jobs'}
      </button>
      <PageHeader title={editing ? `Edit “${editing.name}”` : 'Create a collection job'} subtitle={prefill && !editing ? 'Prefilled from your selection — review and adjust anything.' : 'Five quick steps. You can change everything later.'} />

      {/* stepper */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {STEPS.map((s, i) => (
          <div key={s.title} className="flex flex-1 items-center gap-1">
            <button onClick={() => goTo(i)} className={cx('flex min-w-max items-center gap-2 rounded-md px-2.5 py-2 text-sm transition', i === step ? 'font-medium text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200')}>
              <span className={cx('num flex h-5 w-5 items-center justify-center rounded-full text-[11px]', i < step ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' : i === step ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'border border-slate-300 text-slate-500 dark:border-slate-700')}>
                {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className="hidden sm:inline">{s.title}</span>
            </button>
            {i < STEPS.length - 1 && <div className={cx('h-px min-w-3 flex-1', i < step ? 'bg-slate-400' : 'bg-slate-200 dark:bg-slate-800')} />}
          </div>
        ))}
      </div>

      <Card className="p-6">
        {step === 0 && (
          <Section title="What to track" desc="Conversations matching ANY include keyword or hashtag are collected, unless they contain an excluded word.">
            <Field label="Job name">
              <input value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Grocery inflation pulse" className={inputCls} autoFocus />
            </Field>
            <Field label="Include keywords" hint="Press Enter or comma to add. Phrases are matched exactly.">
              <TagInput value={draft.includeKeywords} onChange={(v) => set({ includeKeywords: v })} placeholder="grocery prices, shrinkflation…" />
            </Field>
            <Field label="Exclude keywords" hint="Skip posts that mention these (e.g. giveaways, spam).">
              <TagInput value={draft.excludeKeywords} onChange={(v) => set({ excludeKeywords: v })} placeholder="giveaway, promo code…" />
            </Field>
            <Field label="Hashtags">
              <TagInput value={draft.hashtags} onChange={(v) => set({ hashtags: v })} prefix="#" placeholder="#groceryprices" suggestions={tags} />
            </Field>
          </Section>
        )}

        {step === 1 && (
          <Section title="Where to search" desc="Pick sources and narrow them down.">
            <div className="grid gap-2 sm:grid-cols-2">
              {(['reddit', 'tiktok'] as Platform[]).map((p) => (
                <OptionCard key={p} selected={draft.platforms.includes(p)} onClick={() => togglePlatform(p)}>
                  <PlatformIcon platform={p} className="h-7 w-7" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{p === 'reddit' ? 'Reddit' : 'TikTok'}</p>
                    <p className="text-xs text-slate-500">{p === 'reddit' ? 'Posts & comments' : 'Captions, hashtags & comments'}</p>
                  </div>
                </OptionCard>
              ))}
            </div>

            {draft.platforms.includes('reddit') && (
              <div className="space-y-3 rounded-md bg-slate-50 p-4 dark:bg-slate-800/40">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100"><PlatformIcon platform="reddit" /> Reddit scope</p>
                <Segmented value={draft.allReddit ? 'all' : 'subs'} onChange={(v) => set({ allReddit: v === 'all' })} options={[{ value: 'all', label: 'All Reddit' }, { value: 'subs', label: 'Specific subreddits' }]} />
                {!draft.allReddit && <TagInput value={draft.subreddits} onChange={(v) => set({ subreddits: v })} prefix="r/" placeholder="r/GroceryWatchUS" suggestions={subs} />}
              </div>
            )}
            {draft.platforms.includes('tiktok') && (
              <div className="space-y-3 rounded-md bg-slate-50 p-4 dark:bg-slate-800/40">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100"><PlatformIcon platform="tiktok" /> TikTok scope</p>
                <Segmented value={draft.tiktokMode} onChange={(v) => set({ tiktokMode: v })} options={[{ value: 'hashtags', label: 'Hashtag lists' }, { value: 'keywords', label: 'Keyword search' }]} />
                {draft.tiktokMode === 'hashtags' ? (
                  <TagInput value={draft.tiktokHashtags} onChange={(v) => set({ tiktokHashtags: v })} prefix="#" placeholder="#nobuy2027" suggestions={tags} />
                ) : (
                  <p className="text-xs text-slate-500">TikTok will be searched with your include keywords: {draft.includeKeywords.join(', ') || '—'}</p>
                )}
              </div>
            )}

            <Field label="Region">
              <Segmented<RegionChoice> value={draft.region} onChange={(v) => set({ region: v })} options={[{ value: 'both', label: 'US + Canada' }, { value: 'US', label: '🇺🇸 United States' }, { value: 'CA', label: '🇨🇦 Canada' }]} />
            </Field>
          </Section>
        )}

        {step === 2 && (
          <Section title="Timeline" desc="How often to collect, and for how long.">
            <Field label="Schedule">
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {(['manual', 'hourly', 'every6h', 'daily', 'custom'] as Schedule[]).map((s) => (
                  <OptionCard key={s} selected={draft.schedule === s} onClick={() => set({ schedule: s, ...(s === 'custom' && !draft.customIntervalSec ? { customIntervalSec: 1800 } : {}) })}>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{SCHEDULE_LABEL[s]}</p>
                      <p className="text-xs text-slate-500">{{ manual: 'Only when you press Run now', hourly: 'Once every hour', every6h: '4 runs a day', daily: 'Once a day', custom: 'Set your own interval' }[s]}</p>
                    </div>
                  </OptionCard>
                ))}
              </div>
            </Field>
            {draft.schedule === 'custom' && (
              <CustomInterval sec={draft.customIntervalSec ?? 1800} onChange={(sec) => set({ customIntervalSec: sec })} />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start date">
                <input type="date" value={dateVal(draft.startDate)} onChange={(e) => e.target.value && set({ startDate: fromDate(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="End">
                <div className="space-y-2">
                  <Toggle checked={draft.endDate === null} onChange={(v) => set({ endDate: v ? null : new Date(Date.now() + 30 * 86_400_000).toISOString() })} label={<span className="text-slate-600 dark:text-slate-300">Run until stopped</span>} />
                  {draft.endDate !== null && <input type="date" value={dateVal(draft.endDate)} onChange={(e) => e.target.value && set({ endDate: fromDate(e.target.value) })} className={inputCls} />}
                </div>
              </Field>
            </div>
            <Field label="Backfill" hint="How far back to collect on the first run.">
              <Segmented<Backfill> value={draft.backfill} onChange={(v) => set({ backfill: v })} options={[{ value: '24h', label: 'Last 24h' }, { value: '7d', label: 'Last 7 days' }, { value: '30d', label: 'Last 30 days' }]} />
            </Field>
          </Section>
        )}

        {step === 3 && (
          <Section title="Options" desc="Fine-tune what gets saved.">
            <div className="rounded-md bg-slate-50 p-4 dark:bg-slate-800/40">
              <Toggle checked={draft.includeComments} onChange={(v) => set({ includeComments: v })} label={<span><span className="font-medium text-slate-800 dark:text-slate-100">Include comments</span><span className="block text-xs text-slate-500">Collect comment threads under matching posts</span></span>} />
              {draft.includeComments && (
                <div className="mt-4 max-w-xs">
                  <Field label={`Max comments per post: ${draft.maxCommentsPerPost}`}>
                    <input type="range" min={10} max={500} step={10} value={draft.maxCommentsPerPost} onChange={(e) => set({ maxCommentsPerPost: Number(e.target.value) })} className="w-full accent-slate-800 dark:accent-slate-300" />
                  </Field>
                </div>
              )}
            </div>
            <div className="max-w-xs">
              <Field label="Minimum engagement" hint="Likes/upvotes + 2×comments + 3×shares. 0 keeps everything.">
                <input type="number" min={0} value={draft.minEngagement} onChange={(e) => set({ minEngagement: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} />
              </Field>
            </div>
          </Section>
        )}

        {step === 4 && (
          <Section title="Review & start" desc="Check the summary below, then start collecting.">
            <div className="grid gap-4 md:grid-cols-[1fr_240px]">
              <dl className="divide-y divide-slate-100 rounded-md border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-700">
                {(
                  [
                    ['Name', draft.name],
                    ['Include', draft.includeKeywords.join(', ') || '—'],
                    ['Exclude', draft.excludeKeywords.join(', ') || '—'],
                    ['Hashtags', draft.hashtags.join(' ') || '—'],
                    ['Platforms', draft.platforms.map((p) => (p === 'reddit' ? 'Reddit' : 'TikTok')).join(' + ')],
                    ...(draft.platforms.includes('reddit') ? [['Reddit', draft.allReddit ? 'All Reddit' : draft.subreddits.join(', ')]] : []),
                    ...(draft.platforms.includes('tiktok') ? [['TikTok', draft.tiktokMode === 'hashtags' ? draft.tiktokHashtags.join(' ') : 'Keyword search']] : []),
                    ['Region', { both: 'US + Canada', US: 'United States', CA: 'Canada' }[draft.region]],
                    ['Schedule', scheduleLabel(draft)],
                    ['Runs', `${new Date(draft.startDate).toLocaleDateString()} → ${draft.endDate ? new Date(draft.endDate).toLocaleDateString() : 'until stopped'}`],
                    ['Backfill', draft.backfill],
                    ['Comments', draft.includeComments ? `Yes, up to ${draft.maxCommentsPerPost} per post` : 'No'],
                    ['Min. engagement', String(draft.minEngagement)],
                  ] as [string, string][]
                ).map(([k, v]) => (
                  <div key={k} className="flex gap-4 px-4 py-2.5">
                    <dt className="w-32 shrink-0 text-slate-500">{k}</dt>
                    <dd className="min-w-0 font-medium break-words text-slate-800 dark:text-slate-100">{v}</dd>
                  </div>
                ))}
              </dl>
              {est && (
                <div className="space-y-3">
                  <div className="rounded-md border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-xs text-slate-500">Estimated items per run</p>
                    <p className="num mt-1 text-3xl font-medium text-slate-900 dark:text-white">~{num(est.perRun)}</p>
                    <p className="mt-1 text-xs text-slate-500">About <span className="num">{num(est.perDay)}</span> a day</p>
                  </div>
                  <p className="text-xs text-slate-500">Estimate based on {num(est.matches30d)} matching items in the demo sample over the last 30 days.</p>
                </div>
              )}
            </div>
          </Section>
        )}

        {touched && errors[step] && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{errors[step]}</p>}

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
          <Button variant="ghost" onClick={() => (step ? setStep(step - 1) : navigate(-1))}>
            <ArrowLeft className="h-4 w-4" /> {step ? 'Back' : 'Cancel'}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button variant="primary" onClick={next}>
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="primary" onClick={submit}>
              {editing ? 'Save changes' : 'Start job'}
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
