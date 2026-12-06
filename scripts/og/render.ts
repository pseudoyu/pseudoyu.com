// Draws a page's link preview, 1200 by 630, as the Machine shows the page: the site's top strip and window on the desk,
// the Screen look's inks (src/styles/poi.css, html.dark), IBM Plex with Noto Sans SC for Chinese. Yellow is the one
// thing in focus on each card: the admin on the map (home), the section's drawing (a section), the record (a post);
// the lost page gets the white box of the irrelevant. Read small: a chat app shows it a third of this size, so
// nothing that has to be read is under 18px here. Any change here renames every picture (scripts/og/pages.ts)
import type { Font } from 'satori'
import type { OgCard } from '../../src/logics/og'
import { readFileSync } from 'node:fs'
import satori from 'satori'
import sharp from 'sharp'
import { glyph } from '../../src/logics/glyphs'
import { weekOf } from '../../src/logics/og'

// as machine.ts has them (it can't be loaded outside the browser): four corner marks as one path, and R-001
function corners(x: number, y: number, w: number, h: number, l: number) {
  return `M${x} ${y + l} V${y} H${x + l} M${x + w - l} ${y} H${x + w} V${y + l} M${x + w} ${y + h - l} V${y + h} H${x + w - l} M${x + l} ${y + h} H${x} V${y + h - l}`
}
const recordNo = (n: number) => `R-${String(n).padStart(3, '0')}`

export const W = 1200
export const H = 630

const C = {
  desk: '#050505',
  bg: '#0b0b0b',
  text: '#e2e2df',
  text2: '#c9c9c6',
  muted: '#8b8b88',
  line: '#3c3c3a',
  dim: '#262625',
  sel: '#f2e02a',
  onSel: '#0a0a0a',
  term: '#0c1a3d',
  termEdge: '#2a3f73',
  termText: '#ece4cf',
  termDim: '#8d93a8',
}
const SANS = 'Plex Sans, Noto SC'
const MONO = 'Plex Mono, Noto SC'

const file = (p: string) => readFileSync(new URL(p, import.meta.url))
let fonts: Font[] | undefined
function loadFonts(): Font[] {
  return fonts ??= [
    {
      name: 'Plex Sans',
      data: file('./fonts/plex-sans-400.ttf'),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Plex Sans',
      data: file('./fonts/plex-sans-600.ttf'),
      weight: 600,
      style: 'normal',
    },
    {
      name: 'Plex Mono',
      data: file('./fonts/plex-mono-400.ttf'),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Plex Mono',
      data: file('./fonts/plex-mono-500.ttf'),
      weight: 500,
      style: 'normal',
    },
    {
      name: 'Noto SC',
      data: file('../../public/assets/fonts/noto-sans-sc-400.woff'),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Noto SC',
      data: file('../../public/assets/fonts/noto-sans-sc-700.woff'),
      weight: 700,
      style: 'normal',
    },
  ]
}

// ---- elements: satori takes React-shaped objects; every box with more than one child is a flex box ----
type Child = El | string | number | false | null | undefined
interface El { type: string, props: Record<string, any> }
type Style = Record<string, string | number>
function h(type: string, style: Style, ...children: (Child | Child[])[]): El {
  const kids = children.flat().filter(c => c !== false && c != null && c !== '') as (El | string)[]
  return {
    type,
    props: {
      style: { display: 'flex', ...style },
      children: kids.length === 1
        ? kids[0]
        : kids,
    },
  }
}
function img(src: string, w: number, h: number, style: Style = {}): El {
  return {
    type: 'img',
    props: { src, width: w, height: h, style },
  }
}
function svg(w: number, h: number, body: string, attrs = '') {
  return `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" ${attrs}>${body}</svg>`).toString('base64')}`
}
function mono(size: number, color: string, style: Style = {}) {
  return {
    fontFamily: MONO,
    fontSize: size,
    fontWeight: 500,
    color,
    letterSpacing: size * 0.08,
    lineHeight: 1.2,
    ...style,
  }
}

/** a mono label in the selection's colours: the tag the Machine hangs on what it has in focus */
function tag(text: string, size = 20, bg = C.sel) {
  return h('div', {
    ...mono(size, C.onSel),
    background: bg,
    padding: '3px 10px 2px',
    fontWeight: 500,
  }, text)
}

/** four corner marks round a box of w by h, as an image laid over it */
function lock(w: number, h: number, color: string, len = 22, width = 3) {
  return img(svg(w, h, `<path d="${corners(width / 2, width / 2, w - width, h - width, len)}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="square"/>`), w, h, { position: 'absolute', left: 0, top: 0 })
}

