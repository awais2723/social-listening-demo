import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { GlobalFilters } from '../types'
import { load, save } from '../lib/storage'

interface Ctx {
  filters: GlobalFilters
  setFilters: (p: Partial<GlobalFilters>) => void
  dark: boolean
  toggleDark: () => void
}

const DEFAULT: GlobalFilters = { range: 14, platform: 'all', region: 'all' }
const FiltersCtx = createContext<Ctx>(null!)

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setState] = useState<GlobalFilters>(() => ({ ...DEFAULT, ...load('filters', DEFAULT) }))
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  useEffect(() => save('filters', filters), [filters])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    save('theme', dark ? 'dark' : 'light')
  }, [dark])

  return (
    <FiltersCtx
      value={{
        filters,
        setFilters: (p) => setState((f) => ({ ...f, ...p })),
        dark,
        toggleDark: () => setDark((d) => !d),
      }}
    >
      {children}
    </FiltersCtx>
  )
}

export const useFilters = () => useContext(FiltersCtx)
