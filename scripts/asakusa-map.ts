// Draws public/map/asakusa.json, the map round the window (SkyMap.vue): OpenStreetMap's streets, river, rail and
// public cameras in a box over Asakusa, in whole metres from the box's north-west corner. District level, nothing
// closer. © OpenStreetMap contributors (ODbL), credited in the footer. Run by hand: npx tsx scripts/asakusa-map.ts
import fs from 'node:fs'

const OUT = 'public/map/asakusa.json'
// south, west, north, east: about 3.4 by 2.8 km, Sensō-ji a little west of the middle, the Sumida on the east side
const BOX = [35.700, 139.776, 35.725, 139.814] as const
const [S, W, N, E] = BOX
const KX = Math.cos((S + N) / 2 * Math.PI / 180) * 111320
const KY = 110574
const SERVERS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]

// road classes: 1 the avenues, 2 the streets, 3 the lanes and the pedestrian streets (Nakamise)
const CLASS: Record<string, number> = {
  motorway: 1,
  trunk: 1,
  primary: 1,
  secondary: 1,
  motorway_link: 1,
  trunk_link: 1,
  primary_link: 1,
  secondary_link: 1,
  tertiary: 2,
  tertiary_link: 2,
  unclassified: 2,
  residential: 3,
  living_street: 3,
  pedestrian: 3,
}
// the few names worth a label, by their Japanese name in OSM
const PLACES: [string, string, string][] = [
  ['金龍山 浅草寺', 'SENSO-JI', 'amenity=place_of_worship'],
  ['雷門', 'KAMINARIMON', ''],
  ['吾妻橋', 'AZUMABASHI', 'bridge'],
  ['駒形橋', 'KOMAGATABASHI', 'bridge'],
  ['言問橋', 'KOTOTOI BR.', 'bridge'],
]

// each statement bounded by the box, relations output whole so their rings can be joined
const B = `(${BOX.join(',')})`
const QUERY = `[out:json][timeout:180];
(
  way["highway"~"^(${Object.keys(CLASS).join('|')})$"]${B};
  way["railway"="rail"][!"service"]${B};
  node["man_made"="surveillance"]${B};
  way["man_made"="surveillance"]${B};
  way["natural"="water"]${B};
  relation["natural"="water"]${B};
  way["waterway"="riverbank"]${B};
  relation["waterway"="riverbank"]${B};
  nwr["name"~"^(${PLACES.map(p => p[0]).join('|')})$"]${B};
);
out geom;`

type Pt = [number, number]
interface El {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
  geometry?: { lat: number, lon: number }[]
  members?: { type: string, role: string, geometry?: { lat: number, lon: number }[] }[]
}

async function fetchOsm(): Promise<El[]> {
  for (let round = 0; round < 4; round++) {
    for (const url of SERVERS) {
      try {
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'map-script/1.0' },
          body: new URLSearchParams({ data: QUERY }),
        })
        if (r.ok)
          return (await r.json()).elements
        console.warn(`${url}: ${r.status}`)
      }
      catch (e) {
        console.warn(`${url}: ${(e as Error).message}`)
      }
    }
    await new Promise(res => setTimeout(res, 2 ** round * 5000))
  }
  throw new Error('no Overpass server answered')
}

const xy = (lat: number, lon: number): Pt => [(lon - W) * KX, (N - lat) * KY]
const WM = Math.round((E - W) * KX)
const HM = Math.round((N - S) * KY)

/** Douglas-Peucker */
function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3)
    return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack: [number, number][] = [
    [0, pts.length - 1],
  ]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const [ax, ay] = pts[a]
    const [bx, by] = pts[b]
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    let far = -1
    let at = 0
    for (let i = a + 1; i < b; i++) {
      // a closed ring's ends meet: measure from the point instead of the line
      const d = len
        ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len
        : Math.hypot(pts[i][0] - ax, pts[i][1] - ay)
      if (d > far) {
        far = d
        at = i
      }
    }
    if (far > tol) {
      keep[at] = 1
      stack.push([a, at], [at, b])
    }
  }
  return pts.filter((_, i) => keep[i])
}