// ---- the frame every card shares: the top strip (brand, place) and the window with its title strip ----
const BRAND = svg(26, 26, `<path d="${corners(1.5, 1.5, 23, 23, 7)}" stroke="${C.sel}" stroke-width="3" fill="none"/><rect x="9" y="9" width="8" height="8" fill="${C.sel}"/>`)
function frame(title: string, body: El, right = 'ADMIN · ASAKUSA, TOKYO') {
  return h('div', {
    width: W,
    height: H,
    background: C.desk,
    flexDirection: 'column',
    position: 'relative',
  }, h('div', {
    height: 64,
    alignItems: 'center',
    padding: '0 40px',
    borderBottom: `1px solid ${C.line}`,
  }, img(BRAND, 26, 26), h('div', {
    ...mono(22, C.sel, { fontWeight: 500, letterSpacing: 4 }),
    marginLeft: 14,
  }, 'PSEUDOYU'), h('div', { flexGrow: 1 }), h('div', mono(18, C.muted), right)), h('div', {
    position: 'absolute',
    left: 40,
    top: 92,
    width: W - 80,
    height: H - 92 - 36,
    flexDirection: 'column',
    background: C.bg,
    border: `1px solid ${C.line}`,
  }, h('div', {
    height: 40,
    alignItems: 'center',
    padding: '0 20px',
    background: C.desk,
    borderBottom: `1px solid ${C.line}`,
  }, h('div', {
    fontFamily: SANS,
    fontWeight: 600,
    fontSize: 20,
    color: C.sel,
  }, title)), h('div', { flexGrow: 1, padding: '28px 48px 32px', position: 'relative' }, body)),
  // the screen's corner marks, as round the site's viewport
  img(svg(W, H, `<path d="${corners(12, 76, W - 24, H - 88, 18)}" stroke="${C.line}" stroke-width="1.5" fill="none"/>`), W, H, { position: 'absolute', left: 0, top: 0 }))
}

// ---- the map: Asakusa overhead (public/map/asakusa.json, OpenStreetMap), at night's inks; drawn once ----
interface AsakusaMap { size: [number, number], box: [number, number, number, number], k: [number, number], roads: string[], rail: string, water: string }
let mapPng: Promise<string> | undefined
// the panel on home, px per metre and the metre the panel is centred on (between Sensō-ji and Kaminarimon); place
// names set where asakusa.json has them, moved clear of the box
export const MAP = {
  w: 440,
  h: 348,
  ppm: 0.2,
  cx: 1900,
  cy: 1450,
  labels: [
    ['SENSO-JI', 292, 36],
    ['SUMIDA', 352, 300],
    ['KAMINARIMON', 30, 280],
  ] as [string, number, number][],
}
function mapImage() {
  return mapPng ??= (async () => {
    const m: AsakusaMap = JSON.parse(readFileSync(new URL('../../public/map/asakusa.json', import.meta.url), 'utf-8'))
    const { w, h, ppm, cx, cy } = MAP
    const sw = (px: number) => px / ppm
    // the graticule at every 0.0025 degrees, as on the site
    const [S, Wl, N, E] = m.box
    let grid = ''
    for (let v = Math.ceil(S / 0.0025) * 0.0025; v <= N; v += 0.0025)
      grid += `M0 ${((N - v) * m.k[1]).toFixed(0)}H${m.size[0]}`
    for (let v = Math.ceil(Wl / 0.0025) * 0.0025; v <= E; v += 0.0025)
      grid += `M${((v - Wl) * m.k[0]).toFixed(0)} 0V${m.size[1]}`
    const body = `<rect width="${w}" height="${h}" fill="#121314"/>
<g transform="translate(${w / 2 - cx * ppm} ${h / 2 - cy * ppm}) scale(${ppm})" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="${m.water}" fill="#050505" fill-rule="evenodd" stroke="#2b2e31" stroke-width="${sw(0.75)}"/>
<path d="${m.roads[2]}" stroke="#1d1f21" stroke-width="${sw(0.75)}"/>
<path d="${m.roads[1]}" stroke="#2b2e31" stroke-width="${sw(1)}"/>
<path d="${m.roads[0]}" stroke="#4b5056" stroke-width="${sw(1.5)}"/>
<path d="${m.rail}" stroke="#2b2e31" stroke-width="${sw(1)}" stroke-dasharray="${sw(4)} ${sw(3)}"/>
<path d="${grid}" stroke="#3a3c3e" stroke-width="${sw(0.6)}" stroke-dasharray="${sw(2)} ${sw(6)}"/>
</g>`
    const png = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)).png().toBuffer()
    return `data:image/png;base64,${png.toString('base64')}`
  })()
}

