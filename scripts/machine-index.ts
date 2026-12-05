// The Machine's memory (api/_lib/memory.ts): every record cut into sections, every image captioned and boxed by a
// vision model, the subjects it names, vectors and BM25 over all of it. Run by hand, the output committed:
//   MACHINE_BLOCK="…" GEMINI_API_KEY="…" npx tsx scripts/machine-index.ts
// What the models said is cached in scripts/.machine-index-cache, so a rerun only pays for what changed. Terms in
// MACHINE_BLOCK keep a chunk or a caption out entirely; they are never written anywhere
import type { Entities, Entity, EntityImage, Kind, Sighting } from '../api/_lib/memory-core'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import fg from 'fast-glob'
import fs from 'fs-extra'
import matter from 'gray-matter'
import sharp from 'sharp'
import { bm25Of, hasName, quantise } from '../api/_lib/memory-core'
import { slugify } from './slugify'

const OUT = 'api/_data/index'
const CACHE = 'scripts/.machine-index-cache'
const BUDGET = 3 * 1024 * 1024
const API = 'https://generativelanguage.googleapis.com/v1beta/models'
const EMBED = 'gemini-embedding-2'
const VISION = 'gemini-3.8-flash'
const DIMS = 256
// bump when the caption prompt or schema changes: every caption is asked again
const PROMPT_V = 1

// ---- the hand list: the cats, Yu's own projects, the cities. Public handles only; never a private person ----
const HAND: { key: string, names: string[], kind: Kind, cls?: string }[] = [
  {
    key: 'nienie',
    names: ['捏捏', 'nienie', 'Nienie'],
    kind: 'pet',
    cls: 'ASSET (FELINE)',
  },
  {
    key: 'fanfan',
    names: ['饭饭', 'fanfan', 'Fanfan'],
    kind: 'pet',
    cls: 'ASSET (FELINE)',
  },
  {
    key: 'tuantuan',
    names: ['团团', 'tuantuan', 'Tuantuan'],
    kind: 'pet',
    cls: 'ASSET (FELINE)',
  },
  {
    key: 'nf-studio',
    names: ['NF Studio', 'NFT 捏饭团', '捏饭团'],
    kind: 'project',
  },
  {
    key: 'yu-tools',
    names: ['yu-tools'],
    kind: 'project',
  },
  {
    key: 'pseudoyu-com',
    names: ['pseudoyu.com'],
    kind: 'project',
  },
  {
    key: 'suqian',
    names: ['宿迁', 'Suqian'],
    kind: 'place',
    cls: 'CITY',
  },
  {
    key: 'hangzhou',
    names: ['杭州', 'Hangzhou'],
    kind: 'place',
    cls: 'CITY',
  },
  {
    key: 'hong-kong',
    names: ['香港', 'Hong Kong', 'HKU', '港大'],
    kind: 'place',
    cls: 'CITY',
  },
  {
    key: 'beijing',
    names: ['北京', 'Beijing'],
    kind: 'place',
    cls: 'CITY',
  },
  {
    key: 'tokyo',
    names: ['东京', 'Tokyo', '東京'],
    kind: 'place',
    cls: 'CITY',
  },
  {
    key: 'asakusa',
    names: ['浅草', 'Asakusa'],
    kind: 'place',
    cls: 'DISTRICT',
  },
]
// a name that reads like a person's is never an entity unless the hand list has it
const SURNAMES = new Set([...'王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤'])
function personish(name: string) {
  if (/^\p{Script=Han}{2,3}$/u.test(name))
    return SURNAMES.has(name[0]) && name[0] !== name[1]
  return /^[A-Z][a-z]+(?: [A-Z][a-z]+){1,2}$/.test(name)
}

