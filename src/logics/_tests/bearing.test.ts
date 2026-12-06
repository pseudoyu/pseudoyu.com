import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { clockOf, FINDS } from '../finds-list.js'

describe('the hint\'s bearing', () => {
  it('points the hour hand from the middle of the screen, y down', () => {
    assert.equal(clockOf(0, -300), 'TWELVE O\'CLOCK · 300 PX')
    assert.equal(clockOf(300, 0), 'THREE O\'CLOCK · 300 PX')
    assert.equal(clockOf(0, 300), 'SIX O\'CLOCK · 300 PX')
    assert.equal(clockOf(-300, 0), 'NINE O\'CLOCK · 300 PX')
    // 60 degrees past twelve is two o'clock
    assert.equal(clockOf(260, -150), 'TWO O\'CLOCK · 300 PX')
    // just left of twelve rounds to twelve, not to zero
    assert.equal(clockOf(-10, -1000), 'TWELVE O\'CLOCK · 1,000 PX')
  })

  it('tells the excerpt by the tag a selection gives, in under 80 characters', () => {
    const f = FINDS.find(x => x.id === 'excerpt')!
    assert.ok(f.hint.every(h => h.length < 80 && /BOOK CODE|RECORD, PARAGRAPH, WORD/.test(h)), f.hint.join(' / '))
  })
})