// ---- the cards ----
function home(card: Extract<OgCard, { kind: 'home' }>, map: string) {
  const { w, h: mh } = MAP
  return frame('Home', h('div', { width: '100%', height: '100%' }, h('div', { flexDirection: 'column', width: 540, height: '100%' }, h('div', mono(20, C.muted), 'ADMIN · PSEUDOYU'), h('div', {
    fontFamily: SANS,
    fontWeight: 600,
    fontSize: 54,
    lineHeight: 1.12,
    color: C.text,
    marginTop: 18,
    flexWrap: 'wrap',
  }, 'pseudoyu, in Asakusa, Tokyo, is talking to ', h('span', { color: C.muted, textDecoration: 'line-through', marginRight: 14 }, 'humans'), h('span', { color: C.text }, 'agents.')), h('div', {
    fontFamily: SANS,
    fontSize: 26,
    lineHeight: 1.35,
    color: C.text2,
    marginTop: 22,
  }, 'Indie developer & AI enthusiast.'), h('div', { flexGrow: 1 }), h('div', {
    ...mono(20, C.text),
    alignItems: 'center',
  }, h('div', {
    width: 10,
    height: 10,
    background: C.sel,
    marginRight: 12,
  }), `${card.records} RECORDS · SINCE ${card.since}`)), h('div', { flexGrow: 1 }),
  // overhead, Asakusa: the admin boxed at the scale of the district, nothing closer
  h('div', { flexDirection: 'column', width: w + 2, border: `1px solid ${C.line}` }, h('div', {
    height: 34,
    alignItems: 'center',
    padding: '0 12px',
    background: C.desk,
    borderBottom: `1px solid ${C.line}`,
    ...mono(16, C.muted),
  }, h('div', { color: C.text }, 'OVERHEAD · ASAKUSA'), h('div', { flexGrow: 1 }), '35.71N 139.79E'), h('div', {
    width: w,
    height: mh,
    position: 'relative',
    overflow: 'hidden',
  }, img(map, w, mh, { position: 'absolute', left: 0, top: 0 }), ...MAP.labels.map(([name, x, y]) => h('div', {
    position: 'absolute',
    left: x,
    top: y,
    ...mono(13, '#9a9da0'),
  }, name)), h('div', {
    position: 'absolute',
    left: w / 2 - 90,
    top: mh / 2 - 60,
    width: 180,
    height: 136,
  }, lock(180, 136, C.sel, 24, 3)), h('div', { position: 'absolute', left: w / 2 - 90, top: mh / 2 - 60 - 32 }, tag('ADMIN', 18))))))
}