/** the point a share t of the way from a to b */
const at = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** a line cut to the box: the runs inside it */
function clipLine(pts: Pt[]): Pt[][] {
  const inside = ([x, y]: Pt) => x >= 0 && x <= WM && y >= 0 && y <= HM
  const runs: Pt[][] = []
  let cur: Pt[] = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    if (inside(p)) {
      if (!cur.length && i > 0)
        cur.push(edge(pts[i - 1], p))
      cur.push(p)
    }
    else if (cur.length) {
      cur.push(edge(p, cur[cur.length - 1]))
      runs.push(cur)
      cur = []
    }
  }
  if (cur.length)
    runs.push(cur)
  return runs.filter(r => r.length > 1)
}
/** where the segment from `out` to `in` crosses the box's edge */
function edge(out: Pt, inn: Pt): Pt {
  let t = 1
  const [ox, oy] = out
  const [ix, iy] = inn
  for (const [o, i, lim] of [
    [ox, ix, 0],
    [ox, ix, WM],
    [oy, iy, 0],
    [oy, iy, HM],
  ] as const) {
    if ((o < lim && i >= lim) || (o > lim && i <= lim))
      t = Math.min(t, (o - lim) / (o - i))
  }
  return [ox + (ix - ox) * t, oy + (iy - oy) * t]
}

/** a ring cut to the box, a little outside it so no edge shows (Sutherland-Hodgman) */
function clipRing(ring: Pt[]): Pt[] {
  const M = 20
  let out = ring
  const sides: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [
      p => p[0] >= -M,
      (a, b) => at(a, b, (-M - a[0]) / (b[0] - a[0])),
    ],
    [
      p => p[0] <= WM + M,
      (a, b) => at(a, b, (WM + M - a[0]) / (b[0] - a[0])),
    ],
    [
      p => p[1] >= -M,
      (a, b) => at(a, b, (-M - a[1]) / (b[1] - a[1])),
    ],
    [
      p => p[1] <= HM + M,
      (a, b) => at(a, b, (HM + M - a[1]) / (b[1] - a[1])),
    ],
  ]
  for (const [ins, cut] of sides) {
    const src = out
    out = []
    for (let i = 0; i < src.length; i++) {
      const a = src[(i + src.length - 1) % src.length]
      const b = src[i]
      if (ins(b)) {
        if (!ins(a))
          out.push(cut(a, b))
        out.push(b)
      }
      else if (ins(a)) {
        out.push(cut(a, b))
      }
    }
  }
  return out
}

/** a multipolygon's member ways joined end to end into rings */
function rings(ways: Pt[][]): Pt[][] {
  const left = ways.map(w => [...w])
  const done: Pt[][] = []
  const same = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01
  while (left.length) {
    const ring = left.shift()!
    let grew = true
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false
      for (let i = 0; i < left.length; i++) {
        const w = left[i]
        const end = ring[ring.length - 1]
        if (same(w[0], end))
          ring.push(...w.slice(1))
        else if (same(w[w.length - 1], end))
          ring.push(...w.reverse().slice(1))
        else continue
        left.splice(i, 1)
        grew = true
        break
      }
    }
    done.push(ring)
  }
  return done
}

/** compact path data: whole metres, relative after the first point */
function d(lines: Pt[][], close = false) {
  return lines.map((pts) => {
    const q = pts.map(([x, y]) => [
      Math.round(x),
      Math.round(y),
    ] as Pt)
      .filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1])
    if (q.length < 2)
      return ''
    let s = `M${q[0][0]} ${q[0][1]}l`
    for (let i = 1; i < q.length; i++) {
      const dx = q[i][0] - q[i - 1][0]
      const dy = q[i][1] - q[i - 1][1]
      s += `${i > 1 && dx >= 0
        ? ' '
        : ''}${dx}${dy >= 0
        ? ' '
        : ''}${dy}`
    }
    return close
      ? `${s}z`
      : s
  }).join('')
}

