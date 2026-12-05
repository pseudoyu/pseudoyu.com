// What the CRT makes of plain words (crt.ts asks it before giving up on a line): no model and no server, a few patterns
// in English and Chinese, then a search of the records. Also the YEAR and TOPIC knobs' tuning. Never names an employer
import type { MachineRecord } from './machine'

export type Rec = Pick<MachineRecord, 'path' | 'title' | 'date' | 'no'>

export type Intent<R extends Rec = Rec>
  = | { k: 'none' }
    | { k: 'random' }
    | { k: 'channel', n: number, cam?: number }
    | { k: 'go', path: string }
    | { k: 'say', lines: string[], miss?: true }
    | { k: 'list', head: string, hits: R[], first?: boolean }

export const REFUSAL = 'NOT IN MY RECORDS.'
export const WHERE = 'ASAKUSA, TOKYO. CITY LEVEL ONLY.'

// the topics the records are about, read off their titles and file names (the posts carry no tags of their own)
const TOPICS: [string, RegExp][] = [
  ['weekly', /weekly|周报/],
  ['yearly', /yearly|年末|年终|年度/],
  ['course', /\b(?:comp|ecom|icom|fitm)\d{4}/],
  ['blockchain', /blockchain|区块链|web3|crypto/],
  ['solidity', /solidity|ethereum|以太坊|智能合约/],
  ['fabric', /hyperledger|fabric/],
  ['go', /\bgo\b|golang/],
  ['blog', /\bblog\b|博客|hugo/],
  ['rsshub', /rsshub|\brss\b/],
  ['ai', /\bai\b|\bllm|gpt|claude/],
  ['selfhost', /cloudflare|docker|self-host|vps|自建|服务器/],
  ['database', /database|数据库|\bsql/],
  ['travel', /travel|旅行/],
  ['photo', /photo|摄影/],
  ['tokyo', /tokyo|japan|东京|日本/],
]
const text = (r: Rec) => `${r.title} ${r.path.split('/').pop()}`.toLowerCase().replace(/[_-]/g, ' ')
export const topicsOf = (r: Rec) => TOPICS.filter(([, re]) => re.test(text(r))).map(([t]) => t)

/** The eight topics with the most records, most first */
export function topTopics(records: Rec[], n = 8) {
  const count = new Map<string, number>()
  for (const r of records) {
    for (const t of topicsOf(r))
      count.set(t, (count.get(t) ?? 0) + 1)
  }
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, n).map(([t]) => t)
}

/** The years that have records, oldest first */
export function yearsOf(records: Rec[]) {
  return [
    ...new Set(records.map(r => +r.date.slice(0, 4))),
  ].sort((a, b) => a - b)
}

/** The knobs: the records of a year and a topic, either of them all; the count and the latest five */
export function tune<R extends Rec>(records: R[], year: number | null, topic: string | null) {
  const hits = records.filter(r => (year == null || r.date.startsWith(String(year))) && (topic == null || topicsOf(r).includes(topic)))
  const head = [
    year ?? 'ALL YEARS',
    topic?.toUpperCase(),
  ].filter(Boolean).join(' · ')
  return {
    head: `${head} · ${hits.length} ${hits.length === 1
      ? 'RECORD'
      : 'RECORDS'}`,
    hits: hits.slice(0, 5),
  }
}

