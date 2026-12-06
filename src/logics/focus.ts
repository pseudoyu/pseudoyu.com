/**
 * Tab inside a dialog: the stop after `at` (before it, going back), round from the last to the first; from outside
 *  them, the first (the last, going back)
 */
export function nextStop<T>(stops: T[], at: T | null, back = false): T | undefined {
  const n = stops.length
  const i = stops.indexOf(at as T)
  if (i < 0) {
    return stops[back
      ? n - 1
      : 0]
  }
  return stops[(i + (back
    ? -1
    : 1) + n) % n]
}
