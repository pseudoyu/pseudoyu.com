// Where each thing stands on the desk, in centimetres from the middle of it (x to the right, z toward you), for a wide
// band and for a phone's tall one. Pure numbers: the tests check that nothing stands in anything else.

export type DeskId = 'crt' | 'phone' | 'printer' | 'prints' | 'tapes' | 'plan'
export type PropId = 'lamp' | 'pen'

/** What each thing takes of the desk, before it is turned: width (x) and depth (z) */
export const FOOT: Record<DeskId | PropId, [number, number]> = {
  crt: [44, 40],
  phone: [22, 12],
  printer: [18, 20],
  prints: [12, 13],
  tapes: [11, 7.5],
  plan: [21, 29.7],
  lamp: [14, 14],
  pen: [1.4, 14],
}

export interface Spot { x: number, z: number, /** turned about the vertical, radians */ r: number }
export type Layout = Record<DeskId | PropId, Spot>

export const WIDE: Layout = {
  phone: { x: -41, z: -14, r: 0.16 },
  tapes: { x: -40, z: 13, r: -0.12 },
  crt: { x: 0, z: -8, r: 0.04 },
  printer: { x: 35, z: -17, r: -0.14 },
  prints: { x: 31, z: 12, r: 0.1 },
  plan: { x: 58, z: 1, r: -0.08 },
  lamp: { x: -80, z: -30, r: -0.72 },
  pen: { x: 12, z: 21, r: 1.2 },
}

export const TALL: Layout = {
  crt: { x: 0, z: -30, r: 0 },
  phone: { x: -15, z: 3, r: 0.12 },
  printer: { x: 13, z: 5, r: -0.1 },
  tapes: { x: -17, z: 23, r: -0.1 },
  prints: { x: -2, z: 24, r: 0.08 },
  plan: { x: 16, z: 33, r: -0.06 },
  lamp: { x: -100, z: -26, r: -0.3 },
  pen: { x: -12, z: 40, r: 1.2 },
}

/** A wide band, unless it is taller than it is wide by a little */
export function layoutFor(w: number, h: number): Layout {
  return w / h < 1.2
    ? TALL
    : WIDE
}

/** The footprint of a thing where it stands, as an axis-aligned box: [x0, z0, x1, z1] */
export function footprint(id: DeskId | PropId, s: Spot): [number, number, number, number] {
  const [w, d] = FOOT[id]
  const c = Math.abs(Math.cos(s.r))
  const n = Math.abs(Math.sin(s.r))
  const hw = (w * c + d * n) / 2
  const hd = (w * n + d * c) / 2
  return [s.x - hw, s.z - hd, s.x + hw, s.z + hd]
}

/** Things that stand in each other, by pairs */
export function overlaps(l: Layout): [string, string][] {
  const ids = Object.keys(l) as (DeskId | PropId)[]
  const out: [string, string][] = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = footprint(ids[i], l[ids[i]])
      const b = footprint(ids[j], l[ids[j]])
      if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3])
        out.push([ids[i], ids[j]])
    }
  }
  return out
}

/** The things you can use, in the order the keyboard walks them: left to right as they stand, back to front */
export function deskOrder(l: Layout): DeskId[] {
  const ids: DeskId[] = [
    'crt',
    'phone',
    'printer',
    'prints',
    'tapes',
    'plan',
  ]
  return ids.sort((a, b) => Math.round(l[a].x / 6) - Math.round(l[b].x / 6) || l[a].z - l[b].z)
}
