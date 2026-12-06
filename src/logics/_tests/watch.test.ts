import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { branchesOf, thenOf } from '../branches.js'
import { wordAt } from '../intercept.js'
import { assess, clockOf } from '../watch.js'

describe('the book code of a selection', () => {
  it('counts the word a selection starts on, the way the cipher splits words', () => {
    assert.equal(wordAt(''), 1)
    assert.equal(wordAt('the quick '), 3)
    assert.equal(wordAt('the qu'), 2)
    assert.equal(wordAt('the  quick\n'), 3)
  })
})

describe('SIMULATE as If-Then-Else', () => {
  const ranked = [
    {
      path: '/a',
      title: 'A',
      date: '2025-03-01T12:00:00+09:00',
      no: 30,
    },
    {
      path: '/b',
      title: 'B',
      date: '2024-05-02T12:00:00+09:00',
      no: 20,
    },
    {
      path: '/c',
      title: 'C',
      date: '2023-04-01T12:00:00+09:00',
      no: 10,
    },
    {
      path: '/d',
      title: 'D',
      date: '2021-12-06T12:00:00+09:00',
      no: 5,
    },
  ]
  const p = (r: { no: number }) => r.no / 100

  it('takes the pick, weighs the next best, and today\'s old record when it is unread', () => {
    const sim = branchesOf(ranked, p, 1, '2026-12-06')
    assert.equal(sim.runs, 4)
    assert.deepEqual(sim.branches.map(b => [b.no, b.taken, b.today]), [
      [30, true, undefined],
      [20, false, undefined],
      [5, false, '2021'],
    ])
    assert.equal(sim.branches[0].p, 0.3)
  })

  it('falls back to the third best on a day with no old record', () => {
    assert.deepEqual(branchesOf(ranked, p, 0, '2026-07-01').branches.map(b => b.no), [30, 20, 10])
  })

  it('says what finishing makes of the visitor, by the site\'s own thresholds', () => {
    assert.equal(thenOf(0), '1 READ · 2 MORE TO POI')
    assert.equal(thenOf(2), '3 READ · POI')
    assert.equal(thenOf(5), '6 READ · 4 MORE TO ASSET')
    assert.equal(thenOf(9), '10 READ · ASSET')
    assert.equal(thenOf(12), '13 READ')
  })
})

describe('the watching layer', () => {
  it('prints time on a page as a counter', () => {
    assert.equal(clockOf(0), '0:00')
    assert.equal(clockOf(65_400), '1:05')
    assert.equal(clockOf(3_725_000), '1:02:05')
  })

  it('reads the visitor from what they are doing', () => {
    const base = {
      path: '/',
      seconds: 12,
      depth: 0,
      read: 0,
      finds: 0,
      photos: 0,
      listed: 0,
      visitor: '4471',
    }
    const lines = (s: Partial<typeof base> & { record?: { no: number, min?: number } }) => assess({
      ...base,
      ...s,
    }).map(l => l.k + l.v)
    assert.deepEqual(lines({}), [
      'SUBJECT: VISITOR 4471',
      'OBJECTIVE: LEARN WHO RUNS THIS MACHINE',
      'ASSESSMENT: 12 S HERE · HAS NOT SCROLLED',
      'ACTION: NOTHING READ. IRRELEVANT',
    ])
    const rec = lines({
      path: '/posts/x',
      record: { no: 7, min: 12 },
      seconds: 75,
      depth: 3,
      finds: 1,
    })
    assert.equal(rec[1], 'OBJECTIVE: FINISH R-007 · 12 MIN')
    assert.equal(rec[2], 'ASSESSMENT: 1 MIN 15 S HERE · NOT READING')
    assert.equal(rec[3], 'ACTION: 1 ANOMALY FOUND. WATCH CLOSELY')
    assert.equal(lines({
      path: '/photos',
      photos: 51,
      depth: 40,
      read: 2,
    })[1], 'OBJECTIVE: LOOK AT 51 PHOTOS')
    assert.equal(lines({
      path: '/posts',
      listed: 209,
      depth: 40,
      finds: 12,
    })[3], 'ACTION: 12 ANOMALIES FOUND. TOO CURIOUS. FLAGGED')
  })
})
