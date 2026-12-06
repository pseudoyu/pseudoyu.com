import type { Read } from './reads'
import { useLocalStorage } from '@vueuse/core'

// What this visitor has already been shown, kept only in this browser: the intercepts they landed on (/daily?at=), by
// id, when; the records read to the end are RecordComplete's (machine.reads). The lists mark them SEEN with the day
/** intercept id → when it was last opened, epoch ms; the newest 300 */
export const dailySeen = useLocalStorage<Record<string, number>>('machine.daily-seen', {})
export const recordReads = useLocalStorage<Read[]>('machine.reads', [])

/** One intercept opened now; gives back when it was opened before, if it was */
export function openIntercept(id: string | number) {
  const before = dailySeen.value[id]
  const kept = Object.entries(dailySeen.value).sort((a, b) => b[1] - a[1]).slice(0, 299)
  dailySeen.value = {
    ...Object.fromEntries(kept),
    [id]: Date.now(),
  }
  return before as number | undefined
}
