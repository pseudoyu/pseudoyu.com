import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { compliance, reportLine } from '../reports.js'

// six weekly reviews, gaps 7 7 14 7 21, and a post that is not one
const FIXTURE = [
  ['2024-01-01', '/posts/weekly_review_1', '周报 #1'],
  ['2024-01-08', '/posts/weekly_review_2', '周报 #2'],
  ['2024-01-15', '/posts/weekly_review_3', '周报 #3'],
  ['2024-01-20', '/posts/go_notes', 'Go notes'],
  ['2024-01-29', '/posts/weekly_review_4', '周报 #4'],
  ['2024-02-05', '/posts/weekly_review_5', '周报 #5'],
  ['2024-02-26', '/posts/weekly_review_6', '周报 #6'],
].map(([d, path, title]) => ({ date: `${d}T12:00:00+09:00`, path, title }))
const at = (d: string) => new Date(`${d}T12:00:00+09:00`)

describe('report compliance', () => {
  it('counts only the weekly reviews, and gaps of 9 days or less as on time', () => {
    const c = compliance(FIXTURE, at('2024-02-29'))!
    assert.equal(c.filed, 6)
    assert.equal(c.onTime, 3 / 5)
    assert.equal(c.since, 3)
    assert.equal(c.overdue, 0)
  })
  it('expects the next at the first day its chance, given the silence so far, reaches 0.6', () => {
    // 3 days in, every gap is still possible: within 4 days (a gap of 7) 3 of 5
    assert.deepEqual(compliance(FIXTURE, at('2024-02-29'))!.next, { days: 4, p: 0.6 })
    // 13 days in, only 14 and 21 are left: one of them by day 1, both by day 8
    assert.deepEqual(compliance(FIXTURE, at('2024-03-10'))!.next, { days: 8, p: 1 })
  })
  it('says overdue once the silence is longer than every gap', () => {
    const c = compliance(FIXTURE, at('2024-03-20'))!
    assert.equal(c.next, null)
    assert.equal(c.overdue, 23 - 9)
  })
  it('prints one line, and nothing for fewer than two reviews', () => {
    assert.equal(reportLine(FIXTURE, at('2024-02-29')), 'WEEKLY REPORTS FILED 6 · ON TIME 60% · NEXT EXPECTED IN 4 DAYS · P 0.60')
    assert.equal(reportLine(FIXTURE, at('2024-03-20')), 'WEEKLY REPORTS FILED 6 · ON TIME 60% · NEXT OVERDUE 14 DAYS · LONGER THAN ANY GAP ON FILE')
    assert.equal(reportLine(FIXTURE.slice(0, 1), at('2024-02-29')), '')
  })
})
