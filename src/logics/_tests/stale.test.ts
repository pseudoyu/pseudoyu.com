import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { once, reloadTo, STALE_GAP } from '../stale.js'

describe('a part of the site that fails to load after a deploy', () => {
  it('is fetched once and shared while it works', async () => {
    let n = 0
    const get = once(async () => ++n)
    assert.equal(await get(), 1)
    assert.equal(await get(), 1)
    assert.equal(n, 1)
  })
  it('is asked again next time after it failed, not kept failed for the rest of the visit', async () => {
    let n = 0
    const get = once(async () => {
      if (++n === 1)
        throw new Error('404')
      return n
    })
    await assert.rejects(get())
    assert.equal(await get(), 2)
  })
  it('a page being opened is loaded whole, from the server', () => {
    assert.equal(reloadTo('/posts/a', null, 1000), '/posts/a')
  })
  it('anything else waits for the next page opened, so a reader is never reloaded under their eyes', () => {
    assert.equal(reloadTo(undefined, null, 1000), null)
  })
  it('never twice within the gap, so a build that is really broken can\'t loop', () => {
    assert.equal(reloadTo('/posts/a', 1000, 1000 + STALE_GAP - 1), null)
    assert.equal(reloadTo('/posts/a', 1000, 1000 + STALE_GAP), '/posts/a')
  })
})
