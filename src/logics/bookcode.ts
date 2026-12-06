// What line 4 says when it is picked up while ringing, as the show's Machine reads a book code down a payphone: the
// sentence that points to the calling record as record.paragraph.word triples, the words they land on, then the record
// to dial. The caller is the record written on this day in an earlier year, else the newest. Pure, so the payphone
// (PhoneBooth.vue) and the desk's phone say the same thing; the sentences come from the build (`virtual:codenames`)
import type { Triple } from './cipher'
import { tripleText } from './cipher'
import { onThisDay } from './eggs'
import { jstDay } from './jst'

interface Rec { no: number, path: string, title: string, date: string }
type Call = { phrase: string, triples: Triple[] } | null

const no = (n: number) => `R-${String(n).padStart(3, '0')}`

/** When the i-th piece of a code (a triple, then a word; from 1) is said, in ms after the pick-up */
export const codeAt = (i: number) => 300 + (i - 1) * 700

/** The record a number dialled on either phone reaches: its R-number, or 2020 (the first year) for the first */
export function dialled<R extends Rec>(records: R[], d: string) {
  const n = d === '2020'
    ? 1
    : Number(d)
  return records.find(x => x.no === n)
}

/** One word of a book code: the word, where it was cut from (its paragraph, opened at the word) and its name there */
export function codeWord(w: string, t: Triple, records: Rec[]) {
  const r = records.find(x => x.no === t.r)
  return {
    w: w.toUpperCase(),
    to: r && `${r.path}?bc=${t.p}.${t.w}`,
    of: `${tripleText([t])}${r
      ? `, ${no(r.no)}: ${r.title}`
      : ''}`,
  }
}

export function bookCall<R extends Rec>(records: R[], calls: Record<'today' | 'newest', Call>, today = jstDay()) {
  const onDay = onThisDay(records, today)
  const r = onDay ?? records[0]
  const c = onDay
    ? calls.today
    : calls.newest
  return {
    top: 'BOOK CODE',
    triples: c?.triples ?? [],
    words: c
      ? c.phrase.split(' ').map((w, i) => codeWord(w, c.triples[i], records))
      : [],
    r,
  }
}
