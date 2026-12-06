// SIMULATE drawn as the show's If-Then-Else: the records the Machine weighed for this visitor as branches, each with
// its chance of being finished and what finishing it would make of them, and the one it takes. Pure; crt.ts feeds it
// pickNext's ranking, and SimBranches.vue draws it on the glass
import { onThisDay } from './eggs'

interface Rec {
  path: string
  title: string
  date: string
  no: number
}

export interface Branch {
  no: number
  title: string
  path: string
  /** P(FINISH) */
  p: number
  /** what finishing it makes of the visitor */
  then: string
  /** written on this day in an earlier year */
  today?: string
  taken: boolean
}

export interface Sim {
  day: string
  /** one run per unread record weighed */
  runs: number
  branches: Branch[]
}

/** The classes reading moves a visitor through (machine.ts's levels): three records read, then ten */
export function thenOf(read: number) {
  const n = read + 1
  const next = n === 3
    ? 'POI'
    : n === 10
      ? 'ASSET'
      : n < 3
        ? `${3 - n} MORE TO POI`
        : n < 10
          ? `${10 - n} MORE TO ASSET`
          : ''
  return next
    ? `${n} READ · ${next}`
    : `${n} READ`
}

/**
 * Three branches: the pick and the next best, and today's record from an earlier year if it is still unread (else the
 * third best). `ranked` is best first, as pickNext gives it; `p` is pFinish
 */
export function branchesOf<T extends Rec>(ranked: T[], p: (r: T) => number, read: number, day: string): Sim {
  const top = ranked.slice(0, 2)
  const old = onThisDay(ranked, day)
  const third = old && !top.includes(old)
    ? old
    : ranked[2]
  const picked = [...top, third].filter((r): r is T => !!r)
  return {
    day,
    runs: ranked.length,
    branches: picked.map((r, i) => ({
      no: r.no,
      title: r.title,
      path: r.path,
      p: p(r),
      then: thenOf(read),
      today: r === old
        ? r.date.slice(0, 4)
        : undefined,
      taken: i === 0,
    })),
  }
}
