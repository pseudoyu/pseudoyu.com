// The weekly reviews as the Machine audits them: how many were filed, how many came within 9 days of the one before,
// and when the next one is due, read off the gaps between them so far. Pure, so the SSG build prints it and a test
// checks it; MachineRecord is all it needs
export interface Dated { path: string, title: string, date: string }

export interface Compliance {
  filed: number
  /** share of gaps of 9 days or less, 0..1 */
  onTime: number
  /** days since the last one */
  since: number
  /**
   * within `days` the next one lands with probability `p`, given it has not yet; null once the silence is longer
   * than every gap on file
   */
  next: { days: number, p: number } | null
  /** days past the 9-day mark */
  overdue: number
}

const DAY = 864e5
const ON_TIME = 9
/** the next is "expected" at the first day its chance reaches this */
const LIKELY = 0.6

export function isWeekly(r: Dated) {
  return /周报|weekly review/i.test(r.title) || /weekly_review/.test(r.path)
}

export function compliance(records: Dated[], now = new Date()): Compliance | null {
  const at = records.filter(isWeekly).map(r => +new Date(r.date)).sort((a, b) => a - b)
  if (at.length < 2)
    return null
  const gaps = at.slice(1).map((t, i) => Math.round((t - at[i]) / DAY))
  const since = Math.max(0, Math.floor((+now - at[at.length - 1]) / DAY))
  // only the gaps longer than the silence so far are still possible
  const left = gaps.filter(g => g > since)
  let next: Compliance['next'] = null
  if (left.length) {
    const max = Math.max(...left) - since
    for (let d = 1; d <= max; d++) {
      const p = left.filter(g => g <= since + d).length / left.length
      if (p >= LIKELY || d === max) {
        next = { days: d, p: Math.round(p * 100) / 100 }
        break
      }
    }
  }
  return {
    filed: at.length,
    onTime: gaps.filter(g => g <= ON_TIME).length / gaps.length,
    since,
    next,
    overdue: Math.max(0, since - ON_TIME),
  }
}

/**
 * The line /posts and the hero card print, in two parts: what was filed (the same at build and in the browser) and
 * when the next is due (today's, so the browser fills it in)
 */
export function complianceLine(c: Compliance) {
  return {
    filed: `WEEKLY REPORTS FILED ${c.filed} · ON TIME ${Math.round(c.onTime * 100)}%`,
    next: c.next
      ? `NEXT EXPECTED IN ${c.next.days} ${c.next.days === 1
        ? 'DAY'
        : 'DAYS'} · P ${c.next.p.toFixed(2)}`
      : `NEXT OVERDUE ${c.overdue} DAYS · LONGER THAN ANY GAP ON FILE`,
  }
}

/** For the hero card: the whole line from the records, or '' when there are too few to judge */
export function reportLine(records: Dated[], now = new Date()) {
  const c = compliance(records, now)
  if (!c)
    return ''
  const l = complianceLine(c)
  return `${l.filed} · ${l.next}`
}
