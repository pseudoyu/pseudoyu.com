import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { framed } from '../boxes.js'

// to a tenth of a percent: the crop's shares are not exact in floating point
const r = (n: number) => Math.round(n * 10) / 10

describe('the boxes on a print', () => {
  const box = { x: 40, y: 16, w: 32, h: 84 }

  it('stay where they were placed when the frame shows the whole image', () => {
    assert.deepEqual(framed([box], 1.5), [box])
  })

  it('move with a square crop of a 3:2 print: the middle two thirds of its width', () => {
    const [b] = framed([box], 1.5, 1)
    assert.deepEqual([
      r(b.x),
      r(b.y),
      r(b.w),
      r(b.h),
    ], [35, 16, 48, 84])
  })

  it('drop a box the crop cuts mostly off, keep one it only trims', () => {
    // a person at the right edge of a 3:2 print: a square crop keeps a quarter of them
    assert.deepEqual(framed([
      { x: 78, y: 21, w: 22, h: 79 },
    ], 1.5, 1), [])
    // a portrait print cropped square: the lower third of the box goes, the rest stays, clipped at the edge
    const [b] = framed([
      { x: 60, y: 56, w: 18, h: 36 },
    ], 2 / 3, 1)
    assert.deepEqual([
      r(b.x),
      r(b.y),
      r(b.y + b.h),
    ], [60, 59, 100])
  })

  it('keep the label and how it sits', () => {
    const [b] = framed([
      {
        x: 47,
        y: 14,
        w: 23,
        h: 48,
        label: 'ASSET · CAT',
        in: true,
      },
    ], 16 / 9, 1)
    assert.equal(b.label, 'ASSET · CAT')
    assert.equal(b.in, true)
  })

  it('give nothing for a print with none', () => {
    assert.deepEqual(framed(undefined, 1.5, 1), [])
  })
})
