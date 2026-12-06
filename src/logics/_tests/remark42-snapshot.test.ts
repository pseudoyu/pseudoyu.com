import type { SnapshotComment } from '../../../scripts/remark42-snapshot.js'
import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { commentHash, compareSnapshots, snapshotOf } from '../../../scripts/remark42-snapshot.js'

const base: SnapshotComment = {
  id: 'c1',
  pid: '',
  text: '<p>hi</p>',
  user: { id: 'github_x' },
  locator: { url: 'https://www.pseudoyu.com/zh/a/' },
  score: 2,
  time: '2025-03-18T06:33:32.95676737-05:00',
}

// the comment server sits behind a new proxy: these hashes prove the proxy changed no comment
describe('remark42 snapshot', () => {
  it('hashes the same comment the same way, and differently when any watched field changes', () => {
    const h = commentHash(base)
    assert.equal(commentHash({ ...base }), h)
    assert.match(h, /^[0-9a-f]{64}$/)
    const changed: Partial<SnapshotComment>[] = [
      { id: 'c2' },
      { pid: 'c0' },
      { text: '<p>hi!</p>' },
      {
        user: { id: 'github_y' },
      },
      {
        locator: { url: 'https://www.pseudoyu.com/zh/b/' },
      },
      { score: 3 },
      { time: '2025-03-18T06:33:33Z' },
      { pin: true },
      { delete: true },
    ]
    for (const change of changed) {
      assert.notEqual(commentHash({
        ...base,
        ...change,
      }), h, JSON.stringify(change))
    }
  })

  it('treats a missing pin or delete like false, as the API omits them', () => {
    assert.equal(commentHash({ ...base, pin: false, delete: false }), commentHash(base))
  })

  it('counts threads and comments, and finds every added, removed and changed comment', () => {
    const before = snapshotOf([
      {
        url: 'u1',
        comments: [
          base,
          { ...base, id: 'c2', pid: 'c1' },
        ],
      },
      { url: 'u2', comments: [] },
    ])
    assert.equal(before.threads, 2)
    assert.equal(before.comments, 2)
    assert.deepEqual(compareSnapshots(before, before), {
      same: true,
      added: [],
      removed: [],
      changed: [],
    })

    const after = snapshotOf([
      {
        url: 'u1',
        comments: [
          { ...base, score: 9 },
          { ...base, id: 'c3' },
        ],
      },
      { url: 'u2', comments: [] },
    ])
    assert.deepEqual(compareSnapshots(before, after), {
      same: false,
      added: ['c3'],
      removed: ['c2'],
      changed: ['c1'],
    })
  })
})