function section(card: Extract<OgCard, { kind: 'section' }>) {
  const G = 300
  const art = svg(G, G * 58 / 62, `<g fill="none" stroke="${C.text}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${glyph(card.glyph)}</g>`, `viewBox="1 -5 62 58"`)
  return frame(card.name, h('div', { width: '100%', height: '100%' }, h('div', { flexDirection: 'column', width: 640, height: '100%' }, h('div', mono(22, C.muted), `~ / ${card.path.slice(1)}`), h('div', {
    fontFamily: SANS,
    fontWeight: 600,
    fontSize: 96,
    lineHeight: 1.05,
    color: C.text,
    marginTop: 10,
  }, card.name), card.line && h('div', {
    fontFamily: SANS,
    fontSize: 26,
    lineHeight: 1.4,
    color: C.text2,
    marginTop: 14,
    maxHeight: 74,
    overflow: 'hidden',
  }, card.line), h('div', { flexGrow: 1 }), card.cmd && h('div', {
    flexDirection: 'column',
    background: C.term,
    border: `1px solid ${C.termEdge}`,
    padding: '12px 18px',
  }, h('div', {
    ...mono(24, C.termText, { fontWeight: 400, letterSpacing: 0 }),
  }, h('span', { color: C.sel, marginRight: 14 }, '>#'), card.cmd), card.note && h('div', {
    ...mono(19, C.termDim, { fontWeight: 400, letterSpacing: 0 }),
    marginTop: 4,
    marginLeft: 44,
  }, card.note))), h('div', { flexGrow: 1 }), h('div', { flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center' }, h('div', {
    width: 340,
    height: 330,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  }, img(art, G, Math.round(G * 58 / 62)), lock(340, 330, C.sel, 30, 3)), card.count && h('div', {
    ...mono(20, C.text),
    alignItems: 'center',
    marginTop: 14,
  }, h('div', {
    width: 10,
    height: 10,
    background: C.sel,
    marginRight: 10,
  }), card.count.toUpperCase()))))
}

/**
 * The sizes a post's title tries, largest first, each with the most lines it may take there: the window holds two
 * lines at the largest and three below it. The title takes the first that holds it
 */
export const TITLE_SIZES: [size: number, lines: number][] = [
  [72, 2],
  [60, 3],
  [54, 3],
  [48, 3],
  [44, 3],
]
export const TITLE_WIDTH = 1000
const TITLE_LH = 1.12
function titleEl(title: string, size: number) {
  return h('div', {
    fontFamily: SANS,
    fontWeight: 600,
    fontSize: size,
    lineHeight: TITLE_LH,
    color: C.text,
    maxWidth: TITLE_WIDTH,
  }, title)
}

/** The size a title is set at and the lines it takes there, measured by laying it out as the card does */
export async function fitTitle(title: string) {
  for (const [size, most] of TITLE_SIZES) {
    const out = await satori(titleEl(title, size) as any, {
      width: TITLE_WIDTH,
      fonts: loadFonts(),
    })
    const height = Number(out.match(/height="([\d.]+)"/)![1])
    const lines = Math.round(height / (size * TITLE_LH))
    if (lines <= most || size === TITLE_SIZES.at(-1)![0])
      return { size, lines }
  }
  throw new Error('unreachable')
}