// ---- the blocklist ----
const BLOCK = (process.env.MACHINE_BLOCK ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
export function blocked(text: string, block = BLOCK) {
  const t = text.toLowerCase()
  return block.some(b => t.includes(b))
}

// ---- 1. chunks ----
export interface Chunk { id: string, no: number, heading: string, anchor: string, text: string }
export interface Img { id: string, src: string, no: number, path: string, date: string | null, alt: string, heading: string, title: string, before: string, after: string }

/** Markdown as plain text: images by their alt, links by their words, no HTML, no URLs, no markup */
function plain(s: string) {
  return s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, (_, alt: string) => ` ${alt.replace(/[_-]+/g, ' ')} `)
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s*(?:[-*+]|\d+\.|>+)\s+/gm, '')
    .replace(/[`*_~|#]+/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim()
}
const IMG = /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g

/** Cuts text longer than `max` at sentence ends, then hard */
function pieces(s: string, max = 500) {
  if (s.length <= max)
    return [s]
  const out: string[] = []
  let cur = ''
  for (const sent of s.match(/[^。！？!?.\n]+[。！？!?.\n]*/g) ?? [s]) {
    if (cur && cur.length + sent.length > max) {
      out.push(cur)
      cur = ''
    }
    cur += sent
    while (cur.length > max * 1.4) {
      out.push(cur.slice(0, max))
      cur = cur.slice(max)
    }
  }
  if (cur.trim())
    out.push(cur)
  return out
}

/** A record's markdown as section chunks of about 500 characters, and its images with what is around them */
export function chunkRecord(md: string, rec: { no: number, path: string, title: string, date: string | null }, block = BLOCK) {
  const body = matter(md).content
  // paragraphs, by section; code blocks longer than 10 lines go
  const blocks: { heading: string, anchor: string, raw: string }[] = []
  const stack: string[] = []
  let anchor = ''
  let para: string[] = []
  let fence: string[] | null = null
  const flush = () => {
    if (para.join('').trim()) {
      blocks.push({
        heading: stack.filter(Boolean).join(' › '),
        anchor,
        raw: para.join('\n'),
      })
    }
    para = []
  }
  for (const line of body.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      if (fence) {
        if (fence.length <= 10)
          para.push(...fence)
        fence = null
        flush()
      }
      else {
        flush()
        fence = []
      }
      continue
    }
    if (fence) {
      fence.push(line)
      continue
    }
    const h = /^(#{1,6})\s+(\S.*)$/.exec(line)
    if (h) {
      flush()
      const words = plain(h[2]).replace(/\s+/g, ' ').trim()
      stack.length = h[1].length - 1
      stack[h[1].length - 1] = words
      anchor = slugify(words)
      continue
    }
    if (!line.trim())
      flush()
    else
      para.push(line)
  }
  flush()

  const chunks: Chunk[] = []
  const imgs: Img[] = []
  const texts = blocks.map(b => plain(b.raw.replace(IMG, '')))
  blocks.forEach((b, i) => {
    for (const m of b.raw.matchAll(IMG)) {
      const near = (d: number) => {
        for (let j = i + d; j >= 0 && j < blocks.length && blocks[j].heading === b.heading; j += d) {
          if (texts[j])
            return texts[j].slice(0, 300)
        }
        return ''
      }
      const src = m[2]
      if (!/^https?:\/\//.test(src))
        continue
      imgs.push({
        id: createHash('sha1').update(`${rec.no}|${src}`).digest('hex').slice(0, 10),
        src,
        no: rec.no,
        path: rec.path + (b.anchor
          ? `#${b.anchor}`
          : ''),
        date: rec.date,
        alt: m[1],
        heading: b.heading,
        title: rec.title,
        before: texts[i] || near(-1),
        after: near(1),
      })
    }
  })
  // paragraphs of one section, gathered to about 500 characters; a section too short to stand alone (a link, a line)
  // runs on into the next, under the first one's heading, with the next one's name as a line
  let k = 0
  let cur = ''
  let head = ''
  let anc = ''
  const emit = () => {
    const text = cur.trim()
    cur = ''
    if (!text || blocked(`${rec.title}\n${head}\n${text}`, block))
      return
    chunks.push({
      id: `${rec.no}-${k++}`,
      no: rec.no,
      heading: head,
      anchor: anc,
      text,
    })
  }
  for (let i = 0; i < blocks.length;) {
    const { heading, anchor: a } = blocks[i]
    const parts: string[] = []
    for (; i < blocks.length && blocks[i].heading === heading; i++) {
      if (texts[i])
        parts.push(...pieces(texts[i]))
    }
    if (!parts.length)
      continue
    if (cur.length >= 150)
      emit()
    if (cur) {
      cur += `\n${heading.split(' › ').pop()}`
    }
    else {
      head = heading
      anc = a
    }
    for (const p of parts) {
      if (cur && cur.length + p.length > 600 && cur.length >= 200) {
        emit()
        head = heading
        anc = a
      }
      cur += (cur ? '\n' : '') + p
    }
  }
  emit()
  return { chunks, imgs }
}