const JOB = /\b(?:work|works|working|worked|job|jobs|company|companies|employer|employers|employed|employ|boss|office|salary|career|occupation)\b|工作|公司|上班|职业|老板|单位/
/** Whether a line asks about work: LOCATE (locate.ts) leaves these to the one refusal */
export const asksWork = (q: string) => JOB.test(q.toLowerCase())
const PHOTO = /\b(?:photos?|pictures?)\b|照片|相册/
const HOUSE = /\b(?:house|home|flat|apartment|rooms?|cameras?|cams?)\b|房子|房间|你家|家里|^家$|摄像头/
const DAILY = /\b(?:daily|today|feed)\b|日常|今天/
const READ = /\b(?:read|recommend|recommendation|suggest)\b|推荐|看什么|读什么/
const WHO = /^who\b|\bwho (?:is|are)\b|^about(?: (?:you|pseudoyu|yu|him))?\W*$|你是谁|关于你|^pseudoyu\W*$/
const SELF = /\bwho are you\b|^what are you\W*$|你是谁|你是什么/
export const SELF_LINES = [
  'I AM THE MACHINE.',
  'I KEEP EVERY RECORD THE ADMIN WRITES, AND I SEE WHO READS THEM.',
  'THE ADMIN\'S FILE IS OPEN TO YOU: TYPE about',
]
const PLACE = /\bwhere\b|\blives?\b|住|在哪/
// a named room: its camera (CAMS in house.ts, from 0)
const ROOMS: [RegExp, number][] = [
  [/\b(?:entry|entrance|genkan|hall)\b|玄关/, 0],
  [/\b(?:living(?: room)?|lounge|sofa|balcony)\b|客厅|阳台/, 1],
  [/\bkitchen\b|厨房/, 2],
  [/\b(?:study|desk)\b|书房/, 3],
  [/\bbed(?:room)?\b|卧室/, 4],
  [/\b(?:bath(?:room)?|toilet|washroom)\b|浴室|卫生间|厕所/, 5],
]
// words that ask rather than name what is asked about; the owner's own names too, since every record is theirs
const FILLER = new Set(`a an the of in on for from to by with and or is are was were be been am do does did done you your i my me
  show find any some about there here have has had what which who whom whose why how when where posts post records record
  written write wrote articles article year it its this that these those they them their he him his she her we us our not no
  so very too just also than then into out over at as if but because all more most much many can could would should will
  may might must get got make made know think tell say said want need like ever never always still go goes going went come
  came take took give gave see look really pseudoyu yu admin site machine`.split(/\s+/))
const CJK_FILLER = /关于|的|文章|有没有|[有吗找年你我呢]|什么|为什么|怎么|如何|一下/g

/** What a line in plain words asks for; `now` is the current year */
export function intent<R extends Rec>(q: string, records: R[], now = new Date().getFullYear()): Intent<R> {
  const l = q.trim().toLowerCase()
  if (!l)
    return { k: 'none' }
  // a privacy rule before anything else: nothing about work ever comes back but this
  if (JOB.test(l)) {
    return {
      k: 'say',
      lines: [REFUSAL],
    }
  }

  const y = /(?:^|\D)(20\d\d)(?:\D|$)/.exec(l)
  if (y && +y[1] >= 2020 && +y[1] <= now) {
    const rest = l.replace(y[1], ' ').replace(CJK_FILLER, ' ').split(/[^a-z\p{Script=Han}]+/u).filter(w => w && !FILLER.has(w))
    if (!rest.length) {
      return {
        k: 'list',
        ...tune(records, +y[1], null),
      }
    }
  }
  if (PHOTO.test(l))
    return { k: 'go', path: '/photos' }
  const room = ROOMS.find(([re]) => re.test(l))
  if (room)
    return { k: 'channel', n: 3, cam: room[1] }
  if (HOUSE.test(l))
    return { k: 'channel', n: 3 }
  if (DAILY.test(l))
    return { k: 'channel', n: 2 }
  if (READ.test(l))
    return { k: 'random' }
  // asked of the Machine itself: it answers as itself, then points at the admin's file
  if (SELF.test(l)) {
    return {
      k: 'say',
      lines: [...SELF_LINES],
    }
  }
  if (WHO.test(l)) {
    const first = records.at(-1)?.date.slice(0, 4)
    return {
      k: 'say',
      lines: [
        'SUBJECT  PSEUDOYU · CLASS ADMIN',
        'CITY     ASAKUSA, TOKYO',
        `RECORDS  ${records.length}${first
          ? ` SINCE ${first}`
          : ''}`,
      ],
    }
  }
  if (PLACE.test(l)) {
    return {
      k: 'say',
      lines: [WHERE],
    }
  }
  return search(l, records)
}