async function post(card: Extract<OgCard, { kind: 'post' }>) {
  const { size } = await fitTitle(card.title)
  const week = weekOf(card.date)
  const year = card.date.slice(0, 4)
  const fact = (k: string, v?: string) => v && h('div', { alignItems: 'baseline', marginRight: 36 }, h('div', {
    ...mono(18, C.muted),
    marginRight: 12,
  }, k), h('div', mono(20, C.text, { letterSpacing: 1 }), v))
  // 53 weeks, a taller tick at each quarter
  const TICKS = 53
  const STEP = 15
  const strip = Array.from({ length: TICKS }, (_, i) => i + 1 === week
    ? `<rect x="${i * STEP}" y="0" width="5" height="30" fill="${C.sel}"/>`
    : `<rect x="${i * STEP + 1}" y="${i % 13 === 0
      ? 12
      : 20}" width="2" height="${i % 13 === 0
      ? 18
      : 10}" fill="${C.line}"/>`).join('')
  const folder = card.type.split('+').includes('note')
    ? 'notes'
    : 'posts'
  return frame(folder === 'notes'
    ? 'Notes'
    : 'Blog', h('div', { flexDirection: 'column', width: '100%', height: '100%' }, h('div', { alignItems: 'center' }, h('div', {
    ...mono(22, C.muted),
    marginRight: 12,
  }, `~ / ${folder} /`), tag(recordNo(card.no), 22)),
  // the record in focus: its title in the Machine's corner marks
  h('div', {
    position: 'relative',
    marginTop: 14,
    marginLeft: -24,
    padding: '10px 24px 14px',
    alignSelf: 'flex-start',
    flexDirection: 'column',
    flexShrink: 0,
  }, titleEl(card.title, size), h('div', {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 26,
    height: 26,
    borderLeft: `3px solid ${C.sel}`,
    borderTop: `3px solid ${C.sel}`,
  }), h('div', {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 26,
    height: 26,
    borderRight: `3px solid ${C.sel}`,
    borderTop: `3px solid ${C.sel}`,
  }), h('div', {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 26,
    height: 26,
    borderLeft: `3px solid ${C.sel}`,
    borderBottom: `3px solid ${C.sel}`,
  }), h('div', {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 26,
    height: 26,
    borderRight: `3px solid ${C.sel}`,
    borderBottom: `3px solid ${C.sel}`,
  })), h('div', { flexGrow: 1 }), h('div', { alignItems: 'baseline' }, fact('WRITTEN', card.date), fact('LENGTH', card.length), fact('LANG', card.lang?.toUpperCase())),
  // the year in weeks, the week it was written lit
  h('div', { alignItems: 'flex-end', marginTop: 16 }, h('div', {
    ...mono(18, C.muted),
    marginRight: 20,
    marginBottom: -4,
  }, year), img(svg(TICKS * STEP, 30, strip), TICKS * STEP, 30), h('div', {
    ...mono(18, C.sel),
    marginLeft: 20,
    marginBottom: -4,
  }, `WEEK ${String(week).padStart(2, '0')}`))))
}

function lost() {
  return frame('Not found', h('div', { width: '100%', height: '100%' }, h('div', { flexDirection: 'column', width: 600, height: '100%' }, h('div', mono(22, C.muted), '404 · NOT IN THE RECORDS'), h('div', {
    fontFamily: SANS,
    fontWeight: 600,
    fontSize: 80,
    lineHeight: 1.08,
    color: C.text,
    marginTop: 14,
  }, 'No such address'), h('div', {
    fontFamily: SANS,
    fontSize: 28,
    lineHeight: 1.4,
    color: C.text2,
    marginTop: 20,
  }, 'Classified irrelevant and deleted at midnight.'), h('div', { flexGrow: 1 }), h('div', mono(20, C.muted), 'EVERY RECORD HERE IS KEPT')), h('div', { flexGrow: 1 }),
  // the white box: someone the Machine sees and lets go
  h('div', { flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start' }, tag('IRRELEVANT', 22, C.text), h('div', {
    width: 360,
    height: 250,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  }, h('div', {
    ...mono(120, C.text, { letterSpacing: 6 }),
  }, '404'), lock(360, 250, C.text, 34, 3)))), 'ADMIN · ASAKUSA, TOKYO')
}

/** The card as a PNG */
export async function render(card: OgCard): Promise<Buffer> {
  const el = card.kind === 'home'
    ? home(card, await mapImage())
    : card.kind === 'section'
      ? section(card)
      : card.kind === 'post'
        ? await post(card)
        : lost()
  const out = await satori(el as any, {
    width: W,
    height: H,
    fonts: loadFonts(),
  })
  return sharp(Buffer.from(out)).png({ compressionLevel: 9, palette: card.kind !== 'home', quality: 90 }).toBuffer()
}