// ---- the models, cached ----
const cost = {
  vision: 0,
  embed: 0,
  tokens: 0,
  fetched: 0,
  cached: 0,
}
const sha1 = (s: string) => createHash('sha1').update(s).digest('hex')
async function cached<T>(kind: string, key: string, make: () => Promise<T>): Promise<T> {
  const file = `${CACHE}/${kind}/${sha1(key)}.json`
  if (await fs.pathExists(file)) {
    cost.cached++
    return fs.readJson(file)
  }
  const v = await make()
  // an image that couldn't be fetched is asked again next time
  if (!String((v as { skip?: string })?.skip ?? '').startsWith('fetch'))
    await fs.outputJson(file, v)
  return v
}
async function call(url: string, body: unknown) {
  for (let i = 0; ; i++) {
    // a per-minute quota says how long to wait; otherwise 1, 2, 4… seconds
    let wait = 1000 * 2 ** i * (1 + Math.random())
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90e3),
      })
      if (r.ok)
        return await r.json() as Record<string, any>
      const text = await r.text()
      // the key is in a header, never in what is printed
      if (i >= 7 || ![408, 429, 500, 502, 503, 504].includes(r.status))
        throw new Error(`${r.status} ${text.slice(0, 200)}`)
      const delay = /"retryDelay":\s*"(\d+(?:\.\d+)?)s"/.exec(text)
      if (r.status === 429) {
        wait = Math.max(wait, delay
          ? +delay[1] * 1000 + 1000
          : 30e3)
      }
    }
    catch (e) {
      if (i >= 7 || (e instanceof Error && /^\d{3} /.test(e.message)))
        throw e
    }
    await new Promise(r => setTimeout(r, wait))
  }
}
async function pool<T, R>(items: T[], n: number, fn: (t: T, i: number) => Promise<R>) {
  const out: R[] = Array.from({ length: items.length })
  let next = 0
  let done = 0
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
      if (++done % 100 === 0)
        console.log(`  ${done}/${items.length}`)
    }
  }))
  return out
}

interface Subject { label: string, name: string | null, kind: Kind, box: number[] }
interface Caption { caption: string, caption_zh: string, chat: boolean, subjects: Subject[], place: string | null, w: number, h: number, skip?: string }

