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
  // Dice coefficient: shared letter pairs over all letter pairs
  const dice = (a: Set<string>, b: Set<string>) => {
    let k = 0
    a.forEach(x => b.has(x) && k++)
    return a.size + b.size
      ? 2 * k / (a.size + b.size)
      : 0
  }
  const asked = grams(decodeURIComponent(path).replace(/^\/|\.html$/g, ''))
  const top = records
    .map(r => ({
      record: r,
      s: Math.max(dice(asked, grams(r.path.split('/').pop() || '')), dice(asked, grams(r.title))),
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
  const sum = top.reduce((a, x) => a + x.s, 0)
  // shares of the three, so they read as which one it meant; nothing alike at all leaves them even
  return top.map(x => ({
    record: x.record,
    p: sum
      ? x.s / sum
      : 1 / top.length,
  }))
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
