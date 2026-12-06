// The admin's agents as the Machine's assets. Only counts by kind come in (/api/now), so the numbers are the Machine's
// own: ASSET 01 is the first it saw today (Tokyo's day), a number is never given out twice in a day, and when a kind's
// count drops its newest asset is the one released. Pure, so the tests can run it; useAssets() is in assets-live.ts

/** The kinds heyanpo counts, in the order the panel and channel 4 group them; any other kind follows, then `agent` */
export const KNOWN = ['claude', 'codex', 'gemini', 'alma'] as const

export interface Asset {
  no: number
  k: string
  /** when it was first seen, ms */
  t: number
}
export interface Roster {
  /** Tokyo's day the numbers belong to */
  d: string
  next: number
  live: Asset[]
}

export function order(k: string) {
  const i = (KNOWN as readonly string[]).indexOf(k)
  return i >= 0
    ? i
    : k === 'agent'
      ? 99
      : 50
}
export const byKind = (a: Asset, b: Asset) => order(a.k) - order(b.k) || a.k.localeCompare(b.k) || a.no - b.no

/** A box placed in a fixed field: moved by transform only, so nothing it does counts as a layout shift */
export interface Place {
  x: number
  y: number
  w: number
  h: number
}
export const at = (p: Place) => ({ transform: `translate(${p.x}px, ${p.y}px)`, width: `${p.w}px`, height: `${p.h}px` })

/**
 * A sheet: a label per kind in a column of `lw`, its assets in rows of `per` at pitch `px` by `py`, cells `w` by `h`;
 * a group is at least `min` tall so its label fits. `shown` caps how many of each kind are drawn
 */
export function sheet<T extends { no: number }>(groups: { k: string, items: T[] }[], o: { lw: number, per: number, px: number, py: number, w: number, h: number, gap: number, min: number, shown?: number[] }) {
  const place = new Map<number, Place>()
  const labels: (Place & { k: string, more: number })[] = []
  let y = 0
  groups.forEach((g, gi) => {
    const shown = o.shown?.[gi] ?? g.items.length
    const rowsH = Math.ceil(shown / o.per) * o.py
    const off = Math.max(0, (o.min - rowsH) / 2)
    labels.push({
      k: g.k,
      more: g.items.length - shown,
      x: 0,
      y,
      w: o.lw - 8,
      h: Math.max(o.min, o.py),
    })
    g.items.slice(0, shown).forEach((a, j) => place.set(a.no, {
      x: o.lw + (j % o.per) * o.px,
      y: y + off + Math.floor(j / o.per) * o.py,
      w: o.w,
      h: o.h,
    }))
    y += Math.max(o.min, rowsH) + o.gap
  })
  return { place, labels }
}

/** The live counts by kind; agents heyanpo counts without a kind are `agent` */
export function counts(agents: { n: number, kinds: Record<string, number> } | null | undefined) {
  if (!agents)
    return null
  const out: Record<string, number> = {}
  let known = 0
  for (const [k, n] of Object.entries(agents.kinds)) {
    if (n > 0) {
      out[k] = n
      known += n
    }
  }
  if (agents.n > known)
    out.agent = agents.n - known
  return out
}

/** One update: the roster after `want` (counts by kind) was seen at `t`, what came and what went */
export function step(r: Roster | null, want: Record<string, number>, day: string, t: number) {
  let live = r?.live ?? []
  let next = r?.next ?? 1
  // a new day in Tokyo: whoever is still at work is numbered again from 01, in the order they came
  if (r && r.d !== day) {
    live = [...live].sort((a, b) => a.no - b.no).map((a, i) => ({ ...a, no: i + 1 }))
    next = live.length + 1
  }
  const came: Asset[] = []
  const went: Asset[] = []
  const kinds = [
    ...new Set([
      ...live.map(a => a.k),
      ...Object.keys(want),
    ]),
  ]
    .sort((a, b) => order(a) - order(b) || a.localeCompare(b))
  for (const k of kinds) {
    const have = live.filter(a => a.k === k).sort((a, b) => a.no - b.no)
    const n = want[k] ?? 0
    if (n < have.length)
      went.push(...have.slice(n))
    for (let i = have.length; i < n; i++)
      came.push({ no: next++, k, t })
  }
  const gone = new Set(went.map(a => a.no))
  return {
    r: {
      d: day,
      next,
      live: [
        ...live.filter(a => !gone.has(a.no)),
        ...came,
      ],
    } as Roster,
    came,
    went,
  }
}

/** Dev only: `30` is thirty of mixed kinds (one unknown to the site, to show the plain mark); `claude:5,pi:2` exact */
export function fake(spec: string) {
  spec = spec.trim()
  if (/^\d+$/.test(spec))
    return mix(+spec)
  const out: Record<string, number> = {}
  for (const part of spec.split(',')) {
    const [k, n] = part.split(':')
    if (k?.trim() && Number(n) > 0)
      out[k.trim().toLowerCase()] = Math.floor(Number(n))
  }
  return out
}
const MIX: [string, number][] = [
  ['claude', 0.5],
  ['codex', 0.25],
  ['gemini', 0.1],
  ['alma', 0.1],
  ['pi', 0.05],
]
export function mix(n: number) {
  const share = MIX.map(([k, w]) => ({
    k,
    f: n * w,
    n: Math.floor(n * w),
  }))
  let left = n - share.reduce((s, x) => s + x.n, 0)
  for (const x of [...share].sort((a, b) => (b.f - b.n) - (a.f - a.n))) {
    if (left-- <= 0)
      break
    x.n++
  }
  return Object.fromEntries(share.filter(x => x.n).map(x => [x.k, x.n]))
}

/** The height of a sheet: one kind per group of rows, `per` cells of pitch `p` to a row, each group at least `min` */
export function sheetH(groups: number[], per: number, p: number, gap: number, min = 0) {
  return groups.reduce((s, n) => s + Math.max(min, Math.ceil(n / Math.max(1, per)) * p), 0) + (groups.length - 1) * gap
}

/**
 * The census: the largest cell pitch from `pitches` at which every kind's rows fit in `h` (`gap` between kinds), and
 * how many of each kind are drawn; past what the smallest pitch holds, the biggest kinds give up rows first
 */
export function census(groups: number[], w: number, h: number, pitches: number[], gap: number, min = 0) {
  const fits = (g: number[], p: number, per: number) => sheetH(g, per, p, gap, min) <= h
  for (const p of pitches) {
    const per = Math.max(1, Math.floor(w / p))
    if (fits(groups, p, per))
      return { pitch: p, per, shown: groups }
  }
  const p = pitches.at(-1)!
  const per = Math.max(1, Math.floor(w / p))
  const shown = [...groups]
  while (!fits(shown, p, per)) {
    const i = shown.indexOf(Math.max(...shown))
    if (shown[i] <= per)
      break
    shown[i] = (Math.ceil(shown[i] / per) - 1) * per
  }
  return { pitch: p, per, shown }
}

/** A cat of the house, questioned: the Machine files it as it filed Bear, an asset of the team, and no threat */
export function catFile(c: { en: string, zh: string }, i: number, of: number) {
  return `ASSET ${i + 1} OF ${of} · CAT · ${c.en} ${c.zh} · KEEPS THE HOUSE · THREAT: NONE`
}