const KNOWN = HAND.map(h => `${h.names[0]} (${h.names.slice(1).join(', ')})`).join('; ')
// where the text names 饭饭 or 团团, the photo often has two cats: the model may tell them apart by what the text says of
// each. Only these images get the line, so every other caption keeps its cache
const TWO = `
Two cats: if the context names two cats or more and the image shows exactly two cats, name each one only by a cue the text gives (its colour, size, coat, or which one does what); with no such cue, name both null.`
function pair(im: Img) {
  const ctx = [
    im.title,
    im.heading,
    im.alt,
    im.before,
    im.after,
  ].join('\n')
  return HAND.filter(h => h.key === 'fanfan' || h.key === 'tuantuan').some(h => h.names.some(n => hasName(ctx, n)))
}
function prompt(im: Img) {
  return `You caption images from a personal blog for its search index.

Context from the post, the only source of names:
Post title: ${im.title}
Section: ${im.heading || '(none)'}
Alt text: ${im.alt || '(none)'}
Text before: ${im.before || '(none)'}
Text after: ${im.after || '(none)'}
Canonical forms of names the context may use: ${KNOWN}.

Return JSON:
- caption: one line in English, what the image shows, at most 20 words.
- caption_zh: the same line in Chinese.
- chat: true if the image is a screenshot of a chat or messaging conversation.
- subjects: the main things in the image, at most 6, each with
  - label: 1 to 3 English words.
  - kind: pet, object, place, food, screen or person.
  - box: [ymin, xmin, ymax, xmax] normalised to 0-1000, tight around the subject.
  - name: only when the context above names this subject and makes clear which one it is (for example the alt text, or the only animal the text names); use the canonical form when listed; otherwise null. Never guess a name from how something looks.
- place: a city or landmark the context names for this image, else null.
People: kind person and name null, always. Do not describe faces, and never guess who anyone is.${pair(im)
  ? TWO
  : ''}`
}
const SCHEMA = {
  type: 'object',
  properties: {
    caption: { type: 'string' },
    caption_zh: { type: 'string' },
    chat: { type: 'boolean' },
    subjects: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          name: {
            type: ['string', 'null'],
          },
          kind: {
            type: 'string',
            enum: [
              'pet',
              'object',
              'place',
              'food',
              'screen',
              'person',
            ],
          },
          box: {
            type: 'array',
            items: { type: 'integer' },
          },
        },
        required: ['label', 'name', 'kind', 'box'],
      },
    },
    place: {
      type: ['string', 'null'],
    },
  },
  required: [
    'caption',
    'caption_zh',
    'chat',
    'subjects',
    'place',
  ],
}

