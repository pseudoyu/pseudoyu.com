import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { bookCall, codeAt, codeWord, dialled } from '../bookcode.js'

const records = [
  {
    no: 209,
    path: '/posts/newest',
    title: 'Newest',
    date: '2026-11-30',
  },
  {
    no: 12,
    path: '/posts/old',
    title: 'Old one',
    date: '2021-12-06',
  },
]
const calls = {
  today: {
    phrase: 'look for',
    triples: [
      { r: 12, p: 3, w: 4 },
      { r: 209, p: 1, w: 2 },
    ],
  },
  newest: {
    phrase: 'a person',
    triples: [
      { r: 209, p: 5, w: 6 },
      { r: 999, p: 1, w: 1 },
    ],
  },
}

describe('bookCall', () => {
  it('on a record\'s day in a later year, spells today\'s sentence and offers that record', () => {
    const c = bookCall(records, calls, '2026-12-06')
    assert.equal(c.r?.no, 12)
    assert.equal(c.top, 'BOOK CODE')
    assert.deepEqual(c.triples, calls.today.triples)
    assert.deepEqual(c.words.map(w => w.w), ['LOOK', 'FOR'])
    assert.equal(c.words[0].to, '/posts/old?bc=3.4')
    assert.equal(c.words[0].of, '12.3.4, R-012: Old one')
  })

  it('any other day, the newest record and its sentence; a word whose record is gone has no link', () => {
    const c = bookCall(records, calls, '2026-12-07')
    assert.equal(c.r?.no, 209)
    assert.deepEqual(c.words.map(w => w.w), ['A', 'PERSON'])
    assert.equal(c.words[1].to, undefined)
    assert.equal(c.words[1].of, '999.1.1')
  })

  it('with no sentence built, says nothing but still offers the record', () => {
    const c = bookCall(records, { today: null, newest: null }, '2026-12-07')
    assert.deepEqual(c.triples, [])
    assert.deepEqual(c.words, [])
    assert.equal(c.r?.no, 209)
  })
})

describe('the phones\' shared pieces', () => {
  it('says a piece every 700 ms after a 300 ms pause', () => {
    assert.deepEqual([1, 2, 3].map(codeAt), [300, 1000, 1700])
  })
  it('a dialled number reaches its record; 2020 the first; anything else nothing', () => {
    const all = [
      ...records,
      {
        no: 1,
        path: '/posts/first',
        title: 'First',
        date: '2020-01-01',
      },
    ]
    assert.equal(dialled(all, '12')?.path, '/posts/old')
    assert.equal(dialled(all, '012')?.path, '/posts/old')
    assert.equal(dialled(all, '2020')?.path, '/posts/first')
    assert.equal(dialled(all, '77'), undefined)
  })
  it('a word of a name links to its paragraph', () => {
    assert.deepEqual(codeWord('yu', { r: 209, p: 2, w: 7 }, records), { w: 'YU', to: '/posts/newest?bc=2.7', of: '209.2.7, R-209: Newest' })
  })
})
