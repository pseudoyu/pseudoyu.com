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
const PHOTO = /\b(?:photos?|pictures?)\b|照片|相册/
const HOUSE = /\b(?:house|home|flat|apartment|rooms?|cameras?|cams?)\b|房子|房间|你家|家里|^家$|摄像头/
const DAILY = /\b(?:daily|today|feed)\b|日常|今天/
const READ = /\b(?:read|recommend|recommendation|suggest)\b|推荐|看什么|读什么/
const WHO = /^who\b|\bwho (?:is|are)\b|^about(?: (?:you|pseudoyu|yu|him))?\W*$|你是谁|关于你|^pseudoyu\W*$/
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
// words that ask rather than name what is asked about
const FILLER = new Set('a an the of in on for from to by with and or is are was do does did you your i my me show find any some about there have has what which posts post records record written write wrote articles article year'.split(' '))
const CJK_FILLER = /关于|的|文章|有没有|[有吗找年]|什么|一下/g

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

/** The records whose title, file name or topic hold the words; every word first, then any of them */
function search<R extends Rec>(l: string, records: R[]): Intent<R> {
  const words = [
    ...l.matchAll(/[a-z0-9][a-z0-9.+#]*/g),
  ].map(m => m[0]).filter(w => !FILLER.has(w) && w.length > 1)
  const runs = (l.replace(CJK_FILLER, ' ').match(/\p{Script=Han}+/gu) ?? [])
  const terms = [
    ...words,
    ...runs,
  ]
  if (!terms.length)
    return none(records)
  const score = (r: R, t: string) => {
    const tt = r.title.toLowerCase()
    if (tt.includes(t))
      return 3
    if (topicsOf(r).includes(t))
      return 2
    return text(r).includes(t)
      ? 1
      : 0
  }
  const ranked = (all: boolean) => records
    .map(r => ({
      r,
      s: terms.map(t => score(r, t)),
    }))
    .filter(x => all
      ? x.s.every(Boolean)
      : x.s.some(Boolean))
    .map(x => ({
      r: x.r,
      s: x.s.reduce((a, b) => a + b, 0),
    }))
    .sort((a, b) => b.s - a.s)
  let found = ranked(true)
  if (!found.length)
    found = ranked(false)
  // a long Chinese phrase not found whole: by its pairs of characters
  if (!found.length && runs.some(r => r.length > 2)) {
    const pairs = runs.flatMap(r => Array.from({ length: r.length - 1 }, (_, i) => r.slice(i, i + 2)))
    found = records
      .map(r => ({ r, s: pairs.filter(p => r.title.includes(p)).length }))
      .filter(x => x.s >= Math.max(1, Math.ceil(pairs.length / 2)))
      .sort((a, b) => b.s - a.s)
  }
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
