import type { Box } from '../src/logics/boxes'
import { baseUrl, remotePhotoFiles } from './files'
// each print's pixel size, read from the host by `pnpm photos:sizes` (scripts/photo-sizes.ts) and committed, so a print
// holds its box before it arrives
import sizes from './sizes.json'

export interface PhotoMate {
  text?: string
}

export interface Photo extends PhotoMate {
  name: string
  url: string
  boxes?: Box[]
  /** its size in pixels, when the size script has read it */
  width?: number
  height?: number
}

// placed by hand, print by print: people are IRRELEVANT, the cat and the woman who comes back print after print are
// assets (yellow, as on channel 4). A print with no one clear in it has none,
// and two people too close for two labels at the grid's size share one
const boxes: Record<string, Box[]> = {
  DSCF1823: [
    { x: 33, y: 41, w: 17, h: 51 },
    { x: 18, y: 67, w: 10, h: 28 },
  ],
  DSCF1822: [
    { x: 41, y: 15, w: 20, h: 75 },
    { x: 14, y: 52, w: 13, h: 33 },
  ],
  DSCF1704: [
    { x: 29, y: 20, w: 26, h: 80 },
  ],
  DSCF1655: [
    { x: 45, y: 45, w: 10, h: 45 },
    { x: 78, y: 21, w: 22, h: 79 },
  ],
  DSCF1628: [
    {
      x: 40,
      y: 16,
      w: 32,
      h: 84,
      label: 'ASSET',
    },
  ],
  DSCF1547: [
    { x: 60, y: 34, w: 21, h: 50 },
  ],
  DSCF1550: [
    { x: 44, y: 41, w: 9, h: 47 },
  ],
  DSCF1545: [
    { x: 35, y: 44, w: 27, h: 21 },
  ],
  DSCF1537: [
    { x: 46, y: 50, w: 9, h: 46 },
  ],
  DSCF1012: [
    { x: 20, y: 12, w: 46, h: 88 },
  ],
  DSCF0900: [
    {
      x: 40,
      y: 30,
      w: 23,
      h: 70,
      label: 'ASSET',
    },
  ],
  DSCF0869: [
    {
      x: 36,
      y: 10,
      w: 44,
      h: 90,
      label: 'ASSET',
    },
  ],
  DSCF0859: [
    {
      x: 45,
      y: 41,
      w: 12,
      h: 59,
      label: 'ASSET',
    },
  ],
  DSCF0850: [
    {
      x: 55,
      y: 21,
      w: 31,
      h: 76,
      label: 'ASSET',
    },
  ],
  DSCF0843: [
    { x: 60, y: 56, w: 18, h: 36 },
  ],
  DSCF0837: [
    {
      x: 28,
      y: 16,
      w: 72,
      h: 84,
      label: 'ASSET',
    },
  ],
  DSCF0831: [
    {
      x: 36,
      y: 23,
      w: 27,
      h: 77,
      label: 'ASSET',
    },
  ],
  DSCF0784: [
    {
      x: 37,
      y: 17,
      w: 40,
      h: 71,
      label: 'PAYPHONE',
    },
  ],
  yu_13: [
    { x: 34, y: 10, w: 46, h: 90 },
  ],
  yu_12: [
    { x: 23, y: 9, w: 36, h: 91 },
    { x: 49, y: 20, w: 36, h: 80, in: true },
  ],
  yu_11: [
    { x: 38, y: 10, w: 35, h: 90 },
  ],
  yu_9: [
    {
      x: 47,
      y: 14,
      w: 23,
      h: 48,
      label: 'ASSET · CAT',
    },
  ],
  yu_8: [
    { x: 49, y: 23, w: 31, h: 71 },
  ],
  yu_3: [
    { x: 33, y: 4, w: 30, h: 87 },
  ],
  yu_2: [
    { x: 25, y: 16, w: 53, h: 55 },
  ],
}

// Convert filenames to photo objects
const remotePhotos = remotePhotoFiles.map(filename => ({
  name: filename.replace(/\.\w+$/, ''),
  url: baseUrl + filename,
}))

// Optional: If you still need to load metadata from local JSON files
const metaInfo = Object.entries(
  import.meta.glob<PhotoMate>(['./**/*.json', '!./sizes.json'], {
    eager: true,
    import: 'default',
  }),
).map(([name, data]) => {
  return {
    name: name.replace(/\.\w+$/, ''),
    data,
  }
})

// Create photos array from remote URLs, optionally combining with metadata
const sized = sizes as unknown as Record<string, [number, number] | undefined>
const photos = remotePhotos.map((photo): Photo => {
  const size = sized[photo.name]
  return {
    ...metaInfo.find(info => info.name === photo.name)?.data,
    name: photo.name,
    url: photo.url,
    boxes: boxes[photo.name],
    width: size?.[0],
    height: size?.[1],
  }
}).reverse()

export default photos
