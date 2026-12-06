import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { GRID, PIECES } from '../house-grid.js'
import { beside, ENERGY, fronts, newRun, nextMove, pass, RANGE, reach, SKILLS, useSkill } from '../house-sim.js'
import { passable, route, standOf } from '../house-walk.js'

describe('the simulation', () => {
  it('moves at most RANGE steps, over floor and doorways only', () => {
    const r = reach(standOf('genkan'))
    assert.ok(r.size > 1)
    for (const { cell, steps } of r.values()) {
      assert.ok(passable(cell), `${cell} is ${GRID[cell[1]][cell[0]]}`)
      assert.ok(steps <= RANGE)
      assert.ok(route(standOf('genkan'), cell).length - 1 <= steps)
    }
  })

  it('can reach the front of every piece with a skill from the entry', () => {
    for (const id of Object.keys(SKILLS)) {
      assert.ok(Object.values(PIECES).some(p => p.id === id), `${id} is not in the plan`)
      const f = fronts(id)
      assert.ok(f.length, `${id} has no front`)
      assert.ok(f.some(c => route(standOf('genkan'), c).length), `no way to ${id}`)
      for (const c of f)
        assert.ok(beside(c).includes(id))
    }
  })

  it('plays every piece before any twice (the bed aside, when tired), and ends beside its target when it gets there', () => {
    const run = newRun()
    let at = standOf('genkan')
    const order: string[] = []
    for (let i = 0; i < 60 && new Set(order).size < Object.keys(SKILLS).length; i++) {
      const m = nextMove(at, run)!
      assert.ok(m.way.length - 1 <= RANGE)
      at = m.way.at(-1)!
      if (m.arrives) {
        assert.ok(beside(at).includes(m.target))
        useSkill(run, m.target)
        order.push(m.target)
      }
      else {
        pass(run)
      }
    }
    assert.deepEqual([
      ...new Set(order),
    ].sort(), Object.keys(SKILLS).sort())
    const others = order.filter(id => id !== 'bed')
    assert.equal(new Set(others).size, others.length, order.join(' '))
  })

  it('goes to bed when nearly out of energy, and resting fills it', () => {
    const run = newRun()
    run.energy = 1
    run.used.bed = 1
    run.turn = 9
    assert.equal(nextMove(standOf('living'), run)!.target, 'bed')
    assert.equal(useSkill(run, 'bed'), `ENERGY ${ENERGY}/${ENERGY}`)
    assert.equal(run.energy, ENERGY)
  })

  it('plays the same way every time: no dice', () => {
    const a = nextMove(standOf('genkan'), newRun())
    const b = nextMove(standOf('genkan'), newRun())
    assert.deepEqual(a, b)
  })
})
