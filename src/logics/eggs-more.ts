// The anomalies added in the 2026-12-07 polish round, pure so the tests can run them: the spliced voice, the numbers
// handed out one at a time, the off switch it does not have, a pattern of life, the Machine's calendar, a visitor on
// two feeds, the old code on glass. EggsMore.vue and crt-eggs.ts do the rest
import { jst } from './jst'
import { digits, fnv, isNumber, partsOf } from './number'
import { daysBetween, machineDay } from './uptime'

interface Titled {
  no: number
  title: string
  path: string
  date: string
}

const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
function inTitle(w: string, title: string) {
  return HAN.test(w)
    ? title.includes(w)
    : new RegExp(`(^|[^\\p{L}\\p{N}])${esc(w)}([^\\p{L}\\p{N}]|$)`, 'iu').test(title)
}

/**
 * The Machine's voice from season four on: words cut out of other people's recordings and played back in a row. Here
 * each word is cut from a record's title, the newest record holding it, none used twice while another will do (as the
 * payphone's sentence is); a word no title holds is a gap. Eight words at most
 */
export function cutUp<T extends Titled>(text: string, records: T[]) {
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []
  const used = new Set<string>()
  return words.slice(0, 8).map((raw) => {
    const w = raw.toLowerCase()
    const r = records.find(x => !used.has(x.path) && inTitle(w, x.title))
      ?? records.find(x => inTitle(w, x.title))
    if (r)
      used.add(r.path)
    return {
      w: raw.toUpperCase(),
      r,
    }
  })
}

/** The terminal lines these anomalies answer: `say …`, `number`, Finch's name, and the ways people try to switch it off */
export function eggCmd(line: string) {
  const l = line.trim().toLowerCase()
  if (l === 'say' || l.startsWith('say '))
    return 'say'
  if (l === 'number' || l === 'next number' || l === 'the number' || l === 'my number')
    return 'number'
  if (/^(?:harold(?: finch)?|finch|mr\.? finch)$/.test(l))
    return 'alias'
  if (/^(?:shutdown|poweroff|halt|kill(?:all)?|pkill)\b/.test(l) || /^(?:sudo\s+)?rm\s+-[\dA-Z_a-qs-z]*r\w*\s/.test(`${l} `))
    return 'off'
  if (l === 'history')
    return 'history'
  if (/^(?:vim?|nano|emacs)(?:\s|$)/.test(l))
    return 'vim'
  if (/^:(?:q|q!|wq|x)$/.test(l))
    return 'quit'
  return undefined
}

/** Finch's aliases: Harold, and a bird. These four the show uses most */
export const ALIASES = ['WREN', 'CRANE', 'SWIFT', 'PARTRIDGE']

