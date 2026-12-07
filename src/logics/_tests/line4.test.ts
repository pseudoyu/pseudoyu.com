import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { mayRing, pageOf } from '../line4.js'

describe('line 4 rings by itself only where it is, after a touch, in front', () => {
  const both = new Set(['/', '/chat'])
  it('rings on home and the payphone once touched there, in front and quiet', () => {
    assert.equal(mayRing('/', both, true, true), true)
    assert.equal(mayRing('/chat', both, true, true), true)
    assert.equal(mayRing('/chat/', both, true, true), true)
  })
  it('never before a click or key on that page, even after one elsewhere', () => {
    assert.equal(mayRing('/', new Set(), true, true), false)
    assert.equal(mayRing('/', new Set(['/chat', '/posts']), true, true), false)
    assert.equal(mayRing('/chat', new Set(['/']), true, true), false)
  })
  it('never on another page, in the background, or while the visitor is moving', () => {
    assert.equal(mayRing('/posts', new Set(['/posts', '/']), true, true), false)
    assert.equal(mayRing('/', both, false, true), false)
    assert.equal(mayRing('/', both, true, false), false)
  })
  it('a trailing slash is the same page; home stays home', () => {
    assert.equal(pageOf('/chat/'), '/chat')
    assert.equal(pageOf('/'), '/')
  })
})
