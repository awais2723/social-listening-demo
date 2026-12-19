import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { loadDataset, type Dataset } from '../lib/dataService'

const DataCtx = createContext<{ ds: Dataset | null; error: string | null }>({ ds: null, error: null })

export function DataProvider({ children }: { children: ReactNode }) {
  const [ds, setDs] = useState<Dataset | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadDataset().then(setDs, (e) => setError(String(e)))
  }, [])
  return <DataCtx value={{ ds, error }}>{children}</DataCtx>
}

export const useData = () => useContext(DataCtx)
