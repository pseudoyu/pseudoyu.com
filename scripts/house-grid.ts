// Writes src/logics/house-grid.ts: heyanpo's floor plan (its src/data/plan.json, in cm) as the grid the admin walks on
// /house. A cell is 20 cm, 10 pixels of public/assets/house/plan.png (2 cm a pixel, the plan's 0,0 at pixel 6,40), so the
// grid lies on the picture. Only the plan's data is read; how it is turned into cells is this file's own.
//   npx tsx scripts/house-grid.ts [path/to/plan.json]
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

type Rect = [number, number, number, number]
interface Plan {
  size: { w: number, h: number }
  rooms: { id: string, poly: number[][] }[]
  walls: Rect[]
  openings: Rect[]
  windows: { rect: Rect, sill: number }[]
  fixtures: { id: string, rect: Rect }[]
  catalog: Record<string, { w: number, d: number, quiet?: boolean, under?: string }>
  layout: { id: string, k: string, x: number, y: number, r: number }[]
}

const src = process.argv[2] ?? join(homedir(), 'Developer/lyratech/heyanpo-3dcalm/src/data/plan.json')
const plan: Plan = JSON.parse(readFileSync(src, 'utf8'))

const CELL = 20
// one row of the building's corridor above the flat: the front door and the storage room's door both open onto it
const X0 = 0
const Y0 = -40
const right = Math.max(...plan.rooms.flatMap(r => r.poly.map(p => p[0])))
const bottom = Math.max(...plan.rooms.flatMap(r => r.poly.map(p => p[1])))
const COLS = Math.ceil((right - X0) / CELL)
const ROWS = Math.ceil((bottom - Y0) / CELL)

function inPoly(x: number, y: number, poly: number[][]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi)
      inside = !inside
  }
  return inside
}
const overlaps = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

// a piece's floor rect: turned a quarter, its width and depth swap
function frame(it: Plan['layout'][number]): Rect {
  const t = plan.catalog[it.k]
  const turned = it.r % 180 !== 0
  const w = turned
    ? t.d
    : t.w
  const h = turned
    ? t.w
    : t.d
  return [it.x, it.y, it.x + w, it.y + h]
}
// a gap in a wall: a doorway, or a window down to the floor
const gaps = [
  ...plan.openings,
  ...plan.windows.filter(w => w.sill === 0).map(w => w.rect),
]
// what stands on the floor; the power strip is too small to stand in the way and the bin lives under its rack
const pieces: { id: string, rect: Rect }[] = [
  ...plan.fixtures.map(f => ({
    id: f.id === 'toilet'
      ? 'wc'
      : f.id,
    rect: f.rect,
  })),
  ...plan.layout.filter(it => !plan.catalog[it.k].quiet && !plan.catalog[it.k].under).map(it => ({
    id: it.id,
    rect: frame(it),
  })),
]
const MARK = 'abcdefghijklmnopqrstuvwxyz'
if (pieces.length > MARK.length)
  throw new Error('more pieces than letters')

const cells: string[][] = []
const rooms: string[][] = []
for (let r = 0; r < ROWS; r++) {
  cells.push([])
  rooms.push([])
  for (let c = 0; c < COLS; c++) {
    const box: Rect = [
      X0 + c * CELL,
      Y0 + r * CELL,
      X0 + (c + 1) * CELL,
      Y0 + (r + 1) * CELL,
    ]
    const cx = box[0] + CELL / 2
    const cy = box[1] + CELL / 2
    const room = plan.rooms.findIndex(p => inPoly(cx, cy, p.poly))
    const corridor = box[3] <= plan.walls.reduce((m, w) => Math.min(m, w[1]), 0) && cx < right
    rooms[r].push(room >= 0
      ? room.toString(36)
      : corridor
        ? '~'
        : ' ')
    // a gap wins over the wall it is cut in when the cell's middle lies along it
    const gap = gaps.some(g => overlaps(box, g) && (g[2] - g[0] > g[3] - g[1]
      ? cx >= g[0] && cx <= g[2]
      : cy >= g[1] && cy <= g[3]))
    let k = '#'
    if (gap)
      k = '+'
    else if (plan.walls.some(w => overlaps(box, w)))
      k = '#'
    else if (room >= 0 || corridor)
      k = '.'
    cells[r].push(k)
  }
}
// a piece takes the cells whose middle it covers; one smaller than a cell takes the floor cell it covers most
pieces.forEach((p, i) => {
  let best: [number, number, number] | null = null
  let took = false
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (cells[r][c] === '#')
        continue
      const x = X0 + c * CELL
      const y = Y0 + r * CELL
      if (x + CELL / 2 > p.rect[0] && x + CELL / 2 < p.rect[2] && y + CELL / 2 > p.rect[1] && y + CELL / 2 < p.rect[3]) {
        cells[r][c] = MARK[i]
        took = true
      }
      const area = Math.max(0, Math.min(x + CELL, p.rect[2]) - Math.max(x, p.rect[0])) * Math.max(0, Math.min(y + CELL, p.rect[3]) - Math.max(y, p.rect[1]))
      if (area > (best?.[2] ?? 0))
        best = [c, r, area]
    }
  }
  if (!took && best)
    cells[best[1]][best[0]] = MARK[i]
})