/** Hours and minutes to the next midnight in Tokyo, when the Machine deletes its memory, `21:16` */
export function untilWipe(now: string | number | Date = new Date()) {
  const t = jst(now)
  // whole minutes left, as a countdown shows them
  const left = Math.floor((86400 - (Number(t.slice(11, 13)) * 3600 + Number(t.slice(14, 16)) * 60 + Number(t.slice(17, 19)))) / 60)
  return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`
}

/** A pattern of life: here again in the Tokyo hour of the first contact (the Number's middle part), on another day */
export function sameHour(number: string, now: string | number | Date = new Date()) {
  if (!isNumber(number))
    return false
  const { hour, month, day } = partsOf(number)
  const t = jst(now)
  return Number(t.slice(11, 13)) === hour && t.slice(5, 10) !== `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * The next number for this visitor's case: one record at a time, picked by their Number and the step, never one in
 * `avoid` (already worked or read); none when every record is
 */
export function caseNext<T extends Titled>(number: string, step: number, records: T[], avoid: string[]) {
  const left = records.filter(r => !avoid.includes(r.path))
  return left.length
    ? left[fnv(`${number}:${step}`) % left.length]
    : undefined
}

/** Whether the address is the visitor's own Number, `/000-14-1207` or its nine digits */
export function isOwnNumber(path: string, number: string) {
  const p = path.replace(/^\/|\/$/g, '')
  return isNumber(number) && /^[\d-]+$/.test(p) && digits(p) === digits(number)
}

/** The old code on glass: the arrows as swipes (a finger moving up is up), B and A as two taps */
export const KONAMI_TOUCH = [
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
/** A touch from where it went down to where it lifted, in px and ms: a swipe's arrow, a tap, or nothing */
export function swipeOf(dx: number, dy: number, ms: number) {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (ax < 12 && ay < 12) {
    return ms < 400
      ? 'tap'
      : undefined
  }
  if (ms > 800 || Math.max(ax, ay) < 40)
    return undefined
  if (ax > ay * 1.5) {
    return dx > 0
      ? 'ArrowRight'
      : 'ArrowLeft'
  }
  if (ay > ax * 1.5) {
    return dy < 0
      ? 'ArrowUp'
      : 'ArrowDown'
  }
  return undefined
}
/** A tap is B, or A straight after B */
export function touchKey(k: string, prev?: string) {
  return k === 'tap'
    ? prev === 'b'
      ? 'a'
      : 'b'
    : k
}

/** A day by the Machine's calendar (2x22's "Day 3178"): days since R-001, `DAY 2,437` */
export function machineDate(day: string, first: string) {
  const n = daysBetween(first, day)
  return n < 0
    ? 'BEFORE DAY 0'
    : machineDay(n)
}

/**
 * The day a date on the page means, YYYY-MM-DD: its datetime, else a full date in its text, else the date of the
 * record its row links to (lists that print only the month and day)
 */
export function dateIn(t: { datetime?: string | null, text?: string | null, href?: string | null }, records: Titled[]) {
  const full = (s?: string | null) => s?.match(/\b(\d{4}-\d{2}-\d{2})/)?.[1]
  const at = t.datetime && /^\d{4}-\d{2}-\d{2}/.test(t.datetime)
    ? jst(t.datetime).slice(0, 10)
    : undefined
  if (at)
    return at
  const inText = full(t.text)
  if (inText)
    return inText
  const p = t.href?.replace(/\/$/, '')
  return p
    ? records.find(r => r.path === p)?.date.slice(0, 10)
    : undefined
}

interface Feed {
  postMessage: (m: unknown) => void
  close: () => void
  onmessage: ((e: MessageEvent) => void) | null
}
/**
 * Two tabs open on the site are one visitor on two feeds: each says hello on opening, the other answers; both hear
 * where the other is. Returns the hang-up
 */
export function listenFeeds(ch: Feed, path: string | (() => string), both: (there: string) => void) {
  const me = Math.random().toString(36).slice(2)
  const here = () => typeof path === 'string'
    ? path
    : path()
  let heard = false
  ch.onmessage = (e: MessageEvent) => {
    const m = e.data as { t: string, id: string, path: string }
    if (!m || m.id === me)
      return
    if (m.t === 'hello') {
      ch.postMessage({
        t: 'here',
        id: me,
        path: here(),
      })
    }
    if (!heard) {
      heard = true
      both(m.path)
    }
  }
  ch.postMessage({
    t: 'hello',
    id: me,
    path: here(),
  })
  return () => {
    ch.onmessage = null
    ch.close()
  }
}

// ---- what the visitor typed at the terminal, kept in their browser for the Tokyo day: ryOS keeps its terminal's
// history across visits; the Machine keeps it until its memory is compressed at midnight ----
/** The day it was heard in Tokyo, its lines newest first ([hh:mm Tokyo, the line]), and how many the last midnight took */
export interface Heard {
  day: string
  lines: [string, string][]
  lost?: number
}
export const HEARD_MAX = 50

/** The lines heard today in Tokyo; a log from an earlier day went at that midnight */
export function heardToday(log: Heard | null | undefined, now: string | number | Date = new Date()): [string, string][] {
  return log?.day === jst(now).slice(0, 10)
    ? log.lines
    : []
}

/** The log with this line heard now: on top, once, fifty at most */
export function hear(log: Heard | null | undefined, line: string, now: string | number | Date = new Date()): Heard {
  const t = jst(now)
  const q = line.trim()
  const kept = heardToday(log, now).filter(([, x]) => x !== q)
  const day = t.slice(0, 10)
  return {
    day,
    lines: (q
      ? [
          [
            t.slice(11, 16),
            q,
          ] as [string, string],
          ...kept,
        ]
      : kept).slice(0, HEARD_MAX),
    lost: log?.day && log.day !== day
      ? log.lines.length
      : (log?.lost ?? 0),
  }
}

/** The site's source, public. `vim` opens a record's markdown there; the footer links the sound sources there */
export const REPO = 'https://github.com/pseudoyu/pseudoyu.com'
/** A record's markdown in the repo: every record's page is `pages<path>.md` */
export function sourceOf(path: string) {
  return `${REPO}/blob/main/pages${path.replace(/\/$/, '')}.md`
}

/**
 * Channel 2's prediction, as the Machine gives one: the Tokyo hour the Daily feed speaks in most, with the share of
 * its intercepts that came in that hour, and how long since the last; none from fewer than five
 */
export function nextIntercept(ats: string[], now: string | number | Date = new Date()) {
  if (ats.length < 5)
    return null
  const hours = ats.map(a => Number(jst(a).slice(11, 13)))
  const count = new Map<number, number>()
  for (const h of hours)
    count.set(h, (count.get(h) ?? 0) + 1)
  const [hour, n] = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]
  const mins = Math.max(0, Math.floor((+new Date(now) - Math.max(...ats.map(a => +new Date(a)))) / 60000))
  const pad = (h: number) => `${String(h % 24).padStart(2, '0')}:00`
  return {
    from: pad(hour),
    to: pad(hour + 1),
    p: Math.round(n / ats.length * 100),
    ago: mins >= 2880
      ? `${Math.floor(mins / 1440)}D`
      : `${Math.floor(mins / 60)}H ${mins % 60}M`,
  }
}
