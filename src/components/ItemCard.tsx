import { useSearchParams } from 'react-router-dom'
import { ArrowBigUp, Eye, Heart, MessageCircle, Repeat2, CornerDownRight } from 'lucide-react'
import type { Item } from '../types'
import { compact, cx, timeAgo } from '../lib/format'
import { Card, Highlight, PlatformChip, SentimentChip } from './ui'
import { useData } from '../context/data'

/** open the conversation modal from anywhere (?c=<id> in the URL) */
export function useOpenConversation() {
  const [, setParams] = useSearchParams()
  return (id: string) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      n.set('c', id)
      return n
    })
}

export function EngagementStats({ item, className }: { item: Item; className?: string }) {
  const reddit = item.platform === 'reddit'
  const stat = (Icon: typeof Heart, v: number, label: string) => (
    <span className="inline-flex items-center gap-1" title={label}>
      <Icon className="h-3.5 w-3.5" />
      <span className="num">{compact(v)}</span>
    </span>
  )
  return (
    <div className={cx('flex items-center gap-3.5 text-xs text-slate-500 dark:text-slate-400', className)}>
      {stat(reddit ? ArrowBigUp : Heart, item.likes, reddit ? 'Upvotes' : 'Likes')}
      {stat(MessageCircle, item.comments, 'Comments')}
      {item.type === 'post' && item.shares > 0 && stat(Repeat2, item.shares, 'Shares')}
      {item.type === 'post' && item.views > 0 && stat(Eye, item.views, 'Views')}
    </div>
  )
}

const CardRow = ({ children }: { children: React.ReactNode }) => (
  <Card hover className="cursor-pointer">
    {children}
  </Card>
)
const FlatRow = ({ children }: { children: React.ReactNode }) => <div className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">{children}</div>

export function ItemCard({ item, highlights = [], compact: small, flat }: { item: Item; highlights?: string[]; compact?: boolean; flat?: boolean }) {
  const open = useOpenConversation()
  const { ds } = useData()
  const root = item.type === 'comment' && ds ? ds.byId.get(item.rootId) : null
  const Wrap = flat ? FlatRow : CardRow
  return (
    <Wrap>
      <button onClick={() => open(item.id)} className="block w-full px-4 py-3 text-left">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <PlatformChip platform={item.platform} />
          <span className="text-slate-700 dark:text-slate-300">{item.community}</span>
          <span>·</span>
          <span className="num text-[11px]">{item.author}</span>
          <span>·</span>
          <span>{timeAgo(item.createdAt)}</span>
          <span>{item.type === "post" ? "Post" : "Comment"} · {item.region === "US" ? "US" : "Canada"}</span>
          <span className="ml-auto">
            <SentimentChip sentiment={item.sentiment} />
          </span>
        </div>
        {root && (
          <p className="mb-1 flex items-center gap-1 truncate text-xs text-slate-400">
            <CornerDownRight className="h-3 w-3 shrink-0" />
            in reply to “{root.title ?? root.text.slice(0, 70)}”
          </p>
        )}
        {item.title && (
          <p className="mb-1 text-[14px] font-medium leading-snug text-slate-900 dark:text-white">
            <Highlight text={item.title} terms={highlights} />
          </p>
        )}
        <p className={cx('text-sm leading-relaxed text-slate-600 dark:text-slate-300', small ? 'line-clamp-2' : 'line-clamp-3')}>
          <Highlight text={item.text} terms={highlights} />
        </p>
        {item.hashtags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.hashtags.map((h) => (
              <span key={h} className="text-xs text-slate-500 dark:text-slate-400">
                <Highlight text={'#' + h} terms={highlights} />
              </span>
            ))}
          </div>
        )}
        <EngagementStats item={item} className="mt-3" />
      </button>
    </Wrap>
  )
}

/** compact row for feeds */
export function ItemRow({ item }: { item: Item }) {
  const open = useOpenConversation()
  return (
    <button onClick={() => open(item.id)} className="group flex w-full gap-3 rounded-md px-3 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <PlatformChip platform={item.platform} />
          <span className="truncate text-slate-700 dark:text-slate-300">{item.community}</span>
          <span>· {timeAgo(item.createdAt)}</span>
        </div>
        <p className="line-clamp-2 text-sm text-slate-700 group-hover:text-slate-900 dark:text-slate-300 dark:group-hover:text-white">
          {item.title ? <span className="font-medium text-slate-900 dark:text-slate-100">{item.title} — </span> : null}
          {item.text}
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <EngagementStats item={item} />
          <SentimentChip sentiment={item.sentiment} />
        </div>
      </div>
    </button>
  )
}
