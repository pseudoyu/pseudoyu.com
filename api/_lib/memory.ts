// The Machine's memory at run time: search and LOCATE over the index scripts/machine-index.ts writes to api/_data/index.
// Loaded once per cold start. The only network call is the query's vector (embedQuery); without a key, or if it is slow
// or fails, search answers from BM25 alone
import type { Bm25, Entities, RecordRef } from './memory-core.js'
import { readFileSync } from 'node:fs'
import bm25 from '../_data/index/bm25.json' with { type: 'json' }
import chunks from '../_data/index/chunks.json' with { type: 'json' }
import entities from '../_data/index/entities.json' with { type: 'json' }
import images from '../_data/index/images.json' with { type: 'json' }
import vec from '../_data/index/vec.json' with { type: 'json' }
import data from '../_data/records.json' with { type: 'json' }
import { asked, bm25Top, dot8, hasName, locateIn, rrf, tokens } from './memory-core.js'

export { tokens }

const EMBED = 'gemini-embedding-2'
const DIMS = 256
const TIMEOUT = 600

export interface Chunk { id: string, no: number, heading: string, anchor: string, text: string }
export interface Image {
  id: string
  src: string
  no: number
  path: string
  date: string | null
  caption: string
  subjects: { label: string, name: string | null, box: number[] }[]
  w: number
  h: number
}
export interface MemoryData {
  chunks: Chunk[]
  images: Image[]
  entities: Entities
  bm25: Bm25
  vec: { dims: number, ids: string[], scales: number[] }
  /** the vectors, int8, `dims` each in the order of vec.ids; null and search is BM25 only */
  bin: Int8Array | null
  records: RecordRef[]
}
export interface Hit {
  type: 'chunk' | 'image'
  id: string
  no: number
  path: string
  title: string
  date: string | null
  heading?: string
  text?: string
  src?: string
  caption?: string
  boxes?: { label: string, name: string | null, box: number[] }[]
  score: number
}
type Embed = (q: string) => Promise<ArrayLike<number> | null>

// the query vectors already asked for, newest last
const lru = new Map<string, Float32Array>()
/** The query's vector from gemini-embedding-2, or null without a key, after `timeout` ms, or on any failure */
export async function embedQuery(q: string, { key = process.env.GEMINI_API_KEY, timeout = TIMEOUT } = {}) {
  const hit = lru.get(q)
  if (hit) {
    lru.delete(q)
    lru.set(q, hit)
    return hit
  }
  if (!key)
    return null
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${EMBED}:embedContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeout),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        content: {
          parts: [
            { text: `task: search result | query: ${q}` },
          ],
        },
        output_dimensionality: DIMS,
      }),
    })
    if (!r.ok)
      return null
    const values = (await r.json() as { embedding?: { values?: number[] } }).embedding?.values
    if (values?.length !== DIMS)
      return null
    const v = Float32Array.from(values)
    lru.set(q, v)
    if (lru.size > 64)
      lru.delete(lru.keys().next().value!)
    return v
  }
  catch {
    return null
  }
}

