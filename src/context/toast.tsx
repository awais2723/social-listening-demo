import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'

type Kind = 'success' | 'error' | 'info'
interface Toast {
  id: number
  kind: Kind
  title: string
  body?: string
}

const ToastCtx = createContext<(kind: Kind, title: string, body?: string) => void>(() => {})
let n = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id))
  const push = useCallback((kind: Kind, title: string, body?: string) => {
    const id = ++n
    setToasts((t) => [...t.slice(-3), { id, kind, title, body }])
    setTimeout(() => dismiss(id), 4500)
  }, [])
  const icon = { success: CheckCircle2, error: AlertTriangle, info: Info }
  const tone = { success: 'text-emerald-600', error: 'text-red-600', info: 'text-slate-500' }
  return (
    <ToastCtx value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-80 flex-col gap-2">
        {toasts.map((t) => {
          const Icon = icon[t.kind]
          return (
            <div key={t.id} className="toast-in pointer-events-auto flex gap-3 rounded-md border border-slate-200 bg-white p-3 shadow-md dark:border-slate-700 dark:bg-slate-800">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone[t.kind]}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.title}</p>
                {t.body && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.body}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-600" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastCtx>
  )
}

export const useToast = () => useContext(ToastCtx)
