import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { godClock, godGrant, godLeft } from '../god.js'

const H = 3600e3

describe('god mode for 24 hours', () => {
  it('holds for a day from the answer, then runs out', () => {
    const t = Date.parse('2026-12-06T02:00:00Z')
    const until = t + 24 * H
    assert.equal(godLeft(until, t), 24 * H)
    assert.equal(godLeft(until, t + 23 * H), H)
    assert.equal(godLeft(until, until - 1), 1)
    assert.equal(godLeft(until, until), 0)
    assert.equal(godLeft(until, until + H), 0)
  })
  it('is nothing when never given, and never more than a day from a clock set back', () => {
    assert.equal(godLeft(0), 0)
    const t = Date.parse('2026-12-06T02:00:00Z')
    assert.equal(godLeft(t + 24 * H, t - 5 * H), 24 * H)
  })
  it('a second answer while it holds does not extend it; one after it ran out gives a new day', () => {
    const t = Date.parse('2026-12-06T02:00:00Z')
    const first = godGrant(0, t)
    assert.equal(first, t + 24 * H)
    assert.equal(godGrant(first, t + 5 * H), first)
    assert.equal(godGrant(first, first + H), first + 25 * H)
  })
  it('counts down as the show does, never showing 00:00:00 while it holds', () => {
    assert.equal(godClock(24 * H), '23:59:59')
    assert.equal(godClock(24 * H - 1000), '23:59:59')
    assert.equal(godClock(H + 61e3), '01:01:01')
    assert.equal(godClock(1), '00:00:01')
  })
})
