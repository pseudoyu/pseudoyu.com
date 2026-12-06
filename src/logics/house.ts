// The house's six cameras (stills rendered from heyanpo's 3D, public/assets/house/cam-n.webp) and the scale of the pixel
// plan (public/assets/house/plan.png, heyanpo's flat plan at 2 cm a pixel). Shared by the CRT, the home blueprint and
// /house; the admin's walk is house-walk.ts

// `asset`: one of the admin's three cats, boxed in the yellow corners as on the plan
export interface CamBox { x: number, y: number, w: number, h: number, t: string, asset?: boolean }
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
      {
        x: 0,
        y: 57.3,
        w: 5.7,
        h: 4.2,
        t: 'TUANTUAN 团团',
        asset: true,
      },
      {
        x: 24,
        y: 77.1,
        w: 5.3,
        h: 4.7,
        t: 'NIENIE 捏捏',
        asset: true,
      },
      {
        x: 63.9,
        y: 85.2,
        w: 5.7,
        h: 4.2,
        t: 'FANFAN 饭饭',
        asset: true,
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
        t: 'NIENIE 捏捏',
        asset: true,
      },
    ],
  },
  {
    n: 5,
    room: 'BEDROOM',
    src: '/assets/house/cam-5.webp',
    boxes: [
      { x: 48, y: 49, w: 27, h: 31, t: 'BED' },
      {
        x: 56.8,
        y: 64.1,
        w: 10.7,
        h: 7.8,
        t: 'TUANTUAN 团团',
        asset: true,
      },
      {
        x: 92.8,
        y: 61.2,
        w: 7.2,
        h: 6.5,
        t: 'NIENIE 捏捏',
        asset: true,
      },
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

// each room in plain words: the plan's own names are codes (WIC, SIC, TR)
export const ROOM_NAMES: Record<string, string> = {
  genkan: 'Entry',
  hall: 'Hall',
  wic: 'Walk-in closet',
  sic: 'Shoe closet',
  toilet: 'Toilet',
  wash: 'Washroom',
  tr: 'Storage room',
  bath: 'Bath',
  bedA: 'Bedroom',
  closet: 'Closet',
  bedB: 'Study',
  kitchen: 'Kitchen',
  living: 'Living room',
  balcony: 'Balcony',
}

// the plan in cm -> the picture's pixels (house-grid.ts lays the walk grid on the same scale)
export const PX = { x: 6, y: 40, cm: 0.5, w: 295, h: 420 }
