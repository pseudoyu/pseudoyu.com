// Which model answers a question (api/ask.ts), and so how long the CRT plays its wait (src/logics/ask.ts)
// flash: most questions. deep: why, compare, change, long ones. sim: asked for by name, the slowest and most careful
export type Tier = 'flash' | 'deep' | 'sim'

// asked for by name: "simulate <q>", "深度 <q>"
const ASKED = /^\s*(?:simulate\s+|深度\s*)/i
// questions across time or records: why, compare, how something changed, over the years
const DEEP = /\b(?:why|compar(?:e|ed|es|ing|ison)|chang(?:e|ed|es|ing)|over the years)\b|总结|为什么|變化|变化/i

/** The tier, and the question without the words that asked for it */
export function tierOf(s: string): { tier: Tier, q: string } {
  const m = ASKED.exec(s)
  if (m && s.slice(m[0].length).trim()) {
    return {
      tier: 'sim',
      q: s.slice(m[0].length).trim(),
    }
  }
  const q = s.trim()
  return {
    tier: q.length > 60 || DEEP.test(q)
      ? 'deep'
      : 'flash',
    q,
  }
}

// asking to see something: the Machine answers with camera frames ([IMG id]), which a list of records can't
export const LOOKS = /\blooks? like\b|\bshow me\b|长什么样|什么样子|照片/i

/** A question as the cache and the boot answers know it */
export function norm(q: string) {
  return q.toLowerCase().replace(/\s+/g, ' ').replace(/[\s?？!！.。]+$/, '').trim()
}
