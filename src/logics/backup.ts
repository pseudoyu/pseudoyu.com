// The Machine's memory was compressed every night, so it printed itself out and had the day typed back in. Here each
// Tokyo day is one printed backup: /daily cuts its feed at the day, the desk's printer runs off today's, the footer
// counts down to the next compression (MachineLayer's wipe runs on the same turn of the day). Pure, so a test runs it
import { jst, jstDay } from './jst'

const DAY = 864e5
const H9 = 9 * 36e5

/** ms left until 00:00 in Tokyo; a full day at the stroke itself */
export function untilWipe(t = Date.now()) {
  return DAY - ((t + H9) % DAY)
}

/** HH:MM:SS of a span, rounded up to the second, so the stroke reads 00:00:00 only once it has come */
export function hms(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return [s / 3600, (s % 3600) / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':')
}

export interface Backup<T> {
  /** the Tokyo day, YYYY-MM-DD */
  day: string
  posts: T[]
}

/** A feed, newest first, cut into its Tokyo days; the order inside each day is the feed's */
export function backups<T extends { datetime: string }>(posts: T[]): Backup<T>[] {
  const out: Backup<T>[] = []
  for (const p of posts) {
    const day = jstDay(p.datetime)
    const last = out[out.length - 1]
    if (last?.day === day) {
      last.posts.push(p)
    }
    else {
      out.push({
        day,
        posts: [p],
      })
    }
  }
  return out
}

/** The one line printed at the foot of a day's backup */
export function backupLine(day: string, n: number) {
  return `MEMORY BACKUP · ${day} · ${n} ${n === 1
    ? 'ENTRY'
    : 'ENTRIES'}`
}

const norm = (p: string) => p.replace(/\/$/, '')

/** When this visitor last read each record to the end: its path to Tokyo's date (YYYY-MM-DD) and HH:MM, from the reads kept here */
export function lastSeen(reads: { p: string, at: number }[]) {
  const m = new Map<string, { day: string, hm: string, at: number }>()
  for (const r of reads) {
    const p = norm(r.p)
    if ((m.get(p)?.at ?? -1) < r.at) {
      const t = jst(r.at)
      m.set(p, {
        day: t.slice(0, 10),
        hm: t.slice(11, 16),
        at: r.at,
      })
    }
  }
  return m
}

/** Today's backup as the desk prints it: real counts only */
export function todayStrip(o: {
  daily: { datetime: string }[]
  records: { date: string }[]
  reads: { at: number }[]
  t?: number
}) {
  const day = jstDay(o.t ?? Date.now())
  return {
    day,
    entries: o.daily.filter(p => jstDay(p.datetime) === day).length,
    filed: o.records.filter(r => jstDay(r.date) === day).length,
    kept: o.records.length,
    read: o.reads.filter(r => jstDay(r.at) === day).length,
  }
}
