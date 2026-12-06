// The hidden interactions' arithmetic, pure so the tests can run it: what day it is to the archive, how a number
// blinks in Morse, which keys make a code, what a thing on the page is to the Machine. EggsLayer.vue and the CRT
// do the rest
import { jstDay } from './jst'
import { daysBetween, uptime } from './uptime'

export { daysBetween, uptime }

interface Dated {
  date: string
  title: string
  path: string
  no: number
}

/** A record written on this Tokyo date in an earlier year, the latest such year; none most days */
export function onThisDay<T extends Dated>(records: T[], today = jstDay()) {
  return records
    .filter(r => r.date.slice(5, 10) === today.slice(5, 10) && r.date.slice(0, 4) < today.slice(0, 4))
    .sort((a, b) => b.date.localeCompare(a.date))[0]
}

const MORSE: Record<string, string> = {
  0: '-----',
  1: '.----',
  2: '..---',
  3: '...--',
  4: '....-',
  5: '.....',
  6: '-....',
  7: '--...',
  8: '---..',
  9: '----.',
}
/**
 * A number as the lamp blinks it: [lit, ms] steps, a dot one unit, a dash three, one unit dark between signals,
 * three between digits
 */
export function morse(no: string, unit = 120) {
  const out: [boolean, number][] = []
  ;[...no].filter(c => MORSE[c]).forEach((c, i) => {
    if (i)
      out.push([false, unit * 3])
    ;[...MORSE[c]].forEach((s, j) => {
      if (j)
        out.push([false, unit])
      out.push([
        true,
        s === '.'
          ? unit
          : unit * 3,
      ])
    })
  })
  return out
}

export const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
]

/** The words typed anywhere that do something, longest first so a word inside another loses */
export const WORDS = [
  'northern lights',
  'relevant',
  'harold',
  'admin',
  'finch',
  'ice-9',
  'help',
  'god',
]

/** Keys typed with no input focused, kept to the last 16: the word they end on, if any */
export function typedWord(buf: string) {
  const b = buf.toLowerCase()
  return WORDS.find(w => b.endsWith(w))
}
/**
 * Whether the buffer ends two or more letters into a word, short of its end: a single-key shortcut on the last letter
 * (M in "adm") is typing, not the shortcut. One letter is not enough, so G alone still holds god mode
 */
export function midWord(buf: string) {
  const b = buf.toLowerCase()
  return WORDS.some((w) => {
    for (let k = 2; k < w.length; k++) {
      if (b.endsWith(w.slice(0, k)))
        return true
    }
    return false
  })
}

/** The layout's widths: crossing one while resizing changes the page */
export const BREAKPOINTS = [720, 1100, 1440]
export function band(w: number) {
  return BREAKPOINTS.filter(b => w >= b).length
}

/** What the Machine calls a thing under the pointer, given what it can see of it */
export interface Seen {
  tag: string
  words?: number
  year?: string
  href?: string
  lines?: number
  threat?: boolean
}
export function classify(s: Seen, origin = '') {
  const verdict = s.threat
    ? 'THREAT'
    : 'NON-THREAT'
  const t = s.tag.toLowerCase()
  if (t === 'a') {
    const out = !!s.href && /^https?:/.test(s.href) && !s.href.startsWith(origin)
    return `LINK · ${out
      ? 'OUTSIDE CONTACT'
      : 'ASSOCIATE'}`
  }
  if (t === 'img' || t === 'picture' || t === 'video') {
    return s.year
      ? `PHOTO · ${s.year}`
      : 'PHOTO'
  }
  if (t === 'pre' || t === 'code') {
    return `CODE · ${s.lines ?? 1} LINE${s.lines === 1
      ? ''
      : 'S'} · ${verdict}`
  }
  if (/^h[1-6]$/.test(t))
    return `HEADING · ${s.words ?? 0} WORDS`
  if (t === 'button')
    return 'CONTROL · OPERATIONAL'
  if (t === 'p' || t === 'li' || t === 'blockquote' || t === 'figcaption') {
    return `${t === 'li'
      ? 'ITEM'
      : t === 'blockquote'
        ? 'QUOTE'
        : t === 'figcaption'
          ? 'CAPTION'
          : 'PARAGRAPH'} · ${s.words ?? 0} WORDS · ${verdict}`
  }
  return undefined
}

/**
 * E7: the chance of finishing a record from where the reader is. pFinish's model loses readers at a steady rate per
 * minute, so with a share `seen` already behind them only the rest counts: p0 to the power of what is left
 */
export function finishAt(p0: number, seen: number) {
  return p0 ** (1 - Math.min(1, Math.max(0, seen)))
}

/**
 * B4: Asakusa's big days by their public rule, for a Tokyo date (YYYY-MM-DD): New Year's Day; Sanja Matsuri, the
 * Friday to Sunday ending on May's third Sunday; the Sumida river fireworks, July's last Saturday
 */
export function asakusaDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  const dow = (mm: number, dd: number) => new Date(Date.UTC(y, mm - 1, dd)).getUTCDay()
  if (m === 1 && d === 1)
    return 'new-year'
  if (m === 5) {
    const third = 1 + (7 - dow(5, 1)) % 7 + 14
    if (d >= third - 2 && d <= third)
      return 'sanja'
  }
  if (m === 7 && d === 31 - (dow(7, 31) + 1) % 7)
    return 'fireworks'
  return undefined
}

/** J2: how far the visitor's clock is from Tokyo's, from Date's offset (minutes behind UTC; Tokyo is -540) */
export function zoneLine(offset: number) {
  const h = (-offset - 540) / 60
  if (!h)
    return 'ON THE ADMIN\'S TIME'
  const n = Math.abs(h)
  return `YOU ARE ${n} HOUR${n === 1
    ? ''
    : 'S'} ${h < 0
    ? 'BEHIND'
    : 'AHEAD OF'} THE ADMIN`
}

/** J2: the system and browser family from a user agent string, in capitals; the version stays out */
export function deviceOf(ua: string) {
  const os = /iPhone|iPad|iPod/.test(ua)
    ? 'IOS'
    : /Android/.test(ua)
      ? 'ANDROID'
      : /CrOS/.test(ua)
        ? 'CHROMEOS'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'MACOS'
          : /Windows/.test(ua)
            ? 'WINDOWS'
            : /Linux/.test(ua)
              ? 'LINUX'
              : 'UNKNOWN SYSTEM'
  const browser = /Edg(?:e|A|iOS)?\//.test(ua)
    ? 'EDGE'
    : /OPR\/|Opera/.test(ua)
      ? 'OPERA'
      : /Firefox\/|FxiOS/.test(ua)
        ? 'FIREFOX'
        : /Chrome\/|CriOS/.test(ua)
          ? 'CHROME'
          : /Safari\//.test(ua)
            ? 'SAFARI'
            : 'UNKNOWN BROWSER'
  return `${os} · ${browser}`
}

/** Words as a reader counts them: Latin words, and each Han or kana character as one */
export function countWords(text: string) {
  return (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length
}
