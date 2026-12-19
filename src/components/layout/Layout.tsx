import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Briefcase, ChevronsUpDown, Database, LayoutGrid, Moon, RotateCcw, Search, Sun, TrendingUp } from 'lucide-react'
import { useFilters } from '../../context/filters'
import { useJobs } from '../../context/jobs'
import { useData } from '../../context/data'
import { cx, timeAgo } from '../../lib/format'
import { Button, Modal, RedditIcon, Segmented, TikTokIcon } from '../ui'
import { ConversationModal } from '../ConversationModal'
import type { PlatformFilter, RangeDays, RegionFilter } from '../../types'

const GROUPS = [
  {
    label: 'Insights',
    items: [
      { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
      { to: '/search', label: 'Search', icon: Search },
      { to: '/trends', label: 'Trends', icon: TrendingUp },
    ],
  },
  {
    label: 'Collection',
    items: [
      { to: '/jobs', label: 'Jobs', icon: Briefcase },
      { to: '/sources', label: 'Sources', icon: Database },
    ],
  },
]

function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
      <rect width="24" height="24" rx="5" className="fill-slate-900 dark:fill-slate-100" />
      <path d="M4.5 13h3l2-5.5 3.5 10 2.2-5.5h4.3" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="stroke-white dark:stroke-slate-900" />
    </svg>
  )
}

function Sidebar() {
  const { jobs, resetDemo } = useJobs()
  const [confirm, setConfirm] = useState(false)
  const active = jobs.filter((j) => j.status === 'active').length
  return (
    <aside className="sticky top-0 flex h-screen w-14 shrink-0 flex-col border-r border-slate-200 bg-slate-50 lg:w-56 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex h-12 items-center gap-2.5 border-b border-slate-200 px-4 dark:border-slate-800">
        <Logo />
        <div className="hidden min-w-0 flex-1 lg:block">
          <p className="text-[13px] font-semibold leading-tight text-slate-900 dark:text-white">Pulse</p>
        </div>
        <span className="hidden text-slate-400 lg:block" title="Workspace switcher (demo)">
          <ChevronsUpDown className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="hidden px-4 pt-3 lg:block">
        <p className="text-[11px] text-slate-500">Workspace</p>
        <p className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-200">Consumer Research — NA</p>
      </div>
      <nav className="flex-1 px-2 pt-3">
        {GROUPS.map((g) => (
          <div key={g.label} className="mb-4">
            <p className="mb-1 hidden px-2 text-[11px] font-medium text-slate-400 lg:block">{g.label}</p>
            <div className="space-y-px">
              {g.items.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  title={n.label}
                  className={({ isActive }) =>
                    cx(
                      'flex items-center justify-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition-colors lg:justify-start',
                      isActive
                        ? 'bg-white font-medium text-slate-900 shadow-[0_0_0_1px_var(--color-slate-200)] dark:bg-slate-900 dark:text-white dark:shadow-[0_0_0_1px_var(--color-slate-800)]'
                        : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100',
                    )
                  }
                >
                  <n.icon className="h-4 w-4 shrink-0 opacity-80" strokeWidth={1.75} />
                  <span className="hidden flex-1 lg:inline">{n.label}</span>
                  {n.label === 'Jobs' && active > 0 && <span className="num hidden text-[11px] text-slate-400 lg:inline">{active} running</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-200 p-2 dark:border-slate-800">
        <p className="hidden px-2 py-2 text-[11px] leading-relaxed text-slate-500 lg:block">
          You're viewing sample data. Jobs run on their schedule while this tab is open.
        </p>
        <button
          onClick={() => setConfirm(true)}
          title="Reset demo"
          className="flex w-full items-center justify-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-slate-600 transition-colors hover:bg-slate-200/50 hover:text-slate-900 lg:justify-start dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
          <span className="hidden lg:inline">Reset demo</span>
        </button>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Reset the demo?">
        <div className="p-4">
          <p className="text-[13px] text-slate-600 dark:text-slate-300">Jobs you created or edited, simulated runs and saved filters will be cleared. The original sample data comes back.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="danger" onClick={resetDemo}>
              Reset demo
            </Button>
          </div>
        </div>
      </Modal>
    </aside>
  )
}

const TITLES: Record<string, string> = { '': 'Overview', search: 'Search', trends: 'Trends', jobs: 'Jobs', sources: 'Sources' }

function Topbar() {
  const { filters, setFilters, dark, toggleDark } = useFilters()
  const { ds } = useData()
  const { pathname } = useLocation()
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])
  const section = TITLES[pathname.split('/')[1] ?? ''] ?? ''
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2 md:px-6">
        <span className="mr-2 hidden text-[13px] font-medium text-slate-900 xl:inline dark:text-white">{section}</span>
        <Segmented<RangeDays>
          value={filters.range}
          onChange={(range) => setFilters({ range })}
          options={[
            { value: 7, label: '7d' },
            { value: 14, label: '14d' },
            { value: 30, label: '30d' },
          ]}
        />
        <Segmented<PlatformFilter>
          value={filters.platform}
          onChange={(platform) => setFilters({ platform })}
          options={[
            { value: 'all', label: 'All sources' },
            { value: 'reddit', label: <><RedditIcon className="h-3.5 w-3.5" /> Reddit</> },
            { value: 'tiktok', label: <><TikTokIcon className="h-3.5 w-3.5" /> TikTok</> },
          ]}
        />
        <Segmented<RegionFilter>
          value={filters.region}
          onChange={(region) => setFilters({ region })}
          options={[
            { value: 'all', label: 'US & Canada' },
            { value: 'US', label: 'US' },
            { value: 'CA', label: 'Canada' },
          ]}
        />
        <div className="ml-auto flex items-center gap-3">
          {ds && <span className="hidden text-xs text-slate-500 md:inline">Updated {timeAgo(new Date(ds.now).toISOString())}</span>}
          <span className="inline-flex items-center gap-1.5 rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300">
            Sample data
          </span>
          <button
            onClick={toggleDark}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Toggle dark mode"
            title="Toggle dark mode"
          >
            {dark ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
          </button>
        </div>
      </div>
    </header>
  )
}

export function Layout() {
  const { error } = useData()
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <Topbar />
        <main className="mx-auto max-w-[1400px] px-4 py-5 md:px-6 md:py-6">
          {error ? <p className="rounded-md border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">Could not load the sample data: {error}</p> : <Outlet />}
        </main>
      </div>
      <ConversationModal />
    </div>
  )
}
