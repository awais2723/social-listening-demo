// Pure matching helpers, shared by the browser (dataService) and scripts/generate-data.ts.
import type { Item, TermType } from '../types'

export interface ParsedQuery {
  words: string[]
  phrases: string[]
  hashtags: string[]
  excludes: string[]
  /** everything that should be highlighted in results */
  highlights: string[]
  isEmpty: boolean
}

/**
 * Supports: plain keywords (all must match), "exact phrase", -exclude, -"exclude phrase", #hashtag.
 */
export function parseQuery(raw: string): ParsedQuery {
  const words: string[] = []
  const phrases: string[] = []
  const hashtags: string[] = []
  const excludes: string[] = []
  const re = /(-?)"([^"]+)"|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(raw))) {
    if (m[2] !== undefined) {
      const p = m[2].trim().toLowerCase()
      if (!p) continue
      if (m[1] === '-') excludes.push(p)
      else phrases.push(p)
      continue
    }
    const tok = m[3].toLowerCase()
    if (tok.startsWith('-') && tok.length > 1) excludes.push(tok.slice(1))
    else if (tok.startsWith('#') && tok.length > 1) hashtags.push(tok.slice(1))
    else if (tok !== '-' && tok !== '"') words.push(tok.replace(/"/g, ''))
  }
  const highlights = [...phrases, ...words, ...hashtags.map((h) => '#' + h)].filter(Boolean)
  return {
    words,
    phrases,
    hashtags,
    excludes,
    highlights,
    isEmpty: !words.length && !phrases.length && !hashtags.length && !excludes.length,
  }
}

export function haystack(item: Pick<Item, 'title' | 'text' | 'hashtags' | 'community'>): string {
  return `${item.title ?? ''} ${item.text} ${item.hashtags.map((h) => '#' + h).join(' ')} ${item.community}`.toLowerCase()
}

export function matchesQuery(item: Item, q: ParsedQuery, hay = haystack(item)): boolean {
  for (const w of q.words) if (!hay.includes(w)) return false
  for (const p of q.phrases) if (!hay.includes(p)) return false
  for (const h of q.hashtags) if (!item.hashtags.includes(h) && !hay.includes('#' + h)) return false
  for (const x of q.excludes) if (hay.includes(x.replace(/^#/, ''))) return false
  return true
}

const termRe = new Map<string, RegExp>()
/** word-boundary regex for a keyword, so "rent" does not match "current" or "parent" */
function wordRe(t: string): RegExp {
  let re = termRe.get(t)
  if (!re) {
    re = new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?($|[^a-z0-9])`, 'i')
    termRe.set(t, re)
  }
  return re
}

/** Does an item mention a tracked trend term? Keywords match whole words (plural "s" allowed). */
export function matchesTerm(item: Pick<Item, 'title' | 'text' | 'hashtags' | 'community'>, term: string, type: TermType): boolean {
  const t = term.toLowerCase().replace(/^#/, '')
  if (type === 'hashtag') return item.hashtags.includes(t)
  return wordRe(t).test(`${item.title ?? ''} ${item.text}`)
}

/** Does an item match a collection job's keyword rules? */
export function matchesJob(
  item: Item,
  job: { includeKeywords: string[]; excludeKeywords: string[]; hashtags: string[] },
): boolean {
  const hay = haystack(item)
  const inc = job.includeKeywords.map((k) => k.toLowerCase())
  const tags = job.hashtags.map((h) => h.toLowerCase().replace(/^#/, ''))
  const hit = inc.some((k) => hay.includes(k)) || tags.some((t) => item.hashtags.includes(t))
  if (!hit) return false
  return !job.excludeKeywords.some((x) => hay.includes(x.toLowerCase()))
}
