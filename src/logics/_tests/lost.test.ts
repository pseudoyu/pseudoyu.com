import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { likelyMeant } from '../lost.js'

function rec(no: number, slug: string, title: string) {
  return {
    path: `/posts/${slug}`,
    title,
    date: '2024-01-01',
    type: 'blog',
    no,
  }
}
const RECORDS = [
  rec(40, 'learn_solidity_from_scratch_basic', 'Learn Solidity from scratch: basics'),
  rec(30, 'deploy_your_blog_using_hugo', 'Deploy your blog using Hugo'),
  rec(20, 'golang_120_language_changes', 'Go 1.20 language changes'),
  rec(12, 'weekly_review_12', 'Weekly review #12'),
  rec(11, 'weekly_review_11', 'Weekly review #11'),
  rec(10, 'weekly_review_10', 'Weekly review #10'),
]

describe('likelyMeant', () => {
  it('gives a clear match most of the share, in order, summing to 1', () => {
    const m = likelyMeant('/posts/solidity', RECORDS)
    assert.equal(m[0].record.no, 40)
    assert.ok(m[0].p > 0.8, `leader ${m[0].p}`)
    assert.ok(m[0].p > m[1].p && m[1].p >= m[2].p)
    assert.ok(Math.abs(m.reduce((a, x) => a + x.p, 0) - 1) < 1e-9)
  })

  it('ignores the section prefix and a dated path\'s date', () => {
    assert.equal(likelyMeant('/zh/2022/05/25/hugo-blog', RECORDS)[0].record.no, 30)
  })

  it('parts an exact tie by the newer record instead of splitting it evenly', () => {
    const m = likelyMeant('/posts/weekly_review', RECORDS)
    assert.equal(m[0].record.no, 12)
    assert.ok(m[0].p > m[1].p && m[1].p > m[2].p)
  })
})
