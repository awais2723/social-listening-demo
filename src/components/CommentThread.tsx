import { useState } from 'react'
import { ArrowBigUp, ChevronDown, ChevronRight, Heart } from 'lucide-react'
import type { Item } from '../types'
import type { Dataset } from '../lib/dataService'
import { getChildren } from '../lib/dataService'
import { compact, cx, timeAgo } from '../lib/format'
import { SentimentChip } from './ui'

function Comment({ ds, item, focusId }: { ds: Dataset; item: Item; focusId?: string }) {
  const [open, setOpen] = useState(true)
  const kids = getChildren(ds, item.id)
  const focused = item.id === focusId
  return (
    <div className={cx('relative', item.depth > 1 && 'ml-5 border-l-2 border-slate-100 pl-4 dark:border-slate-800')}>
      <div className={cx('rounded-md px-3 py-2.5 transition', focused ? 'bg-amber-50 shadow-[inset_2px_0_0_#d97706] dark:bg-amber-400/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50')}>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {kids.length > 0 ? (
            <button onClick={() => setOpen(!open)} className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700" aria-label={open ? 'Collapse thread' : 'Expand thread'}>
              {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-4.5" />
          )}
          <span className="num text-[11px] text-slate-700 dark:text-slate-200">{item.author}</span>
          <span>· {timeAgo(item.createdAt)}</span>
          <span className="inline-flex items-center gap-0.5">
            {item.platform === 'reddit' ? <ArrowBigUp className="h-3.5 w-3.5" /> : <Heart className="h-3 w-3" />}
            {compact(item.likes)}
          </span>
          <SentimentChip sentiment={item.sentiment} compact />
          {!open && <span className="text-slate-500 underline decoration-dotted">{kids.length} hidden {kids.length === 1 ? 'reply' : 'replies'}</span>}
        </div>
        <p className="mt-1 pl-6 text-sm text-slate-700 dark:text-slate-300">{item.text}</p>
      </div>
      {open && kids.length > 0 && (
        <div className="mt-1 space-y-1">
          {kids.map((k) => (
            <Comment key={k.id} ds={ds} item={k} focusId={focusId} />
          ))}
        </div>
      )}
    </div>
  )
}

export function CommentThread({ ds, rootId, focusId }: { ds: Dataset; rootId: string; focusId?: string }) {
  const top = getChildren(ds, rootId)
  if (!top.length) return <p className="px-3 py-4 text-sm text-slate-400">No comments collected for this post yet.</p>
  return (
    <div className="space-y-1">
      {top.map((c) => (
        <Comment key={c.id} ds={ds} item={c} focusId={focusId} />
      ))}
    </div>
  )
}
