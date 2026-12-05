// The Machine's memory without its data: the tokens BM25 counts, the fusion of two rankings, the int8 vectors and
// LOCATE. No imports, no network: scripts/machine-index.ts builds with it, api/_lib/memory.ts searches with it, and the
// CRT (src/logics/locate.ts) locates with it in the browser

// English words that rank nothing, and the Admin's own name: on this site every record is his
const STOP = new Set('a an and are as at be by did do does for from how i in is it me my of on or so that the this to was what when where which who why with you pseudoyu yu'.split(' '))

/** Latin words lowercased, CJK as character bigrams (a lone character stands for itself) */
export function tokens(s: string) {
  const out: string[] = []
  for (const run of s.toLowerCase().match(/[a-z0-9]+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu) ?? []) {
    if (/^[a-z0-9]/.test(run)) {
      if (!STOP.has(run))
        out.push(run)
    }
    else if (run.length === 1) {
      out.push(run)
    }
    else {
      for (let i = 0; i < run.length - 1; i++)
        out.push(run.slice(i, i + 2))
    }
  }
  return out
}

/** Reciprocal rank fusion: each list ranked best first; an id's score is the sum of 1 / (k + rank) */
export function rrf(lists: number[][], k = 60) {
  const score = new Map<number, number>()
  for (const list of lists)
    list.forEach((id, r) => score.set(id, (score.get(id) ?? 0) + 1 / (k + r + 1)))
  return [...score].sort((a, b) => b[1] - a[1])
}

/** A vector as int8 and the one scale that brings it back */
export function quantise(v: ArrayLike<number>) {
  let max = 0
  for (let i = 0; i < v.length; i++)
    max = Math.max(max, Math.abs(v[i]))
  const scale = max / 127 || 1
  const q = new Int8Array(v.length)
  for (let i = 0; i < v.length; i++)
    q[i] = Math.round(v[i] / scale)
  return { q, scale }
}

/** The dot product of a float query with the int8 vector at `at` */
export function dot8(query: ArrayLike<number>, vecs: Int8Array, at: number, scale: number) {
  let s = 0
  for (let i = 0; i < query.length; i++)
    s += query[i] * vecs[at + i]
  return s * scale
}

/** BM25 postings as stored: doc deltas in base 36, ":tf" when more than once, comma separated */
export function postings(s: string) {
  const out: [number, number][] = []
  let doc = 0
  for (const p of s.split(',')) {
    const [d, tf] = p.split(':')
    doc += Number.parseInt(d, 36)
    out.push([
      doc,
      tf
        ? +tf
        : 1,
    ])
  }
  return out
}
export function encodePostings(list: [number, number][]) {
  let prev = 0
  return list.map(([d, tf]) => {
    const s = (d - prev).toString(36) + (tf > 1
      ? `:${tf}`
      : '')
    prev = d
    return s
  }).join(',')
}

export interface Bm25 { k1: number, b: number, n: number, avgdl: number, dl: number[], terms: Record<string, string> }

/**
 * BM25 over the docs in order. `prune`, for the site's own index: a CJK pair in one doc only (mostly the seam between
 * two words) and a term in more than one doc in twenty (it ranks next to nothing) are left out; Latin words in one doc stay
 */
export function bm25Of(texts: string[], prune = false): Bm25 {
  const post = new Map<string, [number, number][]>()
  const dl: number[] = []
  texts.forEach((text, i) => {
    const toks = tokens(text)
    dl.push(toks.length)
    const tf = new Map<string, number>()
    for (const t of toks)
      tf.set(t, (tf.get(t) ?? 0) + 1)
    for (const [t, n] of tf) {
      const p = post.get(t) ?? []
      p.push([i, n])
      post.set(t, p)
    }
  })
  const terms: Record<string, string> = {}
  for (const [t, p] of post) {
    if (!prune || (p.length <= texts.length / 20 && (p.length > 1 || /^[a-z0-9]/.test(t))))
      terms[t] = encodePostings(p)
  }
  const avgdl = dl.reduce((a, b) => a + b, 0) / Math.max(1, dl.length)
  return {
    k1: 1.2,
    b: 0.75,
    n: texts.length,
    avgdl: +avgdl.toFixed(2),
    dl,
    terms,
  }
}

