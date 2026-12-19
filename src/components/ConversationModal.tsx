import { useSearchParams } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { useData } from '../context/data'
import { engagementCurve, relatedItems } from '../lib/dataService'
import { compact, dateTime, num } from '../lib/format'
import { Badge, Modal, PlatformChip, SentimentChip } from './ui'
import { EngagementChart, Legend } from './charts'
import { CommentThread } from './CommentThread'
import { ItemRow } from './ItemCard'

export function ConversationModal() {
  const [params, setParams] = useSearchParams()
  const { ds } = useData()
  const id = params.get('c')
  const close = () =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      n.delete('c')
      return n
    })
  const item = id && ds ? ds.byId.get(id) : null
  if (!id || !ds) return null
  if (!item)
    return (
      <Modal open onClose={close} title="Conversation">
        <p className="p-6 text-sm text-slate-500">This conversation is no longer in the dataset.</p>
      </Modal>
    )
  const root = ds.byId.get(item.rootId) ?? item
  const curve = engagementCurve(root, ds.now)
  const related = relatedItems(ds, root, 4)
  const reddit = root.platform === 'reddit'
  const stats = [
    { label: reddit ? 'Upvotes' : 'Likes', value: root.likes },
    { label: 'Comments', value: root.comments },
    { label: 'Shares', value: root.shares },
    { label: 'Views', value: root.views },
  ]

  return (
    <Modal open onClose={close} wide title="Conversation">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 border-slate-100 p-5 lg:border-r dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <PlatformChip platform={root.platform} />
            <span className="font-medium text-slate-700 dark:text-slate-200">{root.community}</span>
            <span>· {root.author}</span>
            <span>· {dateTime(root.createdAt)}</span>
            <Badge>{root.region === 'US' ? 'United States' : 'Canada'}</Badge>
            <Badge tone="indigo">{root.topic}</Badge>
            <SentimentChip sentiment={root.sentiment} />
          </div>
          {root.title && <h2 className="mt-3 text-[17px] font-semibold leading-snug text-slate-900 dark:text-white">{root.title}</h2>}
          <p className="mt-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{root.text}</p>
          {root.hashtags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {root.hashtags.map((h) => (
                <Badge key={h} tone="blue">#{h}</Badge>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-4 gap-2">
            {stats.map((s) => (
              <div key={s.label} className="rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">{s.label}</p>
                <p className="num text-base text-slate-900 dark:text-white" title={num(s.value)}>{compact(s.value)}</p>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-[13px] font-semibold text-slate-900 dark:text-white">Engagement since posting</p>
              <Legend items={[{ label: reddit ? 'Upvotes' : 'Likes', color: 'var(--c-accent)' }, { label: 'Comments', color: '#c2850c' }, { label: 'Shares', color: '#8a877f' }]} />
            </div>
            <p className="mb-1 text-xs text-slate-400">Estimated from the final counts (sample data)</p>
            <EngagementChart data={curve} />
          </div>

          <div className="mt-5">
            <p className="mb-2 text-[13px] font-semibold text-slate-900 dark:text-white">
              Comments <span className="font-normal text-slate-400">({num(root.comments)} total · showing collected)</span>
            </p>
            <CommentThread ds={ds} rootId={root.id} focusId={item.id !== root.id ? item.id : undefined} />
          </div>
        </div>

        <aside className="space-y-4 bg-slate-50 p-4 dark:bg-slate-950/40">
          <div className="rounded-md border border-dashed border-slate-300 p-3 dark:border-slate-700">
            <p className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">Thread summary <Badge>Coming soon</Badge></p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">The main viewpoints in this thread, summarized.</p>
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Related conversations</p>
            <div className="-mx-3 space-y-1">
              {related.map((r) => (
                <ItemRow key={r.id} item={r} />
              ))}
            </div>
          </div>
          <p className="flex items-center gap-1 text-[11px] text-slate-400"><ExternalLink className="h-3 w-3" /> Source links are disabled in demo mode</p>
        </aside>
      </div>
    </Modal>
  )
}
