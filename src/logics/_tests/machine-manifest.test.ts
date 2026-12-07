import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { manifest } from '../../../scripts/machine-manifest.js'

function rec(no: number) {
  return {
    no,
    date: `2020-04-${String(no).padStart(2, '0')}`,
    path: `/posts/r${no}`,
    title: `Record ${no}`,
    topics: ['weekly'],
    description: 'not for the app',
  }
}

describe('manifest', () => {
  // records.json lists newest first; the app reads the count, the first day and the five newest
  const records = [8, 7, 6, 5, 4, 3, 2, 1].map(rec)

  it('gives the app the count, R-001\'s day and the five newest records, newest first', () => {
    assert.deepEqual(manifest(records), {
      v: 1,
      minApp: '0.1.0',
      records: 8,
      first: '2020-04-01',
      latest: [8, 7, 6, 5, 4].map(no => ({
        no,
        date: `2020-04-0${no}`,
        path: `/posts/r${no}`,
        title: `Record ${no}`,
      })),
    })
  })

  it('does not depend on the order it is given', () => {
    assert.deepEqual(manifest([...records].reverse()), manifest(records))
  })

  it('is whole with fewer than five records', () => {
    const m = manifest([
      rec(2),
      rec(1),
    ])
    assert.equal(m.latest.length, 2)
    assert.equal(m.first, '2020-04-01')
  })
})