/** The best `k` docs for a query, as [doc, score] */
export function bm25Top(idx: Bm25, q: string, k = 50) {
  const score = new Map<number, number>()
  for (const t of new Set(tokens(q))) {
    const s = idx.terms[t]
    if (!s)
      continue
    const list = postings(s)
    const idf = Math.log(1 + (idx.n - list.length + 0.5) / (list.length + 0.5))
    for (const [d, tf] of list)
      score.set(d, (score.get(d) ?? 0) + idf * tf * (idx.k1 + 1) / (tf + idx.k1 * (1 - idx.b + idx.b * idx.dl[d] / idx.avgdl)))
  }
  return [...score].sort((a, b) => b[1] - a[1]).slice(0, k)
}

export type Kind = 'pet' | 'object' | 'place' | 'food' | 'screen' | 'person' | 'project'
export interface Sighting {
  no: number
  date: string | null
  /** an image id in `imgs`, or null when the record only names it */
  img: string | null
  /** [ymin, xmin, ymax, xmax], 0–1000 */
  box: number[] | null
}
export interface Entity {
  key: string
  names: string[]
  kind: Kind
  /** what the CRT calls it, e.g. FELINE */
  cls?: string
  sightings: Sighting[]
  first: string | null
  last: string | null
}
export interface EntityImage {
  src: string
  /** the record path, at the image's section */
  path: string
  caption: string
  w: number
  h: number
  /** the other subjects' boxes, drawn white */
  others?: number[][]
}
export interface Entities {
  entities: Entity[]
  imgs: Record<string, EntityImage>
}
export interface RecordRef { no: number, path: string, title: string, date: string }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Whether a name is in the text: a Latin name as a whole word, any case; a CJK one anywhere */
export function hasName(text: string, name: string) {
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(name))
    return text.includes(name)
  return new RegExp(`(?:^|[^a-z0-9])${esc(name.toLowerCase())}(?:[^a-z0-9]|$)`).test(text.toLowerCase())
}

/** The entities a text names, the longest name first */
export function named(ents: Entity[], text: string) {
  const hits: [Entity, number][] = []
  for (const e of ents) {
    const len = Math.max(0, ...e.names.filter(n => hasName(text, n)).map(n => n.length))
    if (len)
      hits.push([e, len])
  }
  return hits.sort((a, b) => b[1] - a[1]).map(([e]) => e)
}

// what a visitor types around the name
const ASK_HEAD = /^\s*(?:locate|find|where\s+(?:is|are)|where's|定位|寻找)\s*/i
const ASK_TAIL = /(?:在哪[里儿]?|去哪了)?[\s?？!！。.]*$/

export interface Located {
  entity: string
  key: string
  kind: Kind
  cls?: string
  sightings: number
  first: string | null
  last: string | null
  photos: { id: string, src: string, box: number[] | null, others: number[][], w: number, h: number, no: number, path: string, date: string | null, caption: string }[]
  records: RecordRef[]
}

/** The subject a query asks for by its name alone, with at most the words that ask where it is; null otherwise */
export function asked(ents: Entity[], q: string) {
  const s = q.replace(ASK_HEAD, '').replace(ASK_TAIL, '').trim().toLowerCase()
  return ents.find(e => e.names.some(n => n.toLowerCase() === s)) ?? null
}

/** LOCATE: the subject a question names, its sightings, its newest 6 photos and newest 5 records; null if it names none */
export function locateIn(data: Entities, q: string, rec: (no: number) => RecordRef | undefined): Located | null {
  const e = named(data.entities, q.replace(ASK_HEAD, '').replace(ASK_TAIL, ''))[0]
  if (!e)
    return null
  const newest = (a: Sighting, b: Sighting) => (b.date ?? '').localeCompare(a.date ?? '') || b.no - a.no
  const seen = e.sightings.filter(s => s.img && data.imgs[s.img]).sort(newest)
  const photos = seen.slice(0, 6).map((s) => {
    const im = data.imgs[s.img!]
    return {
      id: s.img!,
      src: im.src,
      box: s.box,
      others: im.others ?? [],
      w: im.w,
      h: im.h,
      no: s.no,
      path: im.path,
      date: s.date,
      caption: im.caption,
    }
  })
  const nos = [
    ...new Set(e.sightings.filter(s => s.no > 0).sort(newest).map(s => s.no)),
  ]
  return {
    entity: e.names[0],
    key: e.key,
    kind: e.kind,
    cls: e.cls,
    sightings: e.sightings.length,
    first: e.first,
    last: e.last,
    photos,
    records: nos.map(rec).filter((r): r is RecordRef => !!r).slice(0, 5),
  }
}
