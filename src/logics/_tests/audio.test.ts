import type { Ctx } from '../audio.js'
import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { fresh, wake } from '../audio.js'

function ctx(state: string, resume: () => Promise<void> = async () => {}) {
  const c = {
    state,
    resumed: 0,
    resume() {
      c.resumed++
      return resume().then(() => {
        c.state = 'running'
      })
    },
  }
  return c satisfies Ctx
}

describe('the sounds\' audio context comes back after iOS takes it away', () => {
  it('keeps the one there is while it lives', () => {
    const c = ctx('suspended')
    assert.equal(fresh(c, () => ctx('running')), c)
    assert.equal(fresh(ctx('interrupted'), () => ctx('running')).state, 'interrupted')
  })
  it('makes a new one when there is none, or iOS has closed it', () => {
    assert.equal(fresh(undefined, () => ctx('running')).state, 'running')
    assert.equal(fresh(ctx('closed'), () => ctx('running')).state, 'running')
  })
  it('a running one is up without asking', async () => {
    const c = ctx('running')
    assert.equal(await wake(c), true)
    assert.equal(c.resumed, 0)
  })
  it('a suspended or interrupted one (a call, the app away) is resumed', async () => {
    for (const s of ['suspended', 'interrupted']) {
      const c = ctx(s)
      assert.equal(await wake(c), true)
      assert.equal(c.resumed, 1)
    }
  })
  it('a resume that fails, or never settles (Chrome without a gesture), is no, and soon', async () => {
    assert.equal(await wake(ctx('interrupted', () => Promise.reject(new Error('no')))), false)
    const t = performance.now()
    assert.equal(await wake(ctx('suspended', () => new Promise(() => {})), 30), false)
    assert.ok(performance.now() - t < 500)
  })
})
