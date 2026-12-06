import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { CELL, GRID, PIECES, ROOM_IDS, STAND, X0, Y0 } from '../house-grid.js'
import { passable, roomOf, route, standOf } from '../house-walk.js'
import { PX } from '../house.js'

describe('the walk grid', () => {
  it('reaches every room\'s standing cell from the entry', () => {
    for (const id of ROOM_IDS)
      assert.ok(route(standOf('genkan'), standOf(id)).length, `no way to ${id}`)
  })

  it('stands the admin on floor, in its room where the room has floor', () => {
    for (const id of ROOM_IDS) {
      assert.ok(passable(STAND[id]), id)
      // the closet is all shelf: it is stood in front of
      if (id !== 'closet')
        assert.equal(roomOf(STAND[id]), id)
    }
  })

  it('walks only floor and doorways, a cell at a time, between any two rooms', () => {
    for (const a of ROOM_IDS) {
      for (const b of ROOM_IDS) {
        const p = route(standOf(a), standOf(b))
        assert.deepEqual(p[0], standOf(a))
        assert.deepEqual(p.at(-1), standOf(b))
        p.forEach((c, i) => {
          assert.ok(passable(c), `${a} → ${b} crosses ${GRID[c[1]][c[0]]} at ${c}`)
          if (i)
            assert.equal(Math.abs(c[0] - p[i - 1][0]) + Math.abs(c[1] - p[i - 1][1]), 1)
        })
      }
    }
  })

  it('never walks through a wall from one room to the next', () => {
    // the toilet and bedroom A share a wall: the way round is through the hall, not across
    const p = route(standOf('toilet'), standOf('bedA'))
    assert.ok(p.some(c => roomOf(c) === 'hall'))
  })

  it('lies on plan.png within a cell, by three pieces measured on the picture', () => {
    // picture pixels [left, top, right, bottom], read off public/assets/house/plan.png
    const seen: Record<string, number[]> = {
      tub: [227, 121, 287, 166],
      counter: [177, 229, 287, 263],
      bed: [8, 178, 112, 245],
    }
    for (const [id, want] of Object.entries(seen)) {
      const mark = Object.keys(PIECES).find(k => PIECES[k].id === id)!
      const cells = GRID.flatMap((row, r) => [...row].map((k, c) => k === mark
        ? [c, r]
        : null).filter(Boolean)) as number[][]
      const px = (cm: number, o: number) => o + cm * PX.cm
      const got = [
        px(X0 + Math.min(...cells.map(c => c[0])) * CELL, PX.x),
        px(Y0 + Math.min(...cells.map(c => c[1])) * CELL, PX.y),
        px(X0 + (Math.max(...cells.map(c => c[0])) + 1) * CELL, PX.x),
        px(Y0 + (Math.max(...cells.map(c => c[1])) + 1) * CELL, PX.y),
      ]
      got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) <= CELL * PX.cm, `${id} edge ${i}: ${v} against ${want[i]}`))
    }
  })
})
