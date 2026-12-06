import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { nextStop } from '../focus.js'

describe('focus', () => {
  const stops = ['input', 'prev', 'next', 'close']
  it('goes round a dialog\'s stops, Tab forward and Shift+Tab back', () => {
    assert.equal(nextStop(stops, 'input'), 'prev')
    assert.equal(nextStop(stops, 'close'), 'input')
    assert.equal(nextStop(stops, 'input', true), 'close')
    assert.equal(nextStop(stops, 'next', true), 'prev')
  })
  it('from outside the stops, Tab takes the first and Shift+Tab the last', () => {
    assert.equal(nextStop(stops, null), 'input')
    assert.equal(nextStop(stops, 'page', true), 'close')
  })
  it('has nowhere to go with no stops', () => {
    assert.equal(nextStop([], null), undefined)
  })
})
