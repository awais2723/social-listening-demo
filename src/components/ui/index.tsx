import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { Platform, Sentiment } from '../../types'
import { cx } from '../../lib/format'

// ---------------------------------------------------------------- layout

export function Card({ children, className, hover }: { children: ReactNode; className?: string; hover?: boolean }) {
  return (
    <div
      className={cx(
        'rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900',
        hover && 'transition-colors hover:border-slate-300 dark:hover:border-slate-700',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, action, icon }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-2">
      <div className="min-w-0">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          {icon}
          {title}
        </h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs text-slate-500">{eyebrow}</div>}
        <h1 className="text-xl font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

// ---------------------------------------------------------------- controls

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' }) {
  const v = {
    primary: 'bg-slate-900 text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white',
    secondary: 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
    ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
    danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40',
  }[variant]
  const s = size === 'sm' ? 'h-7 px-2 text-xs gap-1.5' : 'h-8 px-3 text-[13px] gap-1.5'
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        v,
        s,
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  size = 'md',
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex items-center gap-1.5 rounded-[4px] font-medium transition-colors',
            size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs',
            value === o.value
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, name }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; name?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={name ?? (typeof label === 'string' ? label : 'Toggle')}
        onClick={() => onChange(!checked)}
        className={cx('relative h-[18px] w-8 rounded-full transition-colors', checked ? 'bg-slate-900 dark:bg-slate-100' : 'bg-slate-300 dark:bg-slate-700')}
      >
        <span className={cx('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-all dark:bg-slate-900', checked ? 'left-[16px]' : 'left-[2px]')} />
      </button>
      {label}
    </label>
  )
}

export const inputCls =
  'h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500'

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

// ---------------------------------------------------------------- chips & badges

export function Badge({ children, tone = 'slate', className }: { children: ReactNode; tone?: 'slate' | 'indigo' | 'green' | 'red' | 'amber' | 'pink' | 'blue'; className?: string }) {
  const t = {
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    green: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300',
    red: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
    amber: 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300',
    pink: 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300',
    blue: 'bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300',
  }[tone]
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-px text-[11px] font-medium', t, className)}>{children}</span>
}

export function RedditIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#FF4500" />
      <ellipse cx="12" cy="14" rx="6.2" ry="4.2" fill="#fff" />
      <circle cx="17.6" cy="10.6" r="1.5" fill="#fff" />
      <circle cx="6.4" cy="10.6" r="1.5" fill="#fff" />
      <circle cx="16.4" cy="5.6" r="1.3" fill="#fff" />
      <path d="M12 9.8 13 5.3l3.4.8" stroke="#fff" strokeWidth="1" fill="none" />
      <circle cx="9.7" cy="13.4" r="1" fill="#FF4500" />
      <circle cx="14.3" cy="13.4" r="1" fill="#FF4500" />
      <path d="M9.6 15.9c1.4 1 3.4 1 4.8 0" stroke="#FF4500" strokeWidth=".9" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function TikTokIcon({ className = 'h-4 w-4' }: { className?: string }) {
  const note = 'M13.5 3h2.6c.3 2 1.6 3.4 3.6 3.6v2.7c-1.4 0-2.6-.4-3.6-1.1v6.3a5 5 0 1 1-5-5h.4v2.7a2.4 2.4 0 1 0 2 2.3V3Z'
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="#111" />
      <g transform="translate(-1 0.5) scale(.95)">
        <path d={note} fill="#25F4EE" transform="translate(-.7 -.6)" />
        <path d={note} fill="#FE2C55" transform="translate(.7 .6)" />
        <path d={note} fill="#fff" />
      </g>
    </svg>
  )
}

export const PlatformIcon = ({ platform, className }: { platform: Platform; className?: string }) =>
  platform === 'reddit' ? <RedditIcon className={className} /> : <TikTokIcon className={className} />

/** small, quiet platform label: logo + name */
export function PlatformChip({ platform, label }: { platform: Platform; label?: string }) {
  const text = label ?? (platform === 'reddit' ? 'Reddit' : 'TikTok')
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
      <PlatformIcon platform={platform} className="h-3.5 w-3.5" />
      {text}
    </span>
  )
}

const SENT = {
  positive: { dot: 'bg-[var(--c-pos)]', text: 'text-emerald-800 dark:text-emerald-300', label: 'Positive' },
  neutral: { dot: 'bg-[var(--c-neu)]', text: 'text-slate-500 dark:text-slate-400', label: 'Neutral' },
  negative: { dot: 'bg-[var(--c-neg)]', text: 'text-red-700 dark:text-red-300', label: 'Negative' },
}

/** sentiment as a dot + word, no pill */
export function SentimentChip({ sentiment, compact }: { sentiment: Sentiment; compact?: boolean }) {
  const m = SENT[sentiment]
  return (
    <span className={cx('inline-flex items-center gap-1 text-xs', m.text)} title={m.label}>
      <span className={cx('h-1.5 w-1.5 rounded-full', m.dot)} />
      {!compact && m.label}
    </span>
  )
}

/** net sentiment -100..100 shown as a short label */
export function SentimentScore({ score }: { score: number }) {
  const tone = score > 10 ? 'text-emerald-700 dark:text-emerald-400' : score < -10 ? 'text-red-700 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'
  return <span className={cx('num font-medium', tone)}>{score > 0 ? '+' : ''}{score}</span>
}

// ---------------------------------------------------------------- feedback

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton', className)} />
}

export function EmptyState({ title, body, icon, action }: { title: string; body?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 text-slate-400">{icon}</div>}
      <p className="text-[13px] font-medium text-slate-800 dark:text-slate-100">{title}</p>
      {body && <p className="mt-1 max-w-sm text-[13px] text-slate-500 dark:text-slate-400">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Modal({ open, onClose, children, wide, title }: { open: boolean; onClose: () => void; children: ReactNode; wide?: boolean; title?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 p-4 sm:p-10" onMouseDown={onClose}>
      <div
        role="dialog"
        className={cx('pop relative w-full rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900', wide ? 'max-w-4xl' : 'max-w-md')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          <div className="text-[13px] font-semibold text-slate-900 dark:text-white">{title}</div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Drawer({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/25" onMouseDown={onClose}>
      <div className="slide-in flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-2.5 dark:border-slate-800">
          <div className="min-w-0 text-[13px] font-semibold text-slate-900 dark:text-white">{title}</div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Highlight query terms inside text */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const clean = terms.filter((t) => t.length > 1)
  if (!clean.length) return <>{text}</>
  const re = new RegExp(`(${clean.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  const parts = text.split(re)
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="hl">
            {p}
          </mark>
        ) : (
          p
        ),
      )}
    </>
  )
}
