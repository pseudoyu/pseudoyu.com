// Where each thing stands on the desk, in centimetres from the middle of it (x to the right, z toward you), for a wide
// band and for a phone's tall one. Pure numbers: the tests check that nothing stands in anything else.

export type DeskId = 'lamp' | 'phone' | 'printer' | 'prints' | 'tapes' | 'plan' | 'mini'
export type PropId = 'pen'

/** What each thing takes of the desk, before it is turned: width (x) and depth (z) */
export const FOOT: Record<DeskId | PropId, [number, number]> = {
  phone: [22, 12],
  printer: [18, 20],
  prints: [12, 13],
  tapes: [11, 7.5],
  plan: [21, 29.7],
  mini: [12.7, 12.7],
  lamp: [14, 14],
  pen: [1.4, 14],
}

export interface Spot { x: number, z: number, /** turned about the vertical, radians */ r: number }
export type Layout = Record<DeskId | PropId, Spot>

// a still life read left to right: the lamp leaning out beside the phone, the tapes before it, the plan in the middle
// with the pen by it and the mini behind it, the printer behind the prints on the right
export const WIDE: Layout = {
  lamp: { x: -58, z: -13, r: -1.1 },
  phone: { x: -30, z: -9, r: 0.22 },
  tapes: { x: -25, z: 14, r: -0.18 },
  plan: { x: 1, z: 2, r: -0.06 },
  mini: { x: 4, z: -23, r: -0.1 },
  pen: { x: 15, z: 10, r: 0.25 },
  printer: { x: 28, z: -11, r: -0.18 },
  prints: { x: 30, z: 13, r: 0.14 },
}

// two by two and the plan: phone and printer at the back, the mini, the tapes and the prints down the left, the plan at
// the right; the lamp stands in the margin right of the plan, its arm rising straight back, so its shade hangs beside
// the printer over nothing and its light comes from the front, onto the phone's keys
export const TALL: Layout = {
  phone: { x: -11, z: -10, r: 0.12 },
  printer: { x: 12, z: -8, r: -0.12 },
  mini: { x: -13, z: 4.4, r: 0.06 },
  // the tapes stand a hand's width before the mini: a stack three tall, seen from above, reaches back on screen over
  // whatever is closer behind it
  tapes: { x: -15, z: 20, r: -0.1 },
  plan: { x: 5, z: 19, r: -0.05 },
  prints: { x: -14, z: 32.5, r: 0.1 },
  pen: { x: 1, z: 39.5, r: 1.3 },
  lamp: { x: 24, z: 24, r: Math.PI / 2 },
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
    'lamp',
    'phone',
    'printer',
    'prints',
    'tapes',
    'plan',
    'mini',
  ]
  return ids.sort((a, b) => Math.round(l[a].x / 6) - Math.round(l[b].x / 6) || l[a].z - l[b].z)
}
