// A Remark42 thread as the comments log shows it: one row per record, in the order shown, indented at most three levels
import type { R42Comment, R42Node } from './remark42.js'
import { jst } from './jst.js'
import { RequestError, Unauthorized } from './remark42.js'

export const MAX_DEPTH = 3

export interface Row {
  comment: R42Comment
  /** How far it is indented: the reply depth, at most MAX_DEPTH */
  depth: number
  /** R-NN: the record's place by when it was written, so a link or a mention keeps meaning the same one */
  n: number
  parent?: { n: number, name: string }
  /** Deeper than the log indents: the row names whom it answers */
  capped: boolean
}

/** Deleted comments come back as placeholders; one is kept only while a reply under it still shows */
function prune(nodes: R42Node[]): R42Node[] {
  return nodes.flatMap((node) => {
    const replies = prune(node.replies ?? [])
    return node.comment.delete && !replies.length
      ? []
      : [
          { comment: node.comment, replies },
        ]
  })
}

export function flatten(nodes: R42Node[]): Row[] {
  const rows: Omit<Row, 'n' | 'parent'>[] = []
  const parents = new Map<string, R42Comment>()
  const walk = (list: R42Node[], depth: number, parent?: R42Comment) => {
    for (const { comment, replies } of list) {
      if (parent)
        parents.set(comment.id, parent)
      rows.push({
        comment,
        depth: Math.min(depth, MAX_DEPTH),
        capped: depth > MAX_DEPTH,
      })
      walk(replies ?? [], depth + 1, comment)
    }
  }
  walk(prune(nodes), 0)

  const order = rows.map(r => r.comment).sort((a, b) => +new Date(a.time) - +new Date(b.time))
  const n = new Map(order.map((c, i) => [c.id, i + 1]))
  return rows.map((row) => {
    const parent = parents.get(row.comment.id)
    return {
      ...row,
      n: n.get(row.comment.id)!,
      ...(parent && {
        parent: {
          n: n.get(parent.id)!,
          name: parent.delete ? '' : parent.user.name,
        },
      }),
    }
  })
}

/** How many people the shown records come from */
export function subjects(rows: Row[]): number {
  return new Set(rows.filter(r => !r.comment.delete).map(r => r.comment.user.id)).size
}

const PROVIDERS: Record<string, string> = { twitter: 'X', anonymous: 'ANON' }
/** Where someone signed in from, read off their id (github_…, telegram_…) */
export function provider(userId: string): string {
  const prefix = userId.split('_')[0]
  return PROVIDERS[prefix] ?? prefix.toUpperCase()
}

/** '2025-03-18 20:33 JST' */
export function stamp(time: string): string {
  return `${jst(time).slice(0, 16).replace('T', ' ')} JST`
}

/** What a box without a picture shows: two initials, or the first character of a name in CJK */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length)
    return '?'
  if (/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(words[0]))
    return [...words[0]][0]
  return (words.length > 1
    ? [...words[0]][0] + [...words[1]][0]
    : [...words[0]].slice(0, 2).join('')).toUpperCase()
}

export const pad = (n: number) => String(n).padStart(2, '0')

/** Why a reader can't vote on a record, before Remark42 is asked; undefined when they can (or must first sign in) */
export function voteRefusal(voterId: string | undefined, authorId: string, anonVote: boolean): string | undefined {
  if (!voterId)
    return
  if (voterId === authorId)
    return 'YOUR OWN RECORD'
  if (voterId.startsWith('anonymous_') && !anonVote)
    return 'IDENTIFY WITH A PROVIDER TO VOTE'
}

/** The line a row shows when an action on it did not go through: 'VOTE REFUSED · 403' */
export function failure(action: string, error: unknown): string {
  if (error instanceof RequestError)
    return `${action} REFUSED · ${error.status}`
  return `${action} FAILED · ${error instanceof Unauthorized
    ? 'SIGNED OUT'
    : 'NO SIGNAL'}`
}
