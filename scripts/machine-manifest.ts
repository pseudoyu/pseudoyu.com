// public/machine.json: what the Analog Interface menu bar app reads each hour. The count and R-001's day give its DAY and
// visitor numbers; the newest records ring line 4. `minApp` is the oldest app this shape still serves
interface Rec { no: number, date: string, path: string, title: string }

export const MANIFEST = 'public/machine.json'

export function manifest(records: Rec[]) {
  const newest = [...records].sort((a, b) => b.no - a.no)
  return {
    v: 1,
    minApp: '0.1.0',
    records: newest.length,
    first: newest.at(-1)?.date ?? '',
    latest: newest.slice(0, 5).map(({ no, date, path, title }) => ({ no, date, path, title })),
  }
}
