// The house's six cameras (stills rendered from heyanpo's 3D, public/assets/house/cam-n.webp) and the way the admin walks
// the pixel plan (public/assets/house/plan.png, heyanpo's flat plan at 2 cm a pixel). Shared by the CRT, the home
// blueprint and /house

export interface CamBox { x: number, y: number, w: number, h: number, t: string }
export interface Cam { n: number, room: string, src: string, boxes: CamBox[] }

// boxes in % of the picture, each on a piece of furniture
export const CAMS: Cam[] = [
  {
    n: 1,
    room: 'ENTRY',
    src: '/assets/house/cam-1.webp',
    boxes: [
      {
        x: 72,
        y: 16,
        w: 18,
        h: 30,
        t: 'WASHER',
      },
      {
        x: 3,
        y: 47,
        w: 17,
        h: 18,
        t: 'BASKET',
      },
    ],
  },
  {
    n: 2,
    room: 'LIVING',
    src: '/assets/house/cam-2.webp',
    boxes: [
      {
        x: 41,
        y: 55,
        w: 27,
        h: 21,
        t: 'SOFA',
      },
      {
        x: 70,
        y: 61,
        w: 9,
        h: 10,
        t: 'TURNTABLE',
      },
    ],
  },
  {
    n: 3,
    room: 'KITCHEN',
    src: '/assets/house/cam-3.webp',
    boxes: [
      {
        x: 24,
        y: 39,
        w: 13,
        h: 18,
        t: 'SINK',
      },
      {
        x: 57,
        y: 16,
        w: 12,
        h: 46,
        t: 'FRIDGE',
      },
    ],
  },
  {
    n: 4,
    room: 'STUDY',
    src: '/assets/house/cam-4.webp',
    boxes: [
      {
        x: 30,
        y: 32,
        w: 27,
        h: 22,
        t: 'DESK',
      },
      {
        x: 70,
        y: 65,
        w: 10,
        h: 8,
        t: 'CAT · ASLEEP',
      },
    ],
  },
  {
    n: 5,
    room: 'BEDROOM',
    src: '/assets/house/cam-5.webp',
    boxes: [
      { x: 48, y: 49, w: 27, h: 31, t: 'BED' },
    ],
  },
  {
    n: 6,
    room: 'BATH',
    src: '/assets/house/cam-6.webp',
    boxes: [
      { x: 4, y: 33, w: 26, h: 32, t: 'TUB' },
      { x: 74, y: 31, w: 10, h: 24, t: 'WC' },
    ],
  },
]

const CAM_OF: Record<string, number> = {
  genkan: 1,
  sic: 1,
  hall: 1,
  living: 2,
  balcony: 2,
  kitchen: 3,
  bedB: 4,
  closet: 4,
  bedA: 5,
  wic: 5,
  wash: 6,
  bath: 6,
  toilet: 6,
  tr: 6,
}
export function camOf(room: string) {
  return CAMS[(CAM_OF[room] || 1) - 1]
}

// the plan in cm -> the picture's pixels
export const PX = { x: 6, y: 40, cm: 0.5, w: 295, h: 420 }
export function px([x, y]: number[]) {
  return [PX.x + x * PX.cm, PX.y + y * PX.cm]
}

// every room hangs off the hall or a point down the corridor (c1..c4): where it is reached from, the doorways on the
// way in, and the spot the admin stands on (cm)
type P = [number, number]
const WAY: Record<string, { from?: string, via: P[], at: P }> = {
  hall: {
    via: [],
    at: [294, 150],
  },
  c1: {
    from: 'hall',
    via: [],
    at: [294, 215],
  },
  c2: {
    from: 'c1',
    via: [],
    at: [294, 280],
  },
  c3: {
    from: 'c2',
    via: [],
    at: [294, 358],
  },
  c4: {
    from: 'c3',
    via: [],
    at: [294, 520],
  },
  genkan: {
    from: 'hall',
    via: [],
    at: [294, 44],
  },
  sic: {
    from: 'genkan',
    via: [
      [250, 33],
    ],
    at: [202, 32],
  },
  toilet: {
    from: 'hall',
    via: [
      [250, 112],
    ],
    at: [202, 120],
  },
  wash: {
    from: 'c1',
    via: [
      [342, 205],
    ],
    at: [384, 150],
  },
  bath: {
    from: 'wash',
    via: [
      [437, 122],
    ],
    at: [500, 170],
  },
  tr: {
    from: 'wash',
    via: [
      [437, 30],
    ],
    at: [489, 34],
  },
  bedA: {
    from: 'c2',
    via: [
      [245, 280],
    ],
    at: [170, 210],
  },
  wic: {
    from: 'bedA',
    via: [
      [115, 145],
    ],
    at: [80, 90],
  },
  kitchen: {
    from: 'c3',
    via: [],
    at: [460, 358],
  },
  living: {
    from: 'c4',
    via: [],
    at: [300, 590],
  },
  bedB: {
    from: 'living',
    via: [
      [255, 640],
    ],
    at: [190, 540],
  },
  closet: {
    from: 'bedB',
    via: [
      [120, 480],
    ],
    at: [120, 442],
  },
  balcony: {
    from: 'living',
    via: [
      [300, 700],
    ],
    at: [300, 732],
  },
}
function chain(id: string) {
  const c: string[] = []
  for (let r: string | undefined = id; r; r = WAY[r]?.from)
    c.unshift(r)
  return c
}
// the points walked from one room to another, in cm: up to the room both hang off, then down
export function walk(a: string, b: string): P[] {
  const ca = chain(a)
  const cb = chain(b)
  let k = 0
  while (k < ca.length && k < cb.length && ca[k] === cb[k])
    k++
  const pts: P[] = [WAY[a].at]
  for (let i = ca.length - 1; i >= k; i--) {
    pts.push(...[...WAY[ca[i]].via].reverse())
    pts.push(WAY[ca[i - 1]].at)
  }
  for (let i = k; i < cb.length; i++) {
    pts.push(...WAY[cb[i]].via)
    pts.push(WAY[cb[i]].at)
  }
  return pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1])
}
export function spot(id: string): P {
  return (WAY[id] || WAY.hall).at
}
