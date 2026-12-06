// The size of every picture the posts link, so the page holds its box before it arrives (vite.config.ts writes width and
// height on each markdown image). Each URL is asked once, for its first bytes only, and kept in data/image-sizes.json
// (committed); run this after adding pictures: `pnpm images:sizes`. A picture it cannot read is left out and asked again
// next time; the page then just loads it unsized, as before
import fg from 'fast-glob'
import fs from 'fs-extra'

const OUT = 'data/image-sizes.json'
const FIRST = 64 * 1024
const MOST = 1024 * 1024
const AT_ONCE = 8

type Size = [number, number]

// PNG, GIF, WebP and JPEG keep their size in the header; a JPEG turned by its EXIF shows with the sides swapped
export function sizeOf(b: Buffer): Size | null {
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504E47) {
    return [
      b.readUInt32BE(16),
      b.readUInt32BE(20),
    ]
  }
  if (b.length >= 10 && b.toString('latin1', 0, 4) === 'GIF8') {
    return [
      b.readUInt16LE(6),
      b.readUInt16LE(8),
    ]
  }
  if (b.length >= 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8X')
      return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
    if (kind === 'VP8L') {
      const v = b.readUInt32LE(21)
      return [1 + (v & 0x3FFF), 1 + ((v >> 14) & 0x3FFF)]
    }
    if (kind === 'VP8 ')
      return [b.readUInt16LE(26) & 0x3FFF, b.readUInt16LE(28) & 0x3FFF]
    return null
  }
  if (b.length >= 4 && b[0] === 0xFF && b[1] === 0xD8) {
    let turned = false
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) {
        i++
        continue
      }
      const m = b[i + 1]
      if (m === 0xFF || m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) {
        i += m === 0xFF
          ? 1
          : 2
        continue
      }
      const len = b.readUInt16BE(i + 2)
      if (m === 0xE1 && b.toString('latin1', i + 4, i + 8) === 'Exif')
        turned = orientation(b, i + 10) >= 5
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        const h = b.readUInt16BE(i + 5)
        const w = b.readUInt16BE(i + 7)
        return turned
          ? [h, w]
          : [w, h]
      }
      i += 2 + len
    }
  }
  return null
}

// EXIF orientation (tag 0x0112 in IFD0) of the TIFF block starting at `t`; 1 when it is not there
function orientation(b: Buffer, t: number) {
  if (t + 8 > b.length)
    return 1
  const le = b.toString('latin1', t, t + 2) === 'II'
  const u16 = (o: number) => le
    ? b.readUInt16LE(o)
    : b.readUInt16BE(o)
  const u32 = (o: number) => le
    ? b.readUInt32LE(o)
    : b.readUInt32BE(o)
  const ifd = t + u32(t + 4)
  if (ifd + 2 > b.length)
    return 1
  const n = u16(ifd)
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12
    if (e + 10 > b.length)
      break
    if (u16(e) === 0x0112)
      return u16(e + 8)
  }
  return 1
}

async function head(url: string, bytes: number) {
  const r = await fetch(url, {
    headers: { range: `bytes=0-${bytes - 1}` },
    signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok)
    throw new Error(`${r.status}`)
  return Buffer.from(await r.arrayBuffer())
}

export async function probe(url: string) {
  let b = await head(url, FIRST)
  let size = sizeOf(b)
  // a JPEG with a large EXIF block puts its frame header further in
  if (!size && b.length >= FIRST)
    size = sizeOf(b = await head(url, MOST))
  return size
}

async function run() {
  const files = await fg(['pages/**/*.md'])
  const urls = new Set<string>()
  for (const file of files) {
    for (const m of fs.readFileSync(file, 'utf-8').matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)/g))
      urls.add(m[1])
  }
  const known: Record<string, Size> = await fs.readJSON(OUT).catch(() => ({}))
  const todo = [...urls].filter(u => !known[u] && !/\.svg(?:$|\?)/i.test(u))
  const failed: string[] = []
  let next = 0
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (next < todo.length) {
      const url = todo[next++]
      const size = await probe(url).catch(() => null)
      if (size && size[0] > 0 && size[1] > 0)
        known[url] = size
      else
        failed.push(url)
    }
  }))
  const sorted = Object.fromEntries(Object.entries(known).filter(([u]) => urls.has(u)).sort(([a], [b]) => a.localeCompare(b)))
  // one picture a line, laid out as the repo's JSON lint wants it
  const lines = Object.entries(sorted).map(([u, [w, h]]) => `  ${JSON.stringify(u)}: [${w}, ${h}]`)
  await fs.writeFile(OUT, `{\n${lines.join(',\n')}\n}\n`)
  console.log(`image sizes: ${Object.keys(sorted).length} known, ${todo.length - failed.length} new, ${failed.length} unread`)
  for (const u of failed) console.log(`  unread ${u}`)
}

if (process.argv[1]?.endsWith('image-sizes.ts'))
  run()
