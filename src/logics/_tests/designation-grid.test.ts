import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { gridCells } from '../designation-grid.js'

const key = (cells: [number, number][]) => cells.map(c => c.join(',')).sort().join(' ')

describe('gridCells', () => {
  it('draws the same picture for a number every time', () => {
    assert.deepEqual(gridCells('088-17-6284'), gridCells('088-17-6284'))
  })

  it('draws different pictures for different numbers', () => {
    const numbers = [
      '088-17-6284',
      '088-17-6285',
      '512-90-0031',
      '000-00-0000',
      '999-99-9999',
      '417-03-2266',
    ]
    assert.equal(new Set(numbers.map(n => key(gridCells(n)))).size, numbers.length)
  })

  it('is a 5×5 face, mirrored left to right, never empty', () => {
    for (let i = 0; i < 500; i++) {
      const designation = String(i * 7919 % 1e9).padStart(9, '0').replace(/(\d{3})(\d{2})(\d{4})/, '$1-$2-$3')
      const cells = gridCells(designation)
      assert.ok(cells.length > 0, designation)
      const set = new Set(cells.map(c => c.join(',')))
      for (const [x, y] of cells) {
        assert.ok(x >= 0 && x < 5 && y >= 0 && y < 5)
        assert.ok(set.has(`${4 - x},${y}`), `${designation} not mirrored at ${x},${y}`)
      }
    }
  })
})
