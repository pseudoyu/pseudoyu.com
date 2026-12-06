import type { DailyPost } from '../../../api/daily/_shared'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { dailyAt } from '../../../api/daily/_shared'
import { atOf, join, legacyDaily, newer, older, resolve, windowOf } from '../daily-window'

const post = (id: number) => ({ id }) as DailyPost
const ids = (posts: DailyPost[]) => posts.map(p => p.id)
function page(list: number[], before?: number, after?: number) {
  return {
    posts: list.map(post),
    before,
    after,
  }
}

describe('dailyAt', () => {
  it('is the one address of a post: its place on the timeline', () => {
    assert.equal(dailyAt(4688), '/daily?at=4688')
    assert.equal(dailyAt('4688', 'https://www.pseudoyu.com'), 'https://www.pseudoyu.com/daily?at=4688')
  })

  it('reads the post back from the query, only a post number', () => {
    assert.equal(atOf({ at: '4688' }), 4688)
    assert.equal(atOf({
      at: ['4688'],
    }), 4688)
    assert.equal(atOf({}), undefined)
    assert.equal(atOf({ at: '0' }), undefined)
    assert.equal(atOf({ at: '12abc' }), undefined)
  })
})

describe('the old /daily/:id address', () => {
  it('goes to the post on the timeline, in the app', () => {
    assert.equal(legacyDaily.redirect({
      params: { id: '4688' },
    }), '/daily?at=4688')
    assert.ok(new RegExp(`^${legacyDaily.path.replace(':id(\\d+)', '\\d+')}$`).test('/daily/4688'))
  })

  it('is a permanent redirect on Vercel to the same place, the feed left alone', () => {
    const vercel = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf-8'))
    assert.deepEqual(vercel.redirects.find((r: { source: string }) => r.source === legacyDaily.path), {
      source: '/daily/:id(\\d+)',
      destination: '/daily?at=:id',
      statusCode: 301,
    })
    assert.ok(!vercel.rewrites.some((r: { source: string }) => r.source === legacyDaily.path))
  })
})

describe('the timeline window', () => {
  // what /api/daily answered: the cursors are ids of posts on the page, so a deleted post leaves them apart
  const answer = (list: number[], before?: number, after?: number) => ({
    posts: list.map(post),
    before,
    after,
  })

  it('covers what was asked for, not only the ids that came back', () => {
    // 4677 was deleted: before=4678 answers 4676 down, and the page still reaches 4677
    assert.deepEqual(windowOf(answer([4676, 4656], 4656, 4676), { before: 4678 }), page([4676, 4656], 4656, 4677))
    // Telegram sometimes leaves out the older cursor after a deleted id; the page still starts above it
    assert.deepEqual(windowOf(answer([4691, 4678]), { after: 4677 }), page([4691, 4678], 4678))
    assert.deepEqual(windowOf(answer([4691, 4671], 4671)), page([4691, 4671], 4671))
  })

  it('puts a newer page on top, one copy of each post, newest first, keeping what is loaded', () => {
    const win = page([4599, 4590, 4580], 4580, 4599)
    const next = newer(win, windowOf(answer([4620, 4610, 4600], 4600, 4620), { after: 4599 }))
    assert.deepEqual(ids(next.posts), [4620, 4610, 4600, 4599, 4590, 4580])
    assert.equal(next.before, 4580)
    assert.equal(next.after, 4620)
  })

  it('lets the newer copy of a post win', () => {
    const edited = { id: 4599, html: 'edited' } as DailyPost
    const next = join(page([4599, 4580], 4580, 4599), {
      posts: [edited],
      before: 4599,
      after: undefined,
    })
    assert.equal(next.posts[0], edited)
  })

  it('stops asking for newer once the newest is in', () => {
    const next = newer(page([4599, 4580], 4580, 4599), windowOf(answer([4691, 4600], 4600), { after: 4599 }))
    assert.deepEqual(ids(next.posts), [4691, 4600, 4599, 4580])
    assert.equal(next.after, undefined)
  })

  it('stops when a cursor does not move, instead of asking for the same page forever', () => {
    const win = page([4620, 4600], 4600, 4620)
    assert.equal(newer(win, page([4620], 4600, 4620)).after, undefined)
    assert.equal(older(win, page([4600], 4600, 4620)).before, undefined)
  })

  it('puts an older page below', () => {
    const next = older(page([4691, 4671], 4671), windowOf(answer([4670, 4651], 4651, 4670), { before: 4671 }))
    assert.deepEqual(ids(next.posts), [4691, 4671, 4670, 4651])
    assert.equal(next.before, 4651)
    assert.equal(next.after, undefined)
  })

  it('starts again from a page that does not reach what is loaded, so the timeline has no hole', () => {
    const far = windowOf(answer([4300, 4281], 4281, 4300), { before: 4301 })
    assert.deepEqual(join(page([4691, 4671], 4671), far), far)
    // and the newest page arriving on a far window starts it again from the top
    assert.deepEqual(join(far, page([4691, 4671], 4671)), page([4691, 4671], 4671))
  })

  it('keeps what is loaded when a page reaches it across a deleted post', () => {
    const next = join(page([4691, 4678], 4678), windowOf(answer([4676, 4656], 4656, 4676), { before: 4678 }))
    assert.deepEqual(ids(next.posts), [4691, 4678, 4676, 4656])
    assert.equal(next.before, 4656)
  })
})

describe('where a link lands', () => {
  const win = page([4691, 4688, 4686, 4671], 4671)

  it('on the post when it is loaded', () => {
    assert.deepEqual(resolve(win, 4688), { id: 4688, missing: false })
  })

  it('on the nearest older post when the post is gone', () => {
    assert.deepEqual(resolve(win, 4687), { id: 4686, missing: true })
    // a number past the newest
    assert.deepEqual(resolve(win, 4700), { id: 4691, missing: true })
  })

  it('nowhere yet when the post lies outside what is loaded', () => {
    assert.equal(resolve(win, 4600), undefined)
    assert.equal(resolve(page([4599, 4580], 4580, 4599), 4650), undefined)
    assert.equal(resolve(undefined, 4600), undefined)
  })

  it('on the first post for a number older than the channel', () => {
    assert.deepEqual(resolve(page([12, 10]), 3), { id: 10, missing: true })
  })
})