const TOPIC_NAMES = new Set(TOPICS.map(([t]) => t))
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&')

/**
 * The records whose title, file name or topic hold the words. Latin words match whole ("so" is not in "Solidity"), with
 * a plural; a Chinese run whole, or by half its pairs of characters. Ranked by how many of the words a record holds;
 * one holding under half of them is no match
 */
function search<R extends Rec>(l: string, records: R[]): Intent<R> {
  const words = [
    ...l.matchAll(/[a-z0-9][a-z0-9.+#]*/g),
  ].map(m => m[0].replace(/\.+$/, '')).filter(w => !FILLER.has(w) && (w.length >= 3 || TOPIC_NAMES.has(w)))
  const runs = (l.replace(CJK_FILLER, ' ').match(/\p{Script=Han}+/gu) ?? [])
  if (!words.length && !runs.length)
    return none(records)
  // each word as a test on a record: 3 in the title, 2 a topic, 1 the file name only (or half a Chinese run's pairs)
  const tests: ((r: R, title: string) => number)[] = [
    ...words.map((w) => {
      const re = new RegExp(`(?<![a-z0-9])${escape(w.length > 3
        ? w.replace(/(?<!s)s$/, '')
        : w)}(?:e?s)?(?![a-z0-9])`)
      return (r: R, title: string) => re.test(title)
        ? 3
        : topicsOf(r).includes(w)
          ? 2
          : re.test(text(r))
            ? 1
            : 0
    }),
    ...runs.map((run) => {
      const pairs = Array.from({ length: run.length - 1 }, (_, i) => run.slice(i, i + 2))
      return (_: R, title: string) => title.includes(run)
        ? 3
        : run.length > 2 && pairs.filter(p => title.includes(p)).length * 2 >= pairs.length
          ? 1
          : 0
    }),
  ]
  const found = records
    .map((r) => {
      const title = r.title.toLowerCase()
      const s = tests.map(t => t(r, title))
      return {
        r,
        held: s.filter(Boolean).length,
        s: s.reduce((a, b) => a + b, 0),
      }
    })
    .filter(x => x.held * 2 >= tests.length)
    .sort((a, b) => b.held - a.held || b.s - a.s)
  if (!found.length)
    return none(records)
  return {
    k: 'list',
    head: `${found.length} ${found.length === 1
      ? 'MATCH'
      : 'MATCHES'} IN ${records.length} RECORDS`,
    hits: found.slice(0, 3).map(x => x.r),
    first: true,
  }
}

function none<R extends Rec>(records: R[]): Intent<R> {
  return {
    k: 'say',
    lines: [`NO MATCH IN ${records.length} RECORDS. TRY ${topTopics(records, 3).join(', ')}`],
    // nothing placed it: crt.ts may hand it to the Machine (ask.ts)
    miss: true,
  }
}

/**
 * whoami's typing profile, once 40 characters have been typed into the CRT: characters a minute of time spent typing,
 * the Backspaces, and a guess. Nothing of it leaves the browser
 */
export function typingLine(chars: number, ms: number, errors: number) {
  if (chars < 40 || !ms)
    return []
  const cpm = Math.round(chars / ms * 60000)
  const guess = errors > chars / 6
    ? 'IN A HURRY'
    : cpm >= 280
      ? 'DEVELOPER, PROBABLY'
      : cpm >= 180
        ? 'WRITER, PROBABLY'
        : cpm >= 100
          ? 'CAREFUL, OR ON A PHONE'
          : 'ONE FINGER AT A TIME'
  return [`TYPING ${cpm} CPM · ERRORS ${errors} · PROFILE: ${guess}`]
}
