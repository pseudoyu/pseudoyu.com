// The visitor's Number, NNN-NN-NNNN as the show's: where and when this browser first came by, nothing else. NNN the
// page (a record's own number, or its section's code below), NN the hour in Tokyo, NNNN the month and day there. It
// stays in this browser. Read as a book code into the archive it is also a name, three of Yu's own words. Pure: the
// tests, the build and the browser all count the same way
import type { Triple } from './cipher'
import { jst } from './jst'

/**
 * A first page that is not a record: home 000; the sections from 901, in the order of the site's pages; any other
 * address 404 (it was irrelevant)
 */
export const PLACES: [string, number][] = [
  ['/', 0],
  ['/posts', 901],
  ['/notes', 902],
  ['/talks', 903],
  ['/daily', 904],
  ['/projects', 905],
  ['/media', 906],
  ['/photos', 907],
  ['/friends', 908],
  ['/chat', 909],
  ['/house', 910],
]
export const LOST = 404

/** The page's number: a record's own, else its section's (a page under one counts as it), else 404 */
export function placeOf(path: string, records: { path: string, no: number }[]) {
  const p = path.replace(/\/$/, '') || '/'
  const r = records.find(x => x.path === p)
  if (r)
    return r.no
  const s = PLACES.find(([to]) => to === '/'
    ? p === '/'
    : p === to || p.startsWith(`${to}/`))
  return s
    ? s[1]
    : LOST
}

const pad = (n: number, l: number) => String(n).padStart(l, '0')

/** The Number for a first contact on that page at that instant */
export function issue(place: number, at: Date | number | string) {
  const t = jst(at)
  return `${pad(place % 1000, 3)}-${t.slice(11, 13)}-${t.slice(5, 7)}${t.slice(8, 10)}`
}

export function isNumber(s: string) {
  return /^\d{3}-\d{2}-\d{4}$/.test(s)
}

/** The short form the status bar has room for: the last four, as an SSN is cut */
export function short(n: string) {
  return n.slice(-4)
}

/** Its digits as dialled */
export function digits(n: string) {
  return n.replace(/\D/g, '')
}

/** What it says: the page, the hour, the day */
export function partsOf(n: string) {
  const [place, hour, md] = n.split('-')
  return {
    place: Number(place),
    hour: Number(hour),
    month: Number(md.slice(0, 2)),
    day: Number(md.slice(2)),
  }
}

/** The page the Number came from, as the Machine names it */
export function placeName(place: number) {
  if (place === 0)
    return 'HOME'
  const s = PLACES.find(([, c]) => c === place)
  if (s)
    return s[0].toUpperCase()
  return place === LOST
    ? 'AN IRRELEVANT ADDRESS'
    : `R-${pad(place, 3)}`
}

/** One word of the archive at its place in it; the build lists them (scripts/machine-data.ts, `virtual:codenames`) */
export type Codeword = [word: string, r: number, p: number, w: number]

/** FNV-1a, as a number */
export function fnv(s: string) {
  let h = 2166136261
  for (const c of s) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h
}

/**
 * The Number read as a book code: each of its three parts picks one word of the list (the place the first, the hour
 * the second, the day the third), never the same word twice
 */
export function codename(n: string, words: Codeword[]) {
  const used = new Set<number>()
  return n.split('-').map((part, k) => {
    let i = fnv(`${k}:${part}`) % words.length
    while (used.has(i))
      i = (i + 1) % words.length
    used.add(i)
    const [word, r, p, w] = words[i]
    return {
      word,
      t: { r, p, w } as Triple,
    }
  })
}

export function nameText(name: { word: string }[]) {
  return name.map(x => x.word.toUpperCase()).join(' · ')
}

function plural(n: number, one: string, many = `${one}S`) {
  return `${n} ${n === 1
    ? one
    : many}`
}
/**
 * The first contact in full, `2026-12-06 15:00 JST`. The Number keeps the month, day and hour but not the year: it is the
 * latest year that puts them at or before now in Tokyo (a Number older than a year would read a year late)
 */
export function seenAt(n: string, now: string | number | Date = new Date()) {
  const { hour, month, day } = partsOf(n)
  const t = jst(now)
  const stamp = (y: number) => `${y}-${pad(month, 2)}-${pad(day, 2)} ${pad(hour, 2)}`
  const here = `${t.slice(0, 10)} ${t.slice(11, 13)}`
  // 29 February counts back to the last leap year
  const can = (y: number) => stamp(y) <= here && (month !== 2 || day !== 29 || new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1)
  let y = Number(t.slice(0, 4))
  for (let k = 0; k < 8 && !can(y); k++)
    y--
  return `${stamp(y)}:00 JST`
}

/** Its one line on the visitor, from what this browser holds: the first contact, the reading, the finds, the class */
export function readOf(n: string, o: { read: number, finds: number, level: number }, now: string | number | Date = new Date()) {
  const { place } = partsOf(n)
  const cls = [
    'STILL IRRELEVANT.',
    'A PERSON OF INTEREST.',
    'AN ASSET.',
    'AN ANALOG INTERFACE.',
  ][o.level]
  return [
    `FIRST SEEN ON ${placeName(place)} AT ${seenAt(n, now)}.`,
    `${plural(o.read, 'RECORD')} READ.`,
    o.finds
      ? `${plural(o.finds, 'ANOMALY', 'ANOMALIES')} FOUND.`
      : '',
    cls,
  ].filter(Boolean).join(' ')
}
