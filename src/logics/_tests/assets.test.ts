import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { catFile, census, counts, fake, mix, sheet, sheetH, step } from '../assets.js'

const DAY = '2026-12-06'

describe('assets', () => {
  it('counts agents heyanpo gives no kind as `agent`, and drops kinds at zero', () => {
    assert.deepEqual(counts({
      n: 9,
      kinds: { claude: 7, codex: 0, alma: 1 },
    }), { claude: 7, alma: 1, agent: 1 })
    assert.equal(counts(null), null)
  })
  it('numbers the first seen today 01, in the site\'s kind order', () => {
    const { r, came } = step(null, { alma: 1, claude: 2 }, DAY, 1)
    assert.deepEqual(came.map(a => [a.no, a.k]), [
      [1, 'claude'],
      [2, 'claude'],
      [3, 'alma'],
    ])
    assert.equal(r.next, 4)
  })
  it('keeps numbers, releases the newest of a kind, and never gives a number out twice in a day', () => {
    let { r } = step(null, { claude: 3 }, DAY, 1)
    const s = step(r, { claude: 2, codex: 1 }, DAY, 2)
    assert.deepEqual(s.went.map(a => a.no), [3])
    assert.deepEqual(s.came.map(a => [a.no, a.k]), [
      [4, 'codex'],
    ])
    r = step(s.r, { claude: 3, codex: 1 }, DAY, 3).r
    assert.deepEqual(r.live.map(a => a.no).sort((a, b) => a - b), [1, 2, 4, 5])
  })
  it('changes nothing when the counts hold', () => {
    const { r } = step(null, { claude: 2 }, DAY, 1)
    const s = step(r, { claude: 2 }, DAY, 9)
    assert.deepEqual([s.came, s.went], [[], []])
    assert.deepEqual(s.r.live, r.live)
  })
  it('numbers whoever is still at work again from 01 on a new day in Tokyo', () => {
    let { r } = step(null, { claude: 3 }, DAY, 1)
    r = step(r, { claude: 1, codex: 1 }, DAY, 2).r
    const s = step(r, { claude: 1, codex: 1 }, '2026-12-07', 3)
    assert.deepEqual(s.r.live.map(a => [a.no, a.k]), [
      [1, 'claude'],
      [2, 'codex'],
    ])
    assert.equal(s.r.next, 3)
    assert.deepEqual([s.came, s.went], [[], []])
  })
  it('fakes any count in dev, mixed, with one kind the site does not know', () => {
    for (const n of [0, 1, 8, 30, 80])
      assert.equal(Object.values(mix(n)).reduce((s, x) => s + x, 0), n)
    assert.ok(mix(80).pi)
    assert.deepEqual(fake('claude:5, Pi:2,bad'), { claude: 5, pi: 2 })
  })
  it('picks the largest census cell that fits, and cuts the biggest kind past the smallest', () => {
    assert.equal(census([40, 20, 8, 8, 4], 215, 144, [12, 10, 8, 6], 4, 14).pitch, 12)
    const c = census([900, 10], 100, 60, [8, 6], 4, 14)
    assert.equal(c.pitch, 6)
    assert.ok(sheetH(c.shown, c.per, 6, 4, 14) <= 60)
    assert.equal(c.shown[1], 10)
    assert.ok(c.shown[0] < 900)
  })
  it('lays each kind out in its own rows, labels on the left, nothing overlapping', () => {
    const items = (k: string, from: number, n: number) => Array.from({ length: n }, (_, i) => ({ no: from + i, k }))
    const { place, labels } = sheet([
      {
        k: 'claude',
        items: items('claude', 1, 9),
      },
      {
        k: 'alma',
        items: items('alma', 10, 1),
      },
    ], {
      lw: 100,
      per: 4,
      px: 10,
      py: 10,
      w: 8,
      h: 8,
      gap: 4,
      min: 14,
    })
    assert.equal(place.size, 10)
    assert.deepEqual(labels.map(l => l.y), [0, 34])
    const seen = new Set([
      ...place.values(),
    ].map(p => `${p.x},${p.y}`))
    assert.equal(seen.size, 10)
    assert.ok([
      ...place.values(),
    ].every(p => p.x >= 100))
  })
})

describe('a cat, questioned', () => {
  it('gets its file as an asset of the house, never a threat', () => {
    assert.equal(catFile({ en: 'NIENIE', zh: '捏捏' }, 0, 3), 'ASSET 1 OF 3 · CAT · NIENIE 捏捏 · KEEPS THE HOUSE · THREAT: NONE')
    assert.equal(catFile({ en: 'TUANTUAN', zh: '团团' }, 2, 3), 'ASSET 3 OF 3 · CAT · TUANTUAN 团团 · KEEPS THE HOUSE · THREAT: NONE')
  })
})
