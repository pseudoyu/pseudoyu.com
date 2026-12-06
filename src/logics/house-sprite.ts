// The admin's figure on /house: heyanpo's 16 × 26 pixel Yu (its src/lib/yu.ts, data only), facing the reader, and the
// back and side views drawn here from it, so it faces the way it walks. Feet at the bottom middle
type Facing = 'down' | 'up' | 'left' | 'right'

const INK: Record<string, string> = {
  o: '#4a443e',
  A: '#4a6390',
  B: '#34507d',
  C: '#26385a',
  D: '#1d2b47',
  s: '#f2d8bc',
  k: '#e6c4a2',
  K: '#cda482',
  e: '#34455c',
  r: '#e3a596',
  m: '#c99a7c',
  L: '#d3e2ee',
  M: '#bcd2e5',
  N: '#a9c4dc',
  P: '#87a5c0',
  t: '#6d6660',
  T: '#58524c',
  f: '#4a443e',
}

const HAIR = [
  '.....oooooo.....',
  '...ooAAABBBoo...',
  '..oAABBBBBCCCo..',
  '.oABBBBBCCCCCDo.',
  '.oBBBCCCCCCCCDo.',
  '.oBCCCCDDDCCCDo.',
]
const BODY = [
  '.....oKKKKo.....',
  '..oLLMMKKMNNPo..',
  '.oLLLMMNNNNNPPo.',
  '.oLMPMNNNNNPNPo.',
  '.oLMPMNNNNNPNPo.',
  '.oLMPMNNNNNPNPo.',
  '.oskPNNNNNNPkKo.',
  '.oooPPPPPPPPooo.',
  '....otttttTTo...',
  '....ottTottTo...',
  '....ottTottTo...',
  '....offfofffo...',
  '....ooooooooo...',
]
const FACE: Record<'down' | 'up' | 'right', string[]> = {
  down: [
    '.oCDDssssDDCCDo.',
    '.oCDsssssssKCDo.',
    '.oCDsessssekCDo.',
    '.oDDsessssekDDo.',
    '.oDDsrssssrKDDo.',
    '..oDkssmssKKDo..',
    '...ooKkkkKKoo...',
  ],
  up: [
    '.oCDDCCCCDDCCDo.',
    '.oCDCCCCCCCCCDo.',
    '.oCDCCCCCCCCCDo.',
    '.oDDCCCCCCCCDDo.',
    '.oDDDCCCCCCDDDo.',
    '..oDDDDDDDDDDo..',
    '...ooKkkkKKoo...',
  ],
  right: [
    '.oCDDCCDsssssDo.',
    '.oCDDCDssssssKo.',
    '.oCDDCDssssesKo.',
    '.oDDDCDssssesKo.',
    '.oDDDDDsssssrKo.',
    '..oDDDkssssmKo..',
    '...ooDKkkkKKo...',
  ],
}
const rows: Record<Facing, string[]> = {
  down: [
    ...HAIR,
    ...FACE.down,
    ...BODY,
  ],
  up: [
    ...HAIR,
    ...FACE.up,
    ...BODY,
  ],
  right: [
    ...HAIR,
    ...FACE.right,
    ...BODY,
  ],
  left: [
    ...HAIR,
    ...FACE.right,
    ...BODY,
  ].map(r => [...r].reverse().join('')),
}

/** Each facing as rects, one per run of a colour in a row */
export const FRAMES = Object.fromEntries(Object.entries(rows).map(([k, rs]) => [
  k,
  rs.flatMap((row, y) => {
    const out: { x: number, y: number, w: number, fill: string }[] = []
    for (let x = 0; x < row.length;) {
      let n = 1
      while (row[x + n] === row[x])
        n++
      if (row[x] !== '.')
        out.push({ x, y, w: n, fill: INK[row[x]] })
      x += n
    }
    return out
  }),
])) as Record<Facing, { x: number, y: number, w: number, fill: string }[]>
