import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { backupLine, backups, hms, lastSeen, todayStrip, untilWipe } from '../backup.js'

// a reader in New York: the backups are still cut at midnight in Tokyo
process.env.TZ = 'America/New_York'

describe('untilWipe', () => {
  it('counts down to 00:00 in Tokyo, which is 15:00 UTC', () => {
    assert.equal(untilWipe(Date.parse('2026-12-05T14:00:00Z')), 36e5)
    assert.equal(hms(untilWipe(Date.parse('2026-12-05T09:47:27Z'))), '05:12:33')
  })
  it('starts a full day over at the stroke, when the wipe runs', () => {
    assert.equal(untilWipe(Date.parse('2026-12-05T15:00:00Z')), 864e5)
    assert.equal(hms(untilWipe(Date.parse('2026-12-05T14:59:59.400Z'))), '00:00:01')
  })
})

describe('backups', () => {
  it('cuts the feed at Tokyo days, newest first, keeping the order inside a day', () => {
    const posts = [
      { id: 4, datetime: '2026-12-05T16:00:00+00:00' }, // 12-06 01:00 JST
      { id: 3, datetime: '2026-12-05T14:59:00+00:00' }, // 12-05 23:59 JST
      { id: 2, datetime: '2026-12-05T01:00:00+00:00' },
      { id: 1, datetime: '2026-12-03T11:00:00+00:00' },
    ]
    const b = backups(posts)
    assert.deepEqual(b.map(d => d.day), ['2026-12-06', '2026-12-05', '2026-12-03'])
    assert.deepEqual(b[1].posts.map(p => p.id), [3, 2])
    assert.deepEqual(backups([]), [])
  })
  it('prints its count on the foot line', () => {
    assert.equal(backupLine('2026-12-05', 9), 'MEMORY BACKUP · 2026-12-05 · 9 ENTRIES')
    assert.equal(backupLine('2026-12-05', 1), 'MEMORY BACKUP · 2026-12-05 · 1 ENTRY')
  })
})

describe('lastSeen', () => {
  it('keeps the latest read of each record, in Tokyo time, whatever its trailing slash', () => {
    const m = lastSeen([
      {
        p: '/posts/a',
        at: Date.parse('2026-12-01T01:00:00Z'),
      },
      {
        p: '/posts/a/',
        at: Date.parse('2026-12-04T05:20:00Z'),
      },
      {
        p: '/posts/a',
        at: Date.parse('2026-12-02T01:00:00Z'),
      },
    ])
    assert.deepEqual([
      ...m.keys(),
    ], ['/posts/a'])
    assert.equal(m.get('/posts/a')!.day, '2026-12-04')
    assert.equal(m.get('/posts/a')!.hm, '14:20')
  })
})

describe('todayStrip', () => {
  it('counts only what is true of today in Tokyo', () => {
    const t = Date.parse('2026-12-05T16:00:00Z') // 12-06 01:00 JST
    const s = todayStrip({
      daily: [
        { datetime: '2026-12-05T15:30:00Z' },
        { datetime: '2026-12-05T14:30:00Z' },
      ],
      records: [
        { date: '2026-12-06T00:10:00+09:00' },
        { date: '2025-01-01' },
      ],
      reads: [
        { at: t - 6e5 },
        { at: t - 2 * 36e5 },
      ],
      t,
    })
    assert.deepEqual(s, {
      day: '2026-12-06',
      entries: 1,
      filed: 1,
      kept: 2,
      read: 1,
    })
  })
})
