import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { callsOf, codewords, CODEWORDS, recordDocs } from '../../../scripts/machine-data.js'
import { decode, paragraphsOf, plainProse } from '../cipher.js'
import { codename, digits, isNumber, issue, LOST, placeOf, PLACES, readOf, seenAt, short } from '../number.js'

describe('the visitor\'s Number', () => {
  const docs = recordDocs()

  it('says where and when: the page, the Tokyo hour, the Tokyo month and day', () => {
    // 06:00 UTC is 15:00 in Tokyo
    assert.equal(issue(142, '2026-12-06T06:00:00Z'), '142-15-1206')
    // 20:30 UTC on the 31st is already the 1st, 05:30, in Tokyo
    assert.equal(issue(0, '2026-12-31T20:30:00Z'), '000-05-0101')
    assert.ok(isNumber('404-23-0229'))
    assert.ok(!isNumber('4821'))
    assert.equal(short('142-15-1206'), '1206')
    assert.equal(digits('142-15-1206'), '142151206')
  })

  it('numbers a page by its record, its section, or 404', () => {
    const recs = docs.map(d => ({ path: d.path, no: d.no }))
    const r = recs[0]
    assert.equal(placeOf(r.path, recs), r.no)
    assert.equal(placeOf(`${r.path}/`, recs), r.no)
    assert.equal(placeOf('/', recs), 0)
    assert.equal(placeOf('/photos', recs), 907)
    assert.equal(placeOf('/daily/123', recs), 904)
    assert.equal(placeOf('/no/such/page', recs), LOST)
    // a record's number never takes a section's code
    assert.ok(recs.length < Math.min(...PLACES.map(([, c]) => c).filter(Boolean)))
  })

  it('lists only real words of the archive, each where the visitor can count to it', () => {
    const words = codewords(docs)
    assert.ok(words.length >= 100, `only ${words.length} words`)
    for (const [word, r, p, w] of words) {
      assert.ok(CODEWORDS.includes(word), word)
      assert.equal(decode(docs, [
        { r, p, w },
      ]), word, `${word} at ${r}.${p}.${w}`)
      assert.ok(plainProse(paragraphsOf(docs.find(d => d.no === r)!.body)[p - 1]), `${r}.${p} is not plain prose`)
    }
    assert.deepEqual(words.map(x => x[0]), [
      ...words.map(x => x[0]),
    ].sort())
  })

  it('reads every Number as three different words, the same three every time', () => {
    const words = codewords(docs)
    const places = [
      ...PLACES.map(([, c]) => c),
      LOST,
      ...docs.map(d => d.no),
    ]
    for (const place of places) {
      for (let h = 0; h < 24; h++) {
        for (const md of ['0101', '0229', '0704', '1231']) {
          const n = `${String(place).padStart(3, '0')}-${String(h).padStart(2, '0')}-${md}`
          const name = codename(n, words)
          assert.equal(name.length, 3)
          assert.equal(new Set(name.map(x => x.word)).size, 3, n)
          for (const x of name)
            assert.equal(decode(docs, [x.t]), x.word, n)
          assert.deepEqual(codename(n, words), name)
        }
      }
    }
  })

  it('names the place with its first word, the hour with its second, the day with its third, spread over the list', () => {
    const words = codewords(docs)
    const word = (n: string, k: number) => codename(n, words)[k].word
    const pad = (x: number, l: number) => String(x).padStart(l, '0')
    const places = [
      ...PLACES.map(([, c]) => c),
      LOST,
      ...docs.map(d => d.no),
    ]
    const days = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(5, 10).replace('-', ''))
    assert.ok(new Set(places.map(p => word(`${pad(p, 3)}-00-0101`, 0))).size >= Math.min(places.length, words.length) * 0.6)
    assert.ok(new Set(Array.from({ length: 24 }, (_, h) => word(`000-${pad(h, 2)}-0101`, 1))).size >= 20)
    assert.ok(new Set(days.map(d => word(`000-00-${d}`, 2))).size >= words.length * 0.75)
    // the same place gives the same first word, whatever the hour and day
    assert.equal(word('142-03-0101', 0), word('142-21-0704', 0))
  })

  it('gives line 4 its sentences out of the posts', () => {
    const c = callsOf(docs)
    for (const k of ['today', 'newest'] as const) {
      assert.ok(c[k], k)
      assert.equal(decode(docs, c[k]!.triples), c[k]!.phrase)
    }
  })

  it('reads the visitor from what this browser holds', () => {
    // 2026-12-06 16:00 in Tokyo
    const now = '2026-12-06T07:00:00Z'
    assert.equal(readOf('142-15-1206', { read: 3, finds: 0, level: 1 }, now), 'FIRST SEEN ON R-142 AT 2026-12-06 15:00 JST. 3 RECORDS READ. A PERSON OF INTEREST.')
    assert.equal(readOf('000-09-0101', { read: 1, finds: 1, level: 0 }, now), 'FIRST SEEN ON HOME AT 2026-01-01 09:00 JST. 1 RECORD READ. 1 ANOMALY FOUND. STILL IRRELEVANT.')
    assert.equal(readOf('404-23-0229', { read: 0, finds: 2, level: 0 }, now), 'FIRST SEEN ON AN IRRELEVANT ADDRESS AT 2024-02-29 23:00 JST. 0 RECORDS READ. 2 ANOMALIES FOUND. STILL IRRELEVANT.')
  })

  it('dates the first contact to the latest year it can have been', () => {
    const now = '2026-12-06T07:00:00Z'
    // later today, or later this year, can only have been last year
    assert.equal(seenAt('000-17-1206', now), '2025-12-06 17:00 JST')
    assert.equal(seenAt('000-09-1231', now), '2025-12-31 09:00 JST')
    assert.equal(seenAt('000-16-1206', now), '2026-12-06 16:00 JST')
    // on New Year's morning in Tokyo, while it is still the 31st in UTC
    assert.equal(seenAt('000-08-0101', '2026-12-31T23:30:00Z'), '2027-01-01 08:00 JST')
  })
})