const els = await fetchOsm()
const roads: Pt[][][] = [[], [], []]
const rail: Pt[][] = []
const water: Pt[][] = []
const cams: [number, number, number | null][] = []
const labels: [string, number, number][] = []
const geom = (g: { lat: number, lon: number }[]) => g.map(p => xy(p.lat, p.lon))

for (const el of els) {
  const t = el.tags ?? {}
  if (el.type === 'way' && el.geometry && CLASS[t.highway] && t.area !== 'yes') {
    for (const run of clipLine(geom(el.geometry)))
      roads[CLASS[t.highway] - 1].push(simplify(run, 1.5))
  }
  else if (el.type === 'way' && el.geometry && t.railway === 'rail') {
    for (const run of clipLine(geom(el.geometry)))
      rail.push(simplify(run, 1.5))
  }
  if (t.man_made === 'surveillance' && t.surveillance !== 'indoor') {
    const p = el.type === 'node'
      ? xy(el.lat!, el.lon!)
      : el.geometry && xy(el.geometry[0].lat, el.geometry[0].lon)
    const dir = Number.parseFloat(t['camera:direction'] ?? t.direction ?? '')
    if (p && p[0] >= 0 && p[0] <= WM && p[1] >= 0 && p[1] <= HM) {
      cams.push([
        Math.round(p[0]),
        Math.round(p[1]),
        Number.isFinite(dir)
          ? Math.round(dir)
          : null,
      ])
    }
  }
  if (t.natural === 'water' || t.waterway === 'riverbank') {
    const parts = el.type === 'relation'
      ? rings((el.members ?? []).filter(m => m.type === 'way' && m.geometry).map(m => geom(m.geometry!)))
      : el.geometry
        ? [
            geom(el.geometry),
          ]
        : []
    for (const r of parts) {
      const c = simplify(clipRing(r), 2)
      if (c.length > 2)
        water.push(c)
    }
  }
}

// a label at each named place: a node, or the middle of a way (a bridge's deck) or of the largest way of a name
for (const [ja, en, kind] of PLACES) {
  const hits = els.filter(el => el.tags?.name === ja && (!kind || (kind === 'bridge'
    ? el.tags.bridge === 'yes' || el.tags.man_made === 'bridge'
    : el.tags[kind.split('=')[0]] === kind.split('=')[1])))
  const pts = hits.flatMap(el => el.type === 'node'
    ? [
        xy(el.lat!, el.lon!),
      ]
    : el.geometry
      ? geom(el.geometry)
      : (el.members ?? []).flatMap(m => m.geometry
          ? geom(m.geometry)
          : []))
  if (!pts.length) {
    console.warn(`no ${ja} in the box`)
    continue
  }
  const x = pts.reduce((a, p) => a + p[0], 0) / pts.length
  const y = pts.reduce((a, p) => a + p[1], 0) / pts.length
  labels.push([
    en,
    Math.round(x),
    Math.round(y),
  ])
}

const map = {
  note: '© OpenStreetMap contributors, ODbL. Whole metres from the north-west corner of box (S, W, N, E)',
  box: BOX,
  size: [WM, HM],
  // metres per degree, east and south
  k: [
    Math.round(KX),
    KY,
  ],
  roads: roads.map(r => d(r)),
  rail: d(rail),
  water: d(water, true),
  cams: cams.sort((a, b) => a[1] - b[1] || a[0] - b[0]),
  labels,
}
fs.mkdirSync('public/map', { recursive: true })
fs.writeFileSync(OUT, `${JSON.stringify(map)}\n`)
const { gzipSync } = await import('node:zlib')
const raw = fs.readFileSync(OUT)
console.log(`${OUT}: ${(raw.length / 1024).toFixed(1)} KB, ${(gzipSync(raw).length / 1024).toFixed(1)} KB gzip; ${roads.map(r => r.length).join('/')} road runs, ${rail.length} rail, ${water.length} water rings, ${cams.length} cameras, labels ${labels.map(l => l[0]).join(', ')}`)