async function caption(im: Img): Promise<Caption> {
  const ctx = prompt(im)
  return cached('vision', `${VISION}|${PROMPT_V}|${im.src}|${ctx}`, async () => {
    const empty = {
      caption: '',
      caption_zh: '',
      chat: false,
      subjects: [],
      place: null,
      w: 0,
      h: 0,
    }
    if (/\.gif$/i.test(im.src)) {
      const head = await fetch(im.src, { method: 'HEAD' }).catch(() => null)
      if (+(head?.headers.get('content-length') ?? 0) > 3e6)
        return { ...empty, skip: 'gif over 3 MB' }
    }
    // the image host resizes; when it can't, the original
    const get = (url: string) => fetch(url, {
      signal: AbortSignal.timeout(60e3),
    }).catch(() => null)
    let res = await get(`${im.src}?width=512`)
    if (!res?.ok)
      res = await get(im.src)
    if (!res?.ok)
      return { ...empty, skip: `fetch ${res?.status ?? 'failed'}` }
    cost.fetched++
    let jpg: Buffer
    let w: number
    let h: number
    try {
      const img = sharp(Buffer.from(await res.arrayBuffer()), { animated: false }).rotate()
      const out = await img.resize({
        width: 512,
        height: 512,
        fit: 'inside',
        withoutEnlargement: true,
      }).jpeg({ quality: 80 }).toBuffer({ resolveWithObject: true })
      jpg = out.data
      w = out.info.width
      h = out.info.height
    }
    catch {
      return { ...empty, skip: 'unreadable' }
    }
    if (Math.max(w, h) < 200)
      return { ...empty, w, h, skip: 'under 200px' }
    const j = await call(`${API}/${VISION}:generateContent`, {
      contents: [
        {
          parts: [
            {
              inline_data: {
                mime_type: 'image/jpeg',
                data: jpg.toString('base64'),
              },
            },
            { text: ctx },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema: SCHEMA,
        thinkingConfig: { thinkingLevel: 'low' },
      },
    })
    cost.vision++
    cost.tokens += j.usageMetadata?.totalTokenCount ?? 0
    const text = (j.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('')
    try {
      return {
        ...empty,
        ...JSON.parse(text),
        w,
        h,
      }
    }
    catch {
      return { ...empty, w, h, skip: 'no json' }
    }
  })
}

async function embed(texts: string[]) {
  const out: (number[] | null)[] = Array.from({ length: texts.length }).fill(null)
  const todo: number[] = []
  for (let i = 0; i < texts.length; i++) {
    const f = `${CACHE}/embed/${sha1(`${EMBED}|${DIMS}|${texts[i]}`)}.json`
    if (await fs.pathExists(f)) {
      out[i] = await fs.readJson(f)
      cost.cached++
    }
    else {
      todo.push(i)
    }
  }
  const batches: number[][] = []
  for (let i = 0; i < todo.length; i += 100)
    batches.push(todo.slice(i, i + 100))
  await pool(batches, 2, async (b) => {
    const j = await call(`${API}/${EMBED}:batchEmbedContents`, {
      requests: b.map(i => ({
        model: `models/${EMBED}`,
        content: {
          parts: [
            { text: texts[i] },
          ],
        },
        output_dimensionality: DIMS,
      })),
    })
    cost.embed++
    cost.tokens += j.usageMetadata?.totalTokenCount ?? j.usageMetadata?.promptTokenCount ?? 0
    for (const [n, i] of b.entries()) {
      const v = (j.embeddings[n].values as number[]).map(x => +x.toFixed(6))
      out[i] = v
      await fs.outputJson(`${CACHE}/embed/${sha1(`${EMBED}|${DIMS}|${texts[i]}`)}.json`, v)
    }
  })
  return out as number[][]
}

// ---- the run ----
async function run() {
  const t0 = Date.now()
  if (!process.env.GEMINI_API_KEY)
    throw new Error('GEMINI_API_KEY is not set')
  const { records } = await fs.readJson('api/_data/records.json') as { records: { no: number, path: string, title: string, date: string }[] }
  const byPath = new Map(records.map(r => [r.path, r]))
  const files = await fg(['pages/posts/**/*.md', 'pages/zh/**/*.md', 'pages/notes/**/*.md'])
  const chunks: Chunk[] = []
  const imgs: Img[] = []
  for (const file of files.sort()) {
    const path = `/${file.replace(/^pages\//, '').replace(/\.md$/, '').replace(/(?:^|\/)index$/, '')}`
    const rec = byPath.get(path)
    if (!rec)
      continue
    const r = chunkRecord(await fs.readFile(file, 'utf-8'), rec)
    chunks.push(...r.chunks)
    imgs.push(...r.imgs)
  }
  // the photos on /photos: no record, no date
  const photoFiles = [
    ...(await fs.readFile('photos/data.ts', 'utf-8')).matchAll(/^\s*'([^']+\.(?:jpe?g|png|webp))',?$/gim),
  ].map(m => m[1])
  for (const f of photoFiles) {
    const src = `https://image.pseudoyu.com/images/${f}`
    imgs.push({
      id: sha1(`0|${src}`).slice(0, 10),
      src,
      no: 0,
      path: '/photos',
      date: null,
      alt: f.replace(/\.\w+$/, ''),
      heading: '',
      title: 'Photos I have taken',
      before: '',
      after: '',
    })
  }
  console.log(`records ${byPath.size}, chunks ${chunks.length}, images ${imgs.length} (${photoFiles.length} photos)`)

  // ---- 2. captions ----
  const caps = await pool(imgs, 8, im => caption(im).catch((e) => {
    console.log(`  caption failed ${im.src}: ${String(e.message).slice(0, 120)}`)
    return null
  }))
  const recOf = (no: number) => records.find(r => r.no === no)
  interface ImgOut { id: string, src: string, no: number, path: string, date: string | null, alt: string, heading: string, caption: string, caption_zh: string, subjects: Subject[], place: string | null, w: number, h: number }
  const images: ImgOut[] = []
  const skipped: Record<string, number> = {}
  imgs.forEach((im, i) => {
    const c = caps[i]
    if (!c || c.skip) {
      skipped[c?.skip ?? 'failed'] = (skipped[c?.skip ?? 'failed'] ?? 0) + 1
      return
    }
    const ctx = [
      im.title,
      im.heading,
      im.alt,
      im.before,
      im.after,
    ].join('\n')
    const subjects = c.chat
      ? []
      : (c.subjects ?? []).slice(0, 6).filter(s => Array.isArray(s.box) && s.box.length === 4).map((s) => {
          let name = s.kind === 'person'
            ? null
            : (s.name?.trim() || null)
          // a name the context doesn't hold was guessed: it goes
          const hand = name
            ? HAND.find(h => h.names.some(n => n.toLowerCase() === name!.toLowerCase()))
            : undefined
          if (name && !(hand
            ? hand.names
            : [name]).some(n => hasName(ctx, n))) {
            name = null
          }
          return {
            label: s.label,
            name: hand ? hand.names[0] : name,
            kind: s.kind,
            box: s.box.map(v => Math.max(0, Math.min(1000, Math.round(v)))),
          }
        })
    const out = {
      id: im.id,
      src: im.src,
      no: im.no,
      path: im.path,
      date: im.date,
      alt: im.alt,
      heading: im.heading,
      caption: c.chat ? 'SCREEN' : c.caption,
      caption_zh: c.chat ? 'SCREEN' : c.caption_zh,
      subjects,
      place: c.chat ? null : c.place,
      w: c.w,
      h: c.h,
    }
    if (blocked([
      out.alt,
      out.heading,
      out.caption,
      out.caption_zh,
      out.place ?? '',
      ...subjects.map(s => `${s.label} ${s.name ?? ''}`),
    ].join('\n'))) {
      skipped.blocked = (skipped.blocked ?? 0) + 1
      return
    }
    images.push(out)
  })
  console.log(`captioned ${images.length}, skipped ${JSON.stringify(skipped)}`)

  // ---- 3. entities ----
  const ents = new Map<string, Entity>()
  for (const h of HAND) {
    ents.set(h.key, {
      key: h.key,
      names: h.names,
      kind: h.kind,
      cls: h.cls,
      sightings: [],
      first: null,
      last: null,
    })
  }
  // a subject the model named, not on the hand list: kept if it is no one's name, not a file's, and in two records or more
  const extra = new Map<string, { kind: Kind, nos: Set<number> }>()
  for (const im of images) {
    for (const s of im.subjects) {
      if (!s.name || HAND.some(h => h.names[0] === s.name) || personish(s.name) || /[_/\\]|\.\w{2,4}$/.test(s.name) || blocked(s.name))
        continue
      const e = extra.get(s.name) ?? {
        kind: s.kind,
        nos: new Set<number>(),
      }
      e.nos.add(im.no)
      extra.set(s.name, e)
    }
  }
  for (const [name, e] of extra) {
    if (e.nos.size >= 2) {
      ents.set(slugify(name) || name, {
        key: slugify(name) || name,
        names: [name],
        kind: e.kind,
        sightings: [],
        first: null,
        last: null,
      })
    }
  }
  const entImgs: Record<string, EntityImage> = {}
  for (const e of ents.values()) {
    const nos = new Set<number>()
    for (const im of images) {
      const s = im.subjects.find(s => s.name && e.names.includes(s.name))
      if (!s)
        continue
      e.sightings.push({
        no: im.no,
        date: im.date,
        img: im.id,
        box: s.box,
      })
      nos.add(im.no)
      entImgs[im.id] = {
        src: im.src,
        path: im.path,
        caption: im.caption,
        w: im.w,
        h: im.h,
        others: im.subjects.filter(o => o !== s && o.kind !== 'person').map(o => o.box).slice(0, 3),
      }
    }
    // records that name it without a photo of it: one sighting each
    for (const c of chunks) {
      if (nos.has(c.no) || !e.names.some(n => hasName(`${c.heading}\n${c.text}`, n)))
        continue
      nos.add(c.no)
      e.sightings.push({
        no: c.no,
        date: recOf(c.no)?.date ?? null,
        img: null,
        box: null,
      })
    }
    const dates = e.sightings.map(s => s.date).filter((d): d is string => !!d).sort()
    e.first = dates[0] ?? null
    e.last = dates[dates.length - 1] ?? null
    e.sightings.sort((a: Sighting, b: Sighting) => (b.date ?? '').localeCompare(a.date ?? ''))
  }
  const entities: Entities = {
    entities: [
      ...ents.values(),
    ].filter(e => e.sightings.length),
    imgs: entImgs,
  }

  // ---- 4. vectors: chunks, then the captioned images ----
  const docs = [
    ...chunks.map(c => ({ id: `c:${c.id}`, text: `title: ${recOf(c.no)?.title ?? ''} | text: ${c.heading
      ? `${c.heading}\n`
      : ''}${c.text}` })),
    ...images.filter(im => im.caption !== 'SCREEN').map(im => ({
      id: `i:${im.id}`,
      text: `title: ${recOf(im.no)?.title ?? 'Photos'} | text: ${im.caption}\n${im.caption_zh}${im.subjects.some(s => s.name)
        ? `\n${im.subjects.filter(s => s.name).map(s => `${s.name} (${s.label})`).join(', ')}`
        : ''}${im.place
        ? `\n${im.place}`
        : ''}`,
    })),
  ]
  const vecs = await embed(docs.map(d => d.text))
  const bin = new Int8Array(docs.length * DIMS)
  const scales: number[] = []
  vecs.forEach((v, i) => {
    const { q, scale } = quantise(v)
    bin.set(q, i * DIMS)
    scales.push(+scale.toPrecision(6))
  })

  // ---- 5. BM25: what the doc says, without the embedding's own prefix ----
  const bm25 = bm25Of(docs.map(d => d.text.replace(/^title: | \| text: /g, ' ')), true)

  // ---- 8. output, inside the budget ----
  await fs.ensureDir(OUT)
  const write = async (cut: number) => {
    const files: Record<string, string | Buffer> = {
      'chunks.json': JSON.stringify(chunks.map(c => ({
        ...c,
        text: c.text.slice(0, cut),
      }))),
      // what search hands back of an image; the rest went into its vector and BM25
      'images.json': JSON.stringify(images.map(im => ({
        id: im.id,
        src: im.src,
        no: im.no,
        path: im.path,
        date: im.date,
        caption: im.caption,
        subjects: im.subjects.map(s => ({ label: s.label, name: s.name, box: s.box })),
        w: im.w,
        h: im.h,
      }))),
      'entities.json': JSON.stringify(entities),
      'bm25.json': JSON.stringify(bm25),
      'vec.bin': Buffer.from(bin.buffer),
      'vec.json': JSON.stringify({
        dims: DIMS,
        model: EMBED,
        ids: docs.map(d => d.id),
        scales,
      }),
    }
    const sizes = Object.fromEntries(Object.entries(files).map(([k, v]) => [
      k,
      Buffer.byteLength(v),
    ]))
    return {
      files,
      sizes,
      total: Object.values(sizes).reduce((a, b) => a + b, 0),
    }
  }
  let out = await write(Infinity)
  if (out.total > BUDGET) {
    console.log(`over budget at ${out.total} bytes: chunk text cut to 240 characters`)
    out = await write(240)
  }
  for (const [k, v] of Object.entries(out.files))
    await fs.writeFile(`${OUT}/${k}`, v)
  console.log(`chunks ${chunks.length}, images ${images.length} captioned, entities ${entities.entities.length}, vectors ${docs.length}`)
  for (const [k, v] of Object.entries(out.sizes))
    console.log(`  ${k.padEnd(14)} ${(v / 1024).toFixed(1)} KB`)
  console.log(`  total          ${(out.total / 1024).toFixed(1)} KB`)
  for (const e of entities.entities)
    console.log(`  entity ${e.key}: ${e.sightings.length} sightings, ${e.sightings.filter(s => s.img).length} photos, ${e.first} → ${e.last}`)
  console.log(`cost: ${cost.vision} vision calls, ${cost.embed} embed calls, ${cost.tokens} tokens, ${cost.fetched} images fetched, ${cost.cached} from cache, ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  run()
