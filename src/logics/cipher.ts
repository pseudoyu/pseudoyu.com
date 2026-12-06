// The book cipher (brief E2): a three-word phrase written as record.paragraph.word triples into the real posts. The
// build finds the words (scripts/machine-data.ts); the CRT checks the answer against a hash, so the phrase itself is
// never in the page. Pure: the build, the test and the browser all count the same way.

/** One record, as numbered on the site (R-001 the oldest), and its markdown body */
export interface CipherDoc {
  no: number
  body: string
}

/**
 * The paragraphs a reader counts: blocks of plain text, from the top of the record. Headings, pictures, lists, quotes,
 * code, tables and HTML are not paragraphs
 */
export function paragraphsOf(body: string) {
  return scan(body).ps
}

/**
 * How many paragraphs come before the record's first picture. A picture prints with a "FIG 01" label a reader could
 * take for a paragraph, so the cipher only points at words above one
 */
export function clearOf(body: string) {
  return scan(body).clear
}

function scan(body: string) {
  const out: string[] = []
  let clear = Infinity
  let fence = false
  for (const block of body.replace(/\r/g, '').split(/\n\s*\n/)) {
    // a code fence can hold blank lines: a block that starts, ends or sits inside one is code
    let code = fence
    for (const l of block.split('\n')) {
      if (/^\s*(?:```|~~~)/.test(l)) {
        fence = !fence
        code = true
      }
    }
    const t = block.trim()
    if (clear === Infinity && /!\[|<img|<figure/i.test(t))
      clear = out.length
    if (!t || code || /^ {4}/.test(block.replace(/^\n+/, '')) || /^(?:```|~~~|[#>|<]|[-*+]\s|\d+[.)]\s|!\[|\[!|\[\[|\$\$|:::|---)/.test(t))
      continue
    out.push(t)
  }
  return { ps: out, clear }
}

/** A paragraph as the reader sees it: links, emphasis and inline code show only their text */
export function shown(p: string) {
  return p
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|\*|`)(.+?)\1/g, '$2')
}

/**
 * A paragraph safe to count words in by eye: English prose, once its markup is gone, and no line in it that a list or a
 * quote could start on and so end the paragraph early
 */
export function plainProse(p: string) {
  const s = shown(p)
  return !/\n\s*(?:[-*+>]\s|\d+[.)]\s|#)/.test(p) && /^[\w\s,.;:'"?!()/&%-]+$/.test(s) && /[a-z]/i.test(s)
}

/** The words of a paragraph as typed back: what the reader sees, split on spaces, lower case, letters and digits only */
export function wordsOf(p: string) {
  return shown(p).trim().split(/\s+/).map(w => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
}

export interface Triple {
  r: number
  p: number
  w: number
}

/**
 * The first phrase whose every word sits in plain prose: each word from a different record where it can, from the
 * earliest paragraph it appears in (fewer to count), the oldest record first among equals
 */
export function encode(docs: CipherDoc[], phrases: string[]) {
  const sorted = [...docs].sort((a, b) => a.no - b.no)
  for (const phrase of phrases) {
    const want = phrase.toLowerCase().split(' ')
    const used = new Set<number>()
    const triples: Triple[] = []
    for (const word of want) {
      let best: Triple | undefined
      for (const d of sorted) {
        const { ps, clear } = scan(d.body)
        for (let i = 0; i < ps.length && i < 12 && i < clear; i++) {
          if (!plainProse(ps[i]))
            continue
          const w = wordsOf(ps[i]).indexOf(word)
          // a word past the thirtieth is too many to count by eye
          if (w < 0 || w >= 30)
            continue
          const t = { r: d.no, p: i + 1, w: w + 1 }
          const better = !best
            || (used.has(best.r) && !used.has(t.r))
            || (used.has(best.r) === used.has(t.r) && t.p < best.p)
          if (better)
            best = t
          break
        }
      }
      if (!best)
        break
      used.add(best.r)
      triples.push(best)
    }
    if (triples.length === want.length)
      return { phrase, triples }
  }
  return undefined
}

/** What the triples spell, counted the way a reader counts */
export function decode(docs: CipherDoc[], triples: Triple[]) {
  return triples.map(({ r, p, w }) => {
    const d = docs.find(x => x.no === r)
    const para = d && paragraphsOf(d.body)[p - 1]
    return para
      ? wordsOf(para)[w - 1] ?? ''
      : ''
  }).join(' ')
}

/** How a typed answer is compared: lower case, single spaces, no punctuation */
export function normPhrase(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
}

/** FNV-1a, in hex: enough to check an answer without shipping it */
export function phraseHash(s: string) {
  let h = 2166136261
  for (const c of normPhrase(s)) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export function tripleText(t: Triple[]) {
  return t.map(x => `${x.r}.${x.p}.${x.w}`).join(' · ')
}
