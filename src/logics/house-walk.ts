// How the admin gets about /house: cell to cell on the walk grid (house-grid.ts), four ways, through doorways only
import { CELL, GRID, PIECES, ROOM, ROOM_IDS, STAND, X0, Y0 } from './house-grid'

export type Cell = [number, number]

export const passable = ([c, r]: Cell) => GRID[r]?.[c] === '.' || GRID[r]?.[c] === '+'
/** The piece of furniture standing on a cell, or null */
export const pieceOn = ([c, r]: Cell) => PIECES[GRID[r]?.[c]]?.id ?? null
/** The room a cell is in; null on the corridor outside and in the walls */
export function roomOf([c, r]: Cell) {
  const k = ROOM[r]?.[c]
  return k && k !== ' ' && k !== '~'
    ? ROOM_IDS[Number.parseInt(k, 36)]
    : null
}
export const standOf = (room: string): Cell => STAND[room] ?? STAND.genkan
/** A cell's middle in the plan's cm */
export const cmOf = ([c, r]: Cell): Cell => [X0 + c * CELL + CELL / 2, Y0 + r * CELL + CELL / 2]
export function cellAt([x, y]: number[]): Cell {
  return [
    Math.floor((x - X0) / CELL),
    Math.floor((y - Y0) / CELL),
  ]
}

const STEPS: Cell[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]

/**
 * The cells from `a` to `b`, both included, by A*; empty when there is no way. Each turn costs a little, so of the
 * shortest ways it takes the one with the fewest corners
 */
export function route(a: Cell, b: Cell): Cell[] {
  if (!passable(a) || !passable(b))
    return []
  const key = (c: number, r: number, d: number) => (r * 64 + c) * 5 + d
  const h = (c: number, r: number) => Math.abs(c - b[0]) + Math.abs(r - b[1])
  const cost = new Map<number, number>([
    [
      key(a[0], a[1], 4),
      0,
    ],
  ])
  const back = new Map<number, number>()
  // a small binary heap of [f, state]
  const open: [number, number][] = [
    [
      h(a[0], a[1]),
      key(a[0], a[1], 4),
    ],
  ]
  const push = (n: [number, number]) => {
    open.push(n)
    for (let i = open.length - 1; i > 0;) {
      const p = (i - 1) >> 1
      if (open[p][0] <= open[i][0])
        break;
      [open[p], open[i]] = [open[i], open[p]]
      i = p
    }
  }
  const pop = () => {
    const top = open[0]
    const last = open.pop()!
    if (open.length) {
      open[0] = last
      for (let i = 0; ;) {
        const l = i * 2 + 1
        const r = l + 1
        let m = i
        if (l < open.length && open[l][0] < open[m][0])
          m = l
        if (r < open.length && open[r][0] < open[m][0])
          m = r
        if (m === i)
          break;
        [open[m], open[i]] = [open[i], open[m]]
        i = m
      }
    }
    return top
  }
  while (open.length) {
    const [, s] = pop()
    const d = s % 5
    const c = ((s - d) / 5) % 64
    const r = Math.floor((s - d) / 5 / 64)
    if (c === b[0] && r === b[1]) {
      const out: Cell[] = []
      for (let t: number | undefined = s; t !== undefined; t = back.get(t)) {
        const q = (t - (t % 5)) / 5
        out.unshift([
          q % 64,
          Math.floor(q / 64),
        ])
      }
      return out
    }
    const g = cost.get(s)!
    STEPS.forEach(([dc, dr], nd) => {
      const n: Cell = [c + dc, r + dr]
      if (!passable(n))
        return
      const ns = key(n[0], n[1], nd)
      const ng = g + 1 + (d !== 4 && d !== nd
        ? 0.01
        : 0)
      if (ng < (cost.get(ns) ?? Infinity)) {
        cost.set(ns, ng)
        back.set(ns, s)
        push([ng + h(n[0], n[1]), ns])
      }
    })
  }
  return []
}

/** Which way a step from `a` to `b` faces */
export function facing(a: Cell, b: Cell): 'down' | 'up' | 'left' | 'right' {
  if (b[0] > a[0])
    return 'right'
  if (b[0] < a[0])
    return 'left'
  return b[1] < a[1]
    ? 'up'
    : 'down'
}
