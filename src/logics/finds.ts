// The anomalies: which hidden things this visitor has found. Kept only in this browser (localStorage) and never sent
// anywhere. Each egg calls found('<id>') where it happens. The list itself, with names and hints, is finds-list.ts,
// kept out of the first script; a test checks that every id there is called somewhere in src
import { useLocalStorage } from '@vueuse/core'
import { ref } from 'vue'
import { jstDay } from './jst'

interface Logged {
  /** the Tokyo day it was found */
  d: string
  /** found after a hint */
  a?: 1
}
export const finds = useLocalStorage<Record<string, Logged>>('machine.finds', {})
/** hints asked per id: 1 vague, 2 closer */
export const hints = useLocalStorage<Record<string, number>>('machine.hints', {})
/** the sections this browser has been to, for the file's map */
export const visited = useLocalStorage<string[]>('machine.sections', [])
/** Every anomaly found: set where the list is loaded (FindsLayer), read by the CRT for channel 0 without loading it */
export const complete = useLocalStorage('machine.complete', false)

/** A count the Machine's way, padded to the total's width: 06/45 */
export function findsOf(n: number, total: number) {
  return `${String(n).padStart(String(total).length, '0')}/${total}`
}

/** The file, open over any page */
export const fileOpen = ref(false)
export function openFile() {
  fileOpen.value = true
}

/** A find just logged, for the top line: one at a time, 2.4 s each */
export const findNotice = ref<{ id: string, n: number, key: number } | null>(null)
const waiting: { id: string, n: number }[] = []
let showing = false
function next() {
  const f = waiting.shift()
  showing = !!f
  findNotice.value = f
    ? { ...f, key: Date.now() + Math.random() }
    : null
  if (f)
    setTimeout(next, 2400)
}

/** Logs a find; true the first time. It speaks only then, and only because the visitor did something */
export function found(id: string) {
  if (typeof window === 'undefined' || finds.value[id])
    return false
  finds.value = {
    ...finds.value,
    [id]: hints.value[id]
      ? {
          d: jstDay(),
          a: 1,
        }
      : {
          d: jstDay(),
        },
  }
  // useLocalStorage stops writing until the next tick after each write (the storage event it sends itself), so a
  // second find in the same tick (the 404 and its own number, three records and ten) stayed in memory only: write now
  try {
    localStorage.setItem('machine.finds', JSON.stringify(finds.value))
  }
  catch {}
  waiting.push({ id, n: Object.keys(finds.value).length })
  if (!showing)
    next()
  return true
}

export function isFound(id: string) {
  return !!finds.value[id]
}

/** A section opened: kept for the file's map; all of them is a find of its own */
export function visitSection(path: string, all: readonly string[]) {
  const s = all.find(to => path === to || path.startsWith(`${to}/`))
  if (!s || visited.value.includes(s))
    return
  visited.value = [...visited.value, s]
  if (all.every(to => visited.value.includes(to)))
    found('every-section')
}

/** "PURGE": everything the Machine keeps on this visitor goes; the sound setting stays. The page starts over */
export function purge() {
  Object.keys(localStorage)
    .filter(k => k.startsWith('machine.') && k !== 'machine.sound-on')
    .forEach(k => localStorage.removeItem(k))
  location.reload()
}
