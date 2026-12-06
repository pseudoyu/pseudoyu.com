// What the watching layer (WatchLayer.vue) says, kept pure for the tests: every word of it comes from what this
// visitor is doing on this page, nothing made up
import { jst } from './jst'

const R = (n: number) => `R-${String(n).padStart(3, '0')}`

/** What the feed says it is looking at: a camera per section (its place in the pages, home 00) and the record */
export function feedOf(path: string, records: { path: string, no: number }[], pages: readonly (readonly [string, string])[]) {
  const p = path.replace(/\/$/, '') || '/'
  const r = records.find(x => x.path === p)
  if (r) {
    const sect = p.startsWith('/notes')
      ? 2
      : 1
    return {
      cam: `CAM ${String(sect).padStart(2, '0')}·${String(r.no).padStart(3, '0')}`,
      subject: R(r.no),
    }
  }
  if (p === '/')
    return { cam: 'CAM 00', subject: 'HOME' }
  const i = pages.findIndex(([, to]) => p === to || p.startsWith(`${to}/`))
  return i < 0
    ? { cam: 'CAM ——', subject: 'NO RECORD' }
    : {
        cam: `CAM ${String(i + 1).padStart(2, '0')}`,
        subject: pages[i][0].toUpperCase(),
      }
}

/** Tokyo's clock as a camera prints it, HH:MM:SS:FF at 30 frames a second */
export function timecode(at: number) {
  const t = jst(at)
  const ff = Math.floor((at % 1000) * 30 / 1000)
  return `${t.slice(0, 10)} ${t.slice(11, 19)}:${String(ff).padStart(2, '0')}`
}

/** A time on a page as a camera's counter, M:SS, hours as H:MM:SS */
export function clockOf(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor(s / 60) % 60
  const ss = String(s % 60).padStart(2, '0')
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${ss}`
    : `${m}:${ss}`
}

export interface Seen {
  path: string
  /** the record on screen, if it is one, and its length in minutes */
  record?: { no: number, min?: number }
  /** on this page so far */
  seconds: number
  /** how far down the page, in % */
  depth: number
  /** records read to the end, finds logged, prints on the wall, records listed */
  read: number
  finds: number
  photos: number
  listed: number
  visitor: string
}

/**
 * Samaritan's read of the visitor, as its UI prints it: what they came for (OBJECTIVE), what they are really doing
 * (ASSESSMENT), and its verdict on them (ACTION)
 */
export function assess(s: Seen) {
  const p = s.path.replace(/\/$/, '') || '/'
  const objective = s.record
    ? `FINISH ${R(s.record.no)}${s.record.min
      ? ` · ${s.record.min} MIN`
      : ''}`
    : p === '/'
      ? 'LEARN WHO RUNS THIS MACHINE'
      : p === '/photos'
        ? `LOOK AT ${s.photos} PHOTOS`
        : p === '/daily'
          ? 'READ THE ADMIN\'S DAILY LOG'
          : p === '/chat'
            ? 'REACH THE ADMIN'
            : p === '/house'
              ? 'ENTER THE ADMIN\'S HOUSE'
              : s.listed
                ? `CHOOSE ONE OF ${s.listed} RECORDS`
                : `INSPECT ${p.toUpperCase()}`
  const time = s.seconds >= 60
    ? `${Math.floor(s.seconds / 60)} MIN ${s.seconds % 60} S`
    : `${s.seconds} S`
  // what the numbers say they are doing, against what they came for
  const doing = s.record && s.depth < 10 && s.seconds > 60
    ? 'NOT READING'
    : s.record && s.depth >= 90
      ? 'NEARLY DONE'
      : s.depth < 5
        ? 'HAS NOT SCROLLED'
        : `${s.depth}% DOWN`
  const verdict = s.finds >= 10
    ? `${s.finds} ANOMALIES FOUND. TOO CURIOUS. FLAGGED`
    : s.finds > 0
      ? `${s.finds} ANOMAL${s.finds === 1
        ? 'Y'
        : 'IES'} FOUND. WATCH CLOSELY`
      : s.read
        ? `${s.read} RECORD${s.read === 1
          ? ''
          : 'S'} READ. HARMLESS`
        : 'NOTHING READ. IRRELEVANT'
  return [
    { k: 'SUBJECT: ', v: `VISITOR ${s.visitor}` },
    { k: 'OBJECTIVE: ', v: objective },
    { k: 'ASSESSMENT: ', v: `${time} HERE · ${doing}` },
    { k: 'ACTION: ', v: verdict },
  ]
}
