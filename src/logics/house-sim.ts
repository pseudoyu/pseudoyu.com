// /house as one of the Machine's simulations: the plan is a board, the admin a unit that moves up to RANGE cells a
// turn and uses a skill on a piece of furniture beside it. The rules only, pure, so the tests can play them;
// HousePlan.vue draws and paces them. Nothing here reads the clock or where Yu is: every run starts at the entry
import type { Cell } from './house-walk'
import { GRID, PIECES } from './house-grid'
import { passable, route } from './house-walk'

/** How far the unit moves in a turn, in cells (20 cm each) */
export const RANGE = 6
/** The unit's energy: a skill costs one, REST fills it */
export const ENERGY = 5

/** What the unit can do to each piece, and what it adds to the run's tally */
export const SKILLS: Record<string, { skill: string, stat: string }> = {
  counter: { skill: 'BREW', stat: 'FOCUS' },
  desk: { skill: 'COMPILE', stat: 'BUILDS' },
  bed: { skill: 'REST', stat: 'ENERGY' },
  washer: { skill: 'SPIN', stat: 'CLEAN' },
  // Bear sits on the sofa
  sofa: { skill: 'HUG', stat: 'CALM' },
}

/** What the Machine calls each piece when it scans it */
export const KINDS: Record<string, string> = {
  closet: 'STORAGE',
  counter: 'KITCHEN COUNTER',
  wc: 'FIXTURE',
  basin: 'FIXTURE',
  tub: 'FIXTURE',
  sofa: 'SEATING · ASSET ON IT',
  bed: 'BED',
  desk: 'WORKSTATION',
  aeron: 'CHAIR',
  table: 'TABLE',
  fridge: 'APPLIANCE',
  washer: 'APPLIANCE',
  rack: 'STORAGE',
  vac: 'APPLIANCE',
  hifi: 'AUDIO',
  basket: 'STORAGE',
  cshelf: 'STORAGE',
  litter: 'THE CAT\'S',
  feeder: 'THE CAT\'S',
  fountain: 'THE CAT\'S',
}

const key = ([c, r]: Cell) => `${c},${r}`
const STEPS: Cell[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]

/** The cells the unit can move to this turn, each with its number of steps (doorways pass, walls and furniture don't) */
export function reach(from: Cell, max = RANGE) {
  const out = new Map<string, { cell: Cell, steps: number }>([
    [
      key(from),
      { cell: from, steps: 0 },
    ],
  ])
  let edge = [from]
  for (let s = 1; s <= max; s++) {
    const next: Cell[] = []
    for (const [c, r] of edge) {
      for (const [dc, dr] of STEPS) {
        const n: Cell = [c + dc, r + dr]
        if (passable(n) && !out.has(key(n))) {
          out.set(key(n), { cell: n, steps: s })
          next.push(n)
        }
      }
    }
    edge = next
  }
  return out
}

/** The pieces of furniture beside a cell, four ways */
export function beside([c, r]: Cell) {
  const ids = STEPS.map(([dc, dr]) => PIECES[GRID[r + dr]?.[c + dc]]?.id).filter((id): id is string => !!id)
  return [
    ...new Set(ids),
  ]
}

/** The floor cells beside a piece, where the unit stands to use it */
export function fronts(id: string): Cell[] {
  const letter = Object.keys(PIECES).find(k => PIECES[k].id === id)
  const out = new Map<string, Cell>()
  GRID.forEach((row, r) => [...row].forEach((k, c) => {
    if (k !== letter)
      return
    for (const [dc, dr] of STEPS) {
      const n: Cell = [c + dc, r + dr]
      if (passable(n))
        out.set(key(n), n)
    }
  }))
  return [
    ...out.values(),
  ]
}

export interface Run {
  /** the turn being played, from 1 */
  turn: number
  energy: number
  /** the turn each piece was last used on */
  used: Record<string, number>
  /** the tally: FOCUS, BUILDS, CLEAN, CALM, and how often it rested */
  stats: Record<string, number>
}
export function newRun(): Run {
  return {
    turn: 1,
    energy: ENERGY,
    used: {},
    stats: {},
  }
}

/**
 * The unit's next move by one plain rule: the piece used longest ago (never used first, then the nearest), or the bed
 * when it is nearly out of energy. `to` is the front of that piece when it is within RANGE, else as far along the way
 * as RANGE goes; `arrives` says which
 */
export function nextMove(from: Cell, run: Run) {
  const options = Object.keys(SKILLS).flatMap((id) => {
    const way = fronts(id).map(f => route(from, f)).filter(p => p.length).sort((a, b) => a.length - b.length)[0]
    return way
      ? [
          { id, way },
        ]
      : []
  })
  const tired = run.energy <= 1
  options.sort((a, b) => Number(tired && b.id === 'bed') - Number(tired && a.id === 'bed')
    || (run.used[a.id] ?? 0) - (run.used[b.id] ?? 0)
    || a.way.length - b.way.length
    || a.id.localeCompare(b.id))
  const pick = options[0]
  if (!pick)
    return undefined
  const arrives = pick.way.length - 1 <= RANGE
  return {
    target: pick.id,
    way: pick.way.slice(0, RANGE + 1),
    arrives,
  }
}

/** Uses a piece's skill: the tally goes up, the unit spends one energy (REST fills it), the turn moves on */
export function useSkill(run: Run, id: string) {
  const s = SKILLS[id]
  run.used[id] = run.turn
  run.stats[s.stat] = (run.stats[s.stat] ?? 0) + 1
  run.energy = id === 'bed'
    ? ENERGY
    : Math.max(0, run.energy - 1)
  run.turn++
  return id === 'bed'
    ? `ENERGY ${ENERGY}/${ENERGY}`
    : `+1 ${s.stat}`
}

/** A turn spent moving only, or waiting */
export function pass(run: Run) {
  run.turn++
}

/** How long since a piece was used, as the forecast says it */
export function idleFor(run: Run, id: string) {
  const t = run.used[id]
  return t
    ? `${run.turn - t} TURNS`
    : 'NEVER'
}
