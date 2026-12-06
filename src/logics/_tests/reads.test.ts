import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { countWords, verdict } from '../reads.js'

const DAY = 864e5
const NOW = Date.UTC(2026, 11, 6)
function read(p: string, w: number, min: number, daysAgo = 0) {
  return {
    p,
    w,
    ms: min * 6e4,
    at: NOW - daysAgo * DAY,
  }
}

describe('reads', () => {
  it('counts each CJK character as a word, and each run of letters or digits', () => {
    assert.equal(countWords('Hello, world'), 2)
    assert.equal(countWords('周报 #89 - 博客改版'), 6 + 1)
    assert.equal(countWords('用 Go 1.20 写一个 HTTP 中间件'), 1 + 1 + 2 + 3 + 1 + 3)
    assert.equal(countWords(''), 0)
  })
  it('compares only with the visitor\'s own earlier reads', () => {
    assert.equal(verdict([], read('/a', 1000, 4)), 'THE FIRST RECORD YOU READ TO THE END')
    assert.equal(verdict([
      read('/a', 1000, 4, 2),
    ], read('/a', 1000, 4)), 'YOU READ THIS ONE BEFORE, ON 12-04')
    assert.equal(verdict([
      read('/b', 1000, 4, 10),
    ], read('/a', 1000, 4)), 'YOUR FIRST RECORD THIS WEEK')
    const week = [
      read('/b', 1000, 4, 1),
      read('/c', 1000, 5, 2),
    ]
    assert.equal(verdict(week, read('/a', 1000, 2)), 'YOUR FASTEST THIS WEEK')
    assert.equal(verdict(week, read('/a', 1000, 10)), 'YOUR SLOWEST THIS WEEK. TAKING YOUR TIME')
    assert.equal(verdict(week, read('/a', 900, 4)), 'YOUR 3RD RECORD THIS WEEK')
  })
})
