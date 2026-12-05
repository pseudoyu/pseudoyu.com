// The archive's uptime: days since the first record. The status line shows it on every page; kept apart so the rest of
// eggs.ts (which re-exports it) stays out of the first script
import { jstDay } from './jst'

interface Dated {
  date: string
  no: number
}

const DAY = 864e5
/** Whole Tokyo days from one day to another, both YYYY-MM-DD */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY)
}

/** Days since the first record, and whether today is its anniversary (and which) */
export function uptime<T extends Dated>(records: T[], today = jstDay()) {
  const first = records.reduce<T | undefined>((a, r) => !a || r.no < a.no
    ? r
    : a, undefined)
  if (!first)
    return { days: 0, years: 0 }
  const d = first.date.slice(0, 10)
  const years = d.slice(5) === today.slice(5)
    ? Number(today.slice(0, 4)) - Number(d.slice(0, 4))
    : 0
  return {
    days: daysBetween(d, today),
    years,
    first,
  }
}
