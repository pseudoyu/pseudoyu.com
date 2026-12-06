import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { DEFAULT_UI, pickUi } from '../comments-flag.js'

describe('pickUi', () => {
  it('gives the site\'s own comments to everyone who never asked', () => {
    assert.equal(DEFAULT_UI, 'machine')
    assert.deepEqual(pickUi(undefined, null), { ui: 'machine', remember: null })
  })

  it('takes ?comments=machine and remembers it, so the next page keeps it without the query', () => {
    assert.deepEqual(pickUi('machine', null), { ui: 'machine', remember: 'machine' })
    assert.deepEqual(pickUi(undefined, 'machine'), { ui: 'machine', remember: null })
  })

  it('lets ?comments=remark42 take a remembered choice back', () => {
    assert.deepEqual(pickUi('remark42', 'machine'), { ui: 'remark42', remember: 'remark42' })
  })

  it('ignores values it does not know, in the query or in storage', () => {
    assert.deepEqual(pickUi('fancy', 'machine'), { ui: 'machine', remember: null })
    assert.deepEqual(pickUi(['machine', 'remark42'], null), { ui: 'machine', remember: null })
    assert.deepEqual(pickUi(undefined, 'garbage'), { ui: 'machine', remember: null })
  })
})
