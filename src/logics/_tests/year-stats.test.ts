import type { YearInput } from '../year-stats.js'
import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { mrz, remark, shades, summarizeYear, weekIndex, weeksOf } from '../year-stats.js'

// 2026-01-01 is a Thursday. Ten days read, the rest of the year still to come
const daily = [
  1,
  2,
  0,
  5,
  1,
  1,
  9,
  0,
  4,
  0,
  ...Array.from<number>({ length: 355 }).fill(0),
]
const base: YearInput = {
  year: 2026,
  asOf: '2026-01-10',
  daily,
  repos: [
    { commits: 6, stars: 1000, language: 'TypeScript' },
    { commits: 3, stars: 250, language: 'Go' },
    { commits: 5, stars: 7, language: null },
    { commits: 1, stars: 3, language: 'Rust' },
  ],
}

describe('summarizeYear', () => {
  it('counts the calendar total and keeps each day in order', () => {
    const y = summarizeYear(base)
    assert.equal(y.contributions, 23)
    assert.deepEqual(y.daily.slice(0, 10), [1, 2, 0, 5, 1, 1, 9, 0, 4, 0])
  })
  it('finds the longest run of days with a contribution, with its dates', () => {
    assert.deepEqual(summarizeYear(base).streak, { days: 4, start: '2026-01-04', end: '2026-01-07' })
  })
  it('counts a streak that runs to the last day', () => {
    const s = summarizeYear({
      ...base,
      daily: [0, 1, 1],
    }).streak
    assert.deepEqual(s, { days: 2, start: '2026-01-02', end: '2026-01-03' })
  })
  it('totals months and weekdays, Monday first, a tie going to the earlier', () => {
    const y = summarizeYear({
      ...base,
      daily: [
        ...daily.slice(0, 31),
        4,
        ...daily.slice(32),
      ],
    })
    assert.equal(y.monthly[0], 23)
    assert.equal(y.monthly[1], 4)
    assert.equal(y.bestMonth, 0)
    // Thu 1+0, Fri 2+4, Sat 0+0, Sun 5+4 (Feb 1 is a Sunday), Mon 1, Tue 1, Wed 9
    assert.deepEqual(y.weekday, [1, 1, 9, 1, 6, 0, 9])
    assert.equal(y.bestWeekday, 2)
  })
  it('names the busiest single day', () => {
    assert.deepEqual(summarizeYear(base).bestDay, { date: '2026-01-07', count: 9 })
  })
  it('counts active days and the days through asOf', () => {
    const y = summarizeYear(base)
    assert.equal(y.activeDays, 7)
    assert.equal(y.daysSoFar, 10)
  })
  it('adds up the stars of every repository committed to', () => {
    const y = summarizeYear(base)
    assert.equal(y.stars, 1260)
    assert.equal(y.starRepos, 4)
  })
  it('weighs each repository\'s main language by its commits, unknown left out', () => {
    assert.deepEqual(summarizeYear(base).languages, [
      { name: 'TypeScript', percent: 60 },
      { name: 'Go', percent: 30 },
      { name: 'Rust', percent: 10 },
    ])
  })
  it('keeps the top five languages', () => {
    const repos = ['A', 'B', 'C', 'D', 'E', 'F'].map((language, i) => ({ commits: 10 - i, stars: 0, language }))
    assert.deepEqual(summarizeYear({ ...base, repos }).languages.map(l => l.name), ['A', 'B', 'C', 'D', 'E'])
  })
})

describe('weeksOf', () => {
  const y = summarizeYear(base)
  const weeks = weeksOf(y)
  it('starts on the week of January 1 and stops at the week of asOf', () => {
    assert.equal(weeks.length, 2)
    assert.deepEqual(weeks[0], {
      from: '2026-01-01',
      to: '2026-01-04',
      total: 8,
      days: [null, null, null, 1, 2, 0, 5],
    })
    // Jan 5 to Jan 10 read, Jan 11 not yet
    assert.deepEqual(weeks[1], {
      from: '2026-01-05',
      to: '2026-01-10',
      total: 15,
      days: [1, 1, 9, 0, 4, 0, null],
    })
  })
  it('puts a date in the week weeksOf counts it in', () => {
    assert.equal(weekIndex(y, '2026-01-04'), 0)
    assert.equal(weekIndex(y, '2026-01-05'), 1)
  })
  it('runs a whole year to 53 columns when it starts on a Thursday', () => {
    assert.equal(weeksOf(summarizeYear({ ...base, asOf: '2026-12-31' })).length, 53)
  })
})

describe('shades', () => {
  it('gives zero its own shade and splits the rest by quartile', () => {
    const shade = shades([0, 1, 2, 3, 4, 5, 6, 7, 8])
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map(shade), [0, 1, 1, 2, 2, 3, 3, 4, 4])
  })
})

describe('mrz', () => {
  it('prints two 44-character lines of A-Z, 0-9 and <', () => {
    const lines = mrz(summarizeYear(base))
    assert.deepEqual(lines.map(l => l.length), [44, 44])
    assert.ok(lines.every(l => /^[A-Z0-9<]+$/.test(l)))
    assert.match(lines[0], /^P<GH<PSEUDOYU<<PATTERN<OF<LIFE<2026<+$/)
    assert.match(lines[1], /^23C<4S<M1<D3<1260ST<TY60<GO30<+$/)
  })
})

describe('remark', () => {
  it('names the week of the best day first', () => {
    const y = summarizeYear(base)
    assert.equal(remark(y, weeksOf(y), 1), 'ANOMALY: 9 ON 01-07.')
  })
  it('calls an empty week offline, the top week the highest and marks where the streak begins', () => {
    const fill = (n: number, v: number) => Array.from<number>({ length: n }).fill(v)
    // weeks: Jan 1-4 ones, then a blank week, a 35-day streak with a 9s week in it, and one day of 50 on Feb 16
    const days = [
      ...fill(4, 1),
      ...fill(7, 0),
      ...fill(14, 1),
      ...fill(7, 9),
      ...fill(14, 1),
      50,
      ...fill(318, 0),
    ]
    const y = summarizeYear({ ...base, asOf: '2026-02-28', daily: days })
    const weeks = weeksOf(y)
    assert.equal(remark(y, weeks, 1), 'NO ACTIVITY. ADMIN OFFLINE.')
    assert.equal(remark(y, weeks, 4), 'ANOMALY: 63 IN ONE WEEK. PEAK.')
    assert.equal(remark(y, weeks, 2), 'UNBROKEN OBSERVATION BEGINS.')
  })
  it('calls a week twice the baseline an anomaly and the rest normal', () => {
    const fill = (n: number, v: number) => Array.from<number>({ length: n }).fill(v)
    // Jan 1-4, five weeks of ones, a week of threes, then a last week of fours with a day of 10 on Feb 22
    const days = [
      ...fill(39, 1),
      ...fill(7, 3),
      ...fill(6, 4),
      10,
      ...fill(312, 0),
    ]
    const y = summarizeYear({ ...base, asOf: '2026-02-22', daily: days })
    const weeks = weeksOf(y)
    assert.equal(remark(y, weeks, 6), 'ANOMALY: 21 IN ONE WEEK.')
    assert.equal(remark(y, weeks, 3), 'WITHIN NORMAL PARAMETERS.')
  })
})
