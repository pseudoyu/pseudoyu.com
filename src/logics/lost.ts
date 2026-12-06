// The 404's guesses: what the asked path most likely meant, and the number the Machine gives the path. Only the lost
// page needs them, so they are not in machine.ts (every page's first script)
import type { MachineRecord } from './machine'

/** 404: the records the asked path most likely meant, by how alike the path is to each slug and title */
export function likelyMeant(path: string, records: MachineRecord[], n = 3) {
  const grams = (s: string) => {
    const t = s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const g = new Set<string>()
    for (let i = 0; i < t.length - 1; i++)
      g.add(t.slice(i, i + 2))
    return g
  }
  // half Dice (shared letter pairs over all), half how much of the asked path the record holds, so a short path
  // inside a long title still counts
  const like = (a: Set<string>, b: Set<string>) => {
    let k = 0
    a.forEach(x => b.has(x) && k++)
    return a.size && b.size
      ? (2 * k / (a.size + b.size) + k / a.size) / 2
      : 0
  }
  // the section and a dated path's date say nothing about which record it was
  const asked = grams(decodeURIComponent(path).replace(/\.html$/, '').replace(/^\/((posts|zh|notes)(\/|$))?(\d{4}\/\d{2}\/\d{2}\/)?/, ''))
  // in nats: 0.012 more alike counts as much as 30 records newer, the lean that parts near-ties, as more links
  // point at newer records
  const top = records
    .map(r => ({
      record: r,
      l: Math.max(like(asked, grams(r.path.split('/').pop() || '')), like(asked, grams(r.title))) / 0.012 + r.no / 30,
    }))
    .sort((a, b) => b.l - a.l)
    .slice(0, n)
  // shares of the three, so a clear match takes most of it and the tree reads as a decision
  const w = top.map(x => Math.exp(x.l - top[0].l))
  const sum = w.reduce((a, x) => a + x, 0)
  return top.map((x, i) => ({ record: x.record, p: w[i] / sum }))
}

/** 404: the path, hashed into a number the way the Machine hands them out */
export function numberFor(path: string) {
  let h = 2166136261
  for (const c of path) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619) >>> 0
  }
  const s = String(h % 1e9).padStart(9, '0')
  return `${s.slice(0, 3)}-${s.slice(3, 5)}-${s.slice(5)}`
}
