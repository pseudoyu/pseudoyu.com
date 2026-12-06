import type { MaybeElementRef } from '@vueuse/core'
import type { Now } from '../../api/now'
import { say } from './machine'

export type { Now }

// Yu's live state (/api/now, from heyanpo.com, 5 minutes late there). One poll for the whole site: a minute apart
// while something that shows it is on screen, ten minutes apart while only the sky's weather is (it changes slowly),
// and none while the tab is hidden. The first ask waits for the page to load and go idle; the prerendered HTML never
// has any of it. Down or offline, everything sits idle
const EVERY = 60_000
const SLOW = 600_000
const DOWN_LINE = 'PRIMARY FEED DOWN · RUNNING ON CACHED RECORDS'

const now = shallowRef<Now | null>(null)
const down = ref(false)
const watching = ref(0)
const watchingSlow = ref(0)
let started = false
let saidDown = false

async function ask() {
  try {
    const r = await fetch('/api/now', {
      headers: { accept: 'application/json' },
    })
    const body = r.ok
      ? await r.json() as Now | { down: true }
      : null
    if (!body || 'down' in body)
      throw new Error('down')
    now.value = body
    down.value = false
  }
  catch {
    now.value = null
    down.value = true
    if (!saidDown) {
      saidDown = true
      // on the notice line over the page, as its RESTORED is: in the CRT it came seconds after the boot and pushed its
      // lines up a row (a layout shift)
      say(DOWN_LINE)
    }
  }
}

function start() {
  started = true
  const tab = useDocumentVisibility()
  const ready = ref(false)
  // a page that never goes idle (the CRT, the desk) still asks within a few seconds
  const go = () => 'requestIdleCallback' in window
    ? requestIdleCallback(() => ready.value = true, { timeout: 3000 })
    : setTimeout(() => ready.value = true, 200)
  if (document.readyState === 'complete')
    go()
  else
    window.addEventListener('load', go, { once: true })
  let last = 0
  let first: ReturnType<typeof setTimeout> | undefined
  let every: ReturnType<typeof setInterval> | undefined
  const tick = () => {
    last = Date.now()
    ask()
  }
  watchEffect(() => {
    clearTimeout(first)
    clearInterval(every)
    if (!ready.value || (!watching.value && !watchingSlow.value) || tab.value !== 'visible')
      return
    const gap = watching.value
      ? EVERY
      : SLOW
    // back in view within the gap: the next ask comes when it is up, not at once
    first = setTimeout(() => {
      tick()
      every = setInterval(tick, gap)
    }, Math.max(0, last + gap - Date.now()))
  })
}

/**
 * The shared live state; `el` is the element that shows it: the poll runs while one of them is visible, a minute
 * apart, or ten minutes apart when every visible one is `slow` (the sky)
 */
export function useNow(el?: MaybeElementRef, { slow = false } = {}) {
  if (typeof window !== 'undefined' && el) {
    if (!started)
      effectScope(true).run(start)
    const seen = useElementVisibility(el)
    const counter = slow
      ? watchingSlow
      : watching
    let counted = false
    const count = (v: boolean) => {
      if (v !== counted) {
        counter.value += v
          ? 1
          : -1
      }
      counted = v
    }
    watch(seen, count, { immediate: true })
    onScopeDispose(() => count(false))
  }
  return {
    now: readonly(now),
    down: readonly(down),
  }
}
