import type { R42Comment, R42Node } from '../remark42.js'
import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { failure, flatten, initials, provider, stamp, subjects, voteRefusal } from '../comments-thread.js'
import { RequestError, Unauthorized } from '../remark42.js'

// when each record was written: in this order
const WRITTEN = [
  'a',
  'b',
  'c',
  'd',
  'e',
  'old',
  'new',
  'gone',
  'kept',
  'reply',
  'gone-parent',
  'gone-child',
]
function node(id: string, name: string, replies: R42Node[] = [], extra: Partial<R42Comment> = {}): R42Node {
  return {
    comment: {
      id,
      pid: '',
      text: `<p>${id}</p>`,
      user: {
        id: `github_${name}`,
        name,
        picture: '',
        admin: false,
      },
      locator: { site: 'pseudoyu.com', url: 'https://www.pseudoyu.com/a/' },
      score: 0,
      time: new Date(Date.UTC(2025, 2, 18, 0, WRITTEN.indexOf(id))).toISOString(),
      ...extra,
    },
    replies,
  }
}

describe('flatten', () => {
  it('lays the tree out in order with each reply\'s depth and the record it answers', () => {
    const rows = flatten([
      node('a', 'Ann', [
        node('b', 'Bo', [
          node('c', 'Cy'),
        ]),
      ]),
      node('d', 'Di'),
    ])
    assert.deepEqual(rows.map(r => [
      r.comment.id,
      r.depth,
      r.n,
      r.parent?.n ?? null,
    ]), [
      ['a', 0, 1, null],
      ['b', 1, 2, 1],
      ['c', 2, 3, 2],
      ['d', 0, 4, null],
    ])
  })

  it('stops indenting at three levels and names whom a deeper reply answers', () => {
    const rows = flatten([
      node('a', 'Ann', [
        node('b', 'Bo', [
          node('c', 'Cy', [
            node('d', 'Di', [
              node('e', 'Ed'),
            ]),
          ]),
        ]),
      ]),
    ])
    assert.deepEqual(rows.map(r => r.depth), [0, 1, 2, 3, 3])
    assert.deepEqual(rows.map(r => r.capped), [false, false, false, false, true])
    assert.deepEqual(rows[4].parent, { n: 4, name: 'Di' })
  })

  it('numbers records by when they were written, whatever order the thread is shown in', () => {
    const older = node('old', 'Ann')
    const newer = node('new', 'Bo')
    const rows = flatten([newer, older])
    assert.deepEqual(rows.map(r => [r.comment.id, r.n]), [
      ['new', 2],
      ['old', 1],
    ])
  })

  it('drops a deleted comment nobody answered and keeps one that still has replies, as a placeholder', () => {
    const rows = flatten([
      node('gone', 'Ann', [], { delete: true, text: '' }),
      node('kept', 'Bo', [
        node('reply', 'Cy'),
      ], { delete: true, text: '' }),
      node('gone-parent', 'Di', [
        node('gone-child', 'Ed', [], { delete: true }),
      ], { delete: true }),
    ])
    assert.deepEqual(rows.map(r => r.comment.id), ['kept', 'reply'])
    assert.equal(subjects(rows), 1)
  })
})

describe('row helpers', () => {
  it('names where a person signed in from by their id', () => {
    assert.equal(provider('github_1cb8'), 'GITHUB')
    assert.equal(provider('twitter_0706'), 'X')
    assert.equal(provider('anonymous_ab'), 'ANON')
    assert.equal(provider('cusdis_x'), 'CUSDIS')
  })

  it('writes times on Tokyo\'s clock to the minute', () => {
    assert.equal(stamp('2025-03-18T06:33:32.95676737-05:00'), '2025-03-18 20:33 JST')
  })

  it('takes two letters for a name\'s box, or one character of a CJK name', () => {
    assert.equal(initials('Yu Zhang'), 'YZ')
    assert.equal(initials('pseudoyu'), 'PS')
    assert.equal(initials('贝可考拉'), '贝')
    assert.equal(initials('  '), '?')
  })
})

describe('voteRefusal', () => {
  it('lets a signed-in reader vote on someone else', () => {
    assert.equal(voteRefusal('github_a', 'github_b', false), undefined)
  })

  it('refuses your own comment', () => {
    assert.equal(voteRefusal('github_a', 'github_a', true), 'YOUR OWN RECORD')
  })

  it('refuses anonymous readers while the site turns anonymous votes off, as Remark42 would', () => {
    assert.equal(voteRefusal('anonymous_x', 'github_b', false), 'IDENTIFY WITH A PROVIDER TO VOTE')
    assert.equal(voteRefusal('anonymous_x', 'github_b', true), undefined)
  })

  it('says nothing to someone signed out: voting asks them to identify', () => {
    assert.equal(voteRefusal(undefined, 'github_b', false), undefined)
  })
})

describe('failure', () => {
  it('names the action and what Remark42 answered', () => {
    assert.equal(failure('VOTE', new RequestError(403, 'no')), 'VOTE REFUSED · 403')
    assert.equal(failure('VOTE', new Unauthorized('Signed out')), 'VOTE FAILED · SIGNED OUT')
    assert.equal(failure('PIN', new TypeError('Failed to fetch')), 'PIN FAILED · NO SIGNAL')
  })
})