/** Search and LOCATE over one index; the site's own is `search` and `locate` below */
export function createMemory(d: MemoryData, embed: Embed = embedQuery) {
  const byNo = new Map(d.records.map(r => [r.no, r]))
  const rec = (no: number): RecordRef => byNo.get(no) ?? {
    no,
    path: '/photos',
    title: 'Photos',
    date: '',
  }
  const chunkOf = new Map(d.chunks.map(c => [`c:${c.id}`, c]))
  const imageOf = new Map(d.images.map(i => [`i:${i.id}`, i]))
  const docOf = new Map(d.vec.ids.map((id, i) => [id, i]))

  function hit(doc: number, score: number): Hit | null {
    const id = d.vec.ids[doc]
    const c = chunkOf.get(id)
    if (c) {
      const r = rec(c.no)
      return {
        type: 'chunk',
        id: c.id,
        no: c.no,
        path: r.path + (c.anchor
          ? `#${c.anchor}`
          : ''),
        title: r.title,
        date: r.date || null,
        heading: c.heading,
        text: c.text,
        score,
      }
    }
    const im = imageOf.get(id)
    if (im) {
      const r = rec(im.no)
      return {
        type: 'image',
        id: im.id,
        no: im.no,
        path: im.path,
        title: r.title,
        date: im.date,
        src: im.src,
        caption: im.caption,
        boxes: im.subjects.map(({ label, name, box }) => ({ label, name, box })),
        score,
      }
    }
    return null
  }

  /** BM25 top 50 and vector top 50, fused by reciprocal rank; a query that is a subject's name puts its sightings first */
  async function search(q: string, { k = 8, kinds }: { k?: number, kinds?: Hit['type'][] } = {}) {
    const lists = [
      bm25Top(d.bm25, q, 50).map(([doc]) => doc),
    ]
    // the Admin's own name says nothing on his site, and it pulls the vector to screenshots of his profiles
    const vq = q.replace(/\bpseudoyu(?:'s)?\b/gi, ' ').replace(/\s+/g, ' ').trim() || q
    const qv = d.bin
      ? await embed(vq)
      : null
    if (qv && d.bin) {
      const dims = d.vec.dims
      const sims = d.vec.ids.map((_, i) => [
        i,
        dot8(qv, d.bin!, i * dims, d.vec.scales[i]),
      ] as const)
      lists.push(sims.sort((a, b) => b[1] - a[1]).slice(0, 50).map(([i]) => i))
    }
    let ranked = rrf(lists)
    // a subject asked for by its name alone ("捏捏", "locate tokyo"): its photos and the chunks that name it lead
    const e = asked(d.entities.entities, q)
    if (e) {
      const lead = new Set<number>()
      for (const s of e.sightings) {
        const i = s.img
          ? docOf.get(`i:${s.img}`)
          : undefined
        if (i != null)
          lead.add(i)
      }
      d.chunks.forEach((c) => {
        const i = docOf.get(`c:${c.id}`)
        if (i != null && e.names.some(n => hasName(`${c.heading}\n${c.text}`, n)))
          lead.add(i)
      })
      const score = new Map(ranked)
      const first = [...lead].map(i => [i, score.get(i) ?? 0] as [number, number]).sort((a, b) => b[1] - a[1] || (hit(b[0], 0)?.date ?? '').localeCompare(hit(a[0], 0)?.date ?? ''))
      ranked = [
        ...first,
        ...ranked.filter(([i]) => !lead.has(i)),
      ]
    }
    const out: Hit[] = []
    for (const [doc, score] of ranked) {
      const h = hit(doc, +score.toFixed(5))
      if (h && (!kinds || kinds.includes(h.type)))
        out.push(h)
      if (out.length >= k)
        break
    }
    return out
  }

  return {
    search,
    /** LOCATE: the subject the question names, or null; no network */
    locate: (q: string) => locateIn(d.entities, q, no => byNo.get(no)),
  }
}

function load(): MemoryData {
  let bin: Int8Array | null = null
  try {
    const buf = readFileSync(new URL('../_data/index/vec.bin', import.meta.url))
    bin = new Int8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  }
  catch {}
  return {
    chunks: chunks as Chunk[],
    images: images as Image[],
    entities: entities as Entities,
    bm25: bm25 as Bm25,
    vec,
    bin,
    records: data.records,
  }
}
let mem: ReturnType<typeof createMemory> | null = null
const memory = () => mem ??= createMemory(load())

/** The best `k` chunks and images for a question */
export function search(q: string, o?: { k?: number, kinds?: Hit['type'][] }) {
  return memory().search(q, o)
}
/** The subject a question names: its sightings, newest 6 photos and newest 5 records; null if it names none */
export function locate(q: string) {
  return memory().locate(q)
}
