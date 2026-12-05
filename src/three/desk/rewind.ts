// The rewind: hold R (or the CRT's power button on a phone) and the desk runs back to the morning through the same sky
// (daylight.ts); let go and it offers the record you read before. Timing and the record offered, as pure rules.

/** A tap of R types nothing and rewinds nothing: the hold has to last this long first */
export const HOLD_MS = 280
/** From the first frame of the rewind to the morning */
export const RUN_MS = 2200
/** A finger on the power button this long is a rewind and not a press */
export const LONG_PRESS_MS = 550

/** How far back the desk has run, 0 to 1, after R has been held `held` ms: slow to start, then quick, then slow again */
export function rewindAt(held: number) {
  const k = Math.min(1, Math.max(0, (held - HOLD_MS) / RUN_MS))
  return k * k * (3 - 2 * k)
}

/** The record offered when the rewind ends: the last one read to the end, or else the last one opened */
export function offerOf<T extends { path: string }>(read: string[], opened: string[], records: T[]): T | undefined {
  const norm = (p: string) => p.replace(/\/$/, '')
  for (const list of [read, opened]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const hit = records.find(r => norm(r.path) === norm(list[i]))
      if (hit)
        return hit
    }
  }
  return undefined
}
