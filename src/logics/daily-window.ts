// The part of the Daily timeline loaded in this visit. A link to a post (/daily?at=) loads the page that starts at it,
// so the timeline can begin anywhere and grow both ways: older pages below, newer above. Pure, so a test runs it
import type { DailyPage, DailyPost } from '../../api/daily/_shared'
import { dailyAt } from '../../api/daily/_shared'

/** Posts newest first, with no post missing between the two cursors */
export interface DailyWindow {
  posts: DailyPost[]
  /** Ask for `before=` this for the next older page; missing once the channel's first post is in */
  before: number | undefined
  /** Ask for `after=` this for the next newer page; missing once the newest post is in */
  after: number | undefined
}

/**
 * What one answer of /api/daily covers. Telegram's cursors are ids of posts on the page, so after a deleted post
 * they stop short of what was asked for (and the older one is sometimes left out): the bound asked for is the one kept
 */
export function windowOf(page: DailyPage, asked: { before?: number, after?: number } = {}): DailyWindow {
  return {
    posts: page.posts,
    before: asked.after !== undefined
      ? asked.after + 1
      : page.before,
    after: asked.before !== undefined && page.after !== undefined
      ? asked.before - 1
      : page.after,
  }
}

const lo = (w: DailyWindow) => w.before ?? -Infinity
const hi = (w: DailyWindow) => w.after ?? Infinity

/**
 * A page added to what is loaded: one timeline when the two meet, newest first, one copy of each post (the page's
 * wins). A page that doesn't reach it starts the timeline again, so it never has a hole
 */
export function join(kept: DailyWindow | undefined, page: DailyWindow): DailyWindow {
  if (!kept || lo(page) > hi(kept) + 1 || lo(kept) > hi(page) + 1)
    return page
  const byId = new Map([
    ...kept.posts,
    ...page.posts,
  ].map(post => [post.id, post]))
  const before = Math.min(lo(kept), lo(page))
  const after = Math.max(hi(kept), hi(page))
  return {
    posts: [
      ...byId.values(),
    ].sort((a, b) => b.id - a.id),
    before: Number.isFinite(before)
      ? before
      : undefined,
    after: Number.isFinite(after)
      ? after
      : undefined,
  }
}

/** The next older page below; a cursor that doesn't move back would load the same page forever */
export function older(kept: DailyWindow, page: DailyWindow): DailyWindow {
  const next = join(kept, page)
  return next.before !== undefined && kept.before !== undefined && next.before >= kept.before
    ? { ...next, before: undefined }
    : next
}

/** The next newer page on top; the same guard the other way */
export function newer(kept: DailyWindow, page: DailyWindow): DailyWindow {
  const next = join(kept, page)
  return next.after !== undefined && kept.after !== undefined && next.after <= kept.after
    ? { ...next, after: undefined }
    : next
}

/**
 * Where a link to post `at` lands in what is loaded: on it, or, when it was deleted or never was, on the nearest older
 * post (the oldest there is, for a number before the channel began). Undefined while `at` lies outside what is loaded
 */
export function resolve(kept: DailyWindow | undefined, at: number): { id: number, missing: boolean } | undefined {
  if (!kept?.posts.length || at < lo(kept) || at > hi(kept))
    return
  if (kept.posts.some(p => p.id === at))
    return { id: at, missing: false }
  const near = kept.posts.find(p => p.id < at) ?? kept.posts[kept.posts.length - 1]
  return { id: near.id, missing: true }
}

/** The post a /daily?at= address points at; anything but a post number is no post */
export function atOf(query: Record<string, unknown>): number | undefined {
  const value = [query.at].flat()[0]
  return typeof value === 'string' && /^[1-9]\d*$/.test(value)
    ? Number(value)
    : undefined
}

/** The address a post had until 2026-12: in the app it goes to the post's place on the timeline, as vercel.json does */
export const legacyDaily = {
  path: '/daily/:id(\\d+)',
  redirect: (to: { params: Record<string, string | string[]> }) => dailyAt(String(to.params.id)),
}