// where the admin stands in each room (cm): the reachable floor cell nearest these, from the entry
const PREFER: Record<string, [number, number]> = {
  genkan: [294, 44],
  hall: [294, 150],
  wic: [100, 100],
  sic: [200, 30],
  toilet: [180, 100],
  wash: [384, 150],
  tr: [489, 34],
  bath: [500, 120],
  bedA: [170, 230],
  closet: [120, 490],
  bedB: [160, 560],
  kitchen: [460, 330],
  living: [440, 640],
  balcony: [300, 732],
}
const free = (c: number, r: number) => cells[r]?.[c] === '.' || cells[r]?.[c] === '+'
function at([x, y]: number[]) {
  return [
    Math.floor((x - X0) / CELL),
    Math.floor((y - Y0) / CELL),
  ]
}
const seen = new Set<string>()
const queue = [
  at(PREFER.genkan),
]
seen.add(queue[0].join())
while (queue.length) {
  const [c, r] = queue.shift()!
  for (const [dc, dr] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const k = `${c + dc},${r + dr}`
    if (!seen.has(k) && free(c + dc, r + dr)) {
      seen.add(k)
      queue.push([c + dc, r + dr])
    }
  }
}
const stand: Record<string, [number, number]> = {}
plan.rooms.forEach((room, i) => {
  const want = at(PREFER[room.id] ?? room.poly[0])
  const options = [...seen].map(s => s.split(',').map(Number)).filter(([c, r]) => cells[r][c] === '.')
  // inside the room if it has floor to stand on; the closet is all shelf, so the floor in front of it
  const inRoom = options.filter(([c, r]) => rooms[r][c] === i.toString(36))
  const pool = inRoom.length
    ? inRoom
    : options
  pool.sort((a, b) => Math.hypot(a[0] - want[0], a[1] - want[1]) - Math.hypot(b[0] - want[0], b[1] - want[1]))
  stand[room.id] = pool[0] as [number, number]
})

const out = `// Generated by scripts/house-grid.ts from heyanpo's plan.json; run it again rather than editing this file.
// The flat as the grid the admin walks: ${CELL} cm cells, 10 pixels of plan.png, column 0 at the plan's x ${X0} cm and
// row 0 at its y ${Y0} cm (the building's corridor, outside the front door).
// GRID: '.' floor, '+' a doorway, '#' wall or outside, a letter the piece of furniture in PIECES that stands there.
// ROOM: the room each cell is in, by its place in ROOM_IDS in base 36; '~' the corridor, ' ' none

export const CELL = ${CELL}
export const X0 = ${X0}
export const Y0 = ${Y0}
export const COLS = ${COLS}
export const ROWS = ${ROWS}

export const GRID = [
${cells.map(r => `  '${r.join('')}',`).join('\n')}
]

export const ROOM = [
${rooms.map(r => `  '${r.join('')}',`).join('\n')}
]

export const ROOM_IDS = [
${plan.rooms.map(r => `  '${r.id}',`).join('\n')}
]

export const PIECES: Record<string, { id: string, rect: [number, number, number, number] }> = {
${pieces.map((p, i) => `  ${MARK[i]}: {\n    id: '${p.id}',\n    rect: [${p.rect.map(v => +v.toFixed(1)).join(', ')}],\n  },`).join('\n')}
}

/** The cell the admin stands on in each room, [column, row] */
export const STAND: Record<string, [number, number]> = {
${Object.entries(stand).map(([k, v]) => `  ${k}: [${v.join(', ')}],`).join('\n')}
}
`
writeFileSync(new URL('../src/logics/house-grid.ts', import.meta.url), out)
console.log(`house-grid: ${COLS}×${ROWS} cells, ${pieces.length} pieces, ${seen.size} reachable`)
