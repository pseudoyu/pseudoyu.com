// A record read to the end: its words, and how this read compares with the visitor's own earlier ones (kept only in
// this browser). Pure, so a test checks it; RecordComplete.vue does the watching

/** A CJK character is a word; so is every run of letters or digits in between */
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu
export function countWords(text: string) {
  const cjk = text.match(CJK)?.length ?? 0
  const rest = text.replace(CJK, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0
  return cjk + rest
}

export interface Read {
  /** the record's path */
  p: string
  /** words */
  w: number
  /** active ms */
  ms: number
  /** when, epoch ms */
  at: number
}

const WEEK = 7 * 864e5
export const wpm = (r: Pick<Read, 'w' | 'ms'>) => r.w / Math.max(1, r.ms / 6e4)

/** The second line: this read against the earlier ones only */
export function verdict(earlier: Read[], cur: Read) {
  const before = earlier.filter(r => r.p === cur.p).sort((a, b) => b.at - a.at)[0]
  if (before)
    // the day in Tokyo, as every date on the site
    return `YOU READ THIS ONE BEFORE, ON ${new Date(before.at + 9 * 36e5).toISOString().slice(5, 10)}`
  if (!earlier.length)
    return 'THE FIRST RECORD YOU READ TO THE END'
  const week = earlier.filter(r => cur.at - r.at < WEEK)
  if (!week.length)
    return 'YOUR FIRST RECORD THIS WEEK'
  const speeds = week.map(wpm)
  if (wpm(cur) > Math.max(...speeds))
    return 'YOUR FASTEST THIS WEEK'
  if (wpm(cur) < Math.min(...speeds))
    return 'YOUR SLOWEST THIS WEEK. TAKING YOUR TIME'
  const n = week.length + 1
  return `YOUR ${n}${n === 2
    ? 'ND'
    : n === 3
      ? 'RD'
      : 'TH'} RECORD THIS WEEK`
}
