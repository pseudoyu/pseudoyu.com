<script setup lang="ts">
import { CASE, caseFile } from '~/logics/crt-eggs'
import { caseNext, dateIn, listenFeeds, machineDate, sameHour } from '~/logics/eggs-more'
import { found } from '~/logics/finds'
import { jstDay, machineRecords, recordNo, say, useVisitor } from '~/logics/machine'
import { uptime } from '~/logics/uptime'

// The polish round's anomalies that live on the page rather than in the terminal (eggs-more.ts has their arithmetic):
// the first number, the case's numbers worked, a visitor on two feeds, a pattern of life, the Machine's calendar on a
// date. Client only, loaded after the page beside EggsLayer
const route = useRoute()
const records = machineRecords(useRouter().getRoutes())
const { no, number, read } = useVisitor()
const first = uptime(records).first
const firstDay = first?.date.slice(0, 10) ?? ''

// ---- the first number: R-001, the oldest record (the pilot's first number) ----
// ---- the case: the number the terminal handed out, opened, is worked; the next comes on the status line ----
watch(() => route.path, (p) => {
  const path = p.replace(/\/$/, '')
  if (first && path === first.path) {
    found('first-number')
    say(`${recordNo(1)} · THE FIRST NUMBER · ${firstDay}`, 8000)
  }
  const c = caseFile.value
  if (!c.path || c.path !== path)
    return
  const step = c.step + 1
  const done = [...c.done, path]
  if (step === CASE) {
    caseFile.value = { step, path: '', done }
    found('the-numbers')
    say(`NUMBER WORKED · ${step} OF ${CASE} · CASE CLOSED`, 10000)
    return
  }
  const next = caseNext(number.value, step, records, [
    ...done,
    ...read.value,
  ])
  caseFile.value = { step, path: next?.path ?? '', done }
  if (next) {
    say(`NUMBER WORKED${step < CASE
      ? ` · ${step} OF ${CASE}`
      : ''} · NEXT ${recordNo(next.no)}`, 30000, next.path)
  }
}, { immediate: true })

// ---- two feeds: the same visitor open in two tabs ----
let hangUp: (() => void) | undefined
onMounted(() => {
  if (!('BroadcastChannel' in window))
    return
  hangUp = listenFeeds(new BroadcastChannel('machine.feeds'), () => route.path, (there) => {
    found('two-feeds')
    say(`VISITOR ${no.value} · TWO FEEDS · ${there}`, 6000)
  })
})

// ---- a pattern of life: back on another day in the hour of first contact; said on the visitor's first move, so it
// never talks over the page opening ----
const stopLife = useEventListener(window, ['pointerdown', 'keydown', 'scroll'], () => {
  stopLife()
  if (!sameHour(number.value))
    return
  found('pattern-of-life')
  say(`PATTERN OF LIFE · ${number.value.slice(4, 6)}:00 JST · AGAIN`, 6000)
}, { passive: true, capture: true })

// ---- the Machine's calendar: a date in the page, rested on (or pressed on glass), is a day since R-001 ----
interface Box { x: number, y: number, w: number, h: number }
const tag = ref<{ box: Box, t: string } | null>(null)
let restT: ReturnType<typeof setTimeout> | undefined
let hideT: ReturnType<typeof setTimeout> | undefined
let pressed = false
function dateOf(el: HTMLElement) {
  return dateIn({
    datetime: el.getAttribute('datetime'),
    text: el.textContent,
    href: el.closest('a')?.getAttribute('href'),
  }, records)
}
function show(el: HTMLElement) {
  const day = dateOf(el)
  if (!day || !firstDay)
    return false
  const r = el.getBoundingClientRect()
  tag.value = {
    box: {
      x: r.left + scrollX - 3,
      y: r.top + scrollY - 3,
      w: r.width + 6,
      h: r.height + 6,
    },
    t: `${machineDate(day, firstDay)} / ${machineDate(jstDay(), firstDay).slice(4)}`,
  }
  found('machine-date')
  return true
}
const timeAt = (t: EventTarget | null) => (t as Element | null)?.closest?.<HTMLElement>('main time') ?? null
useEventListener(document, 'pointerover', (e: PointerEvent) => {
  if (e.pointerType !== 'mouse')
    return
  const el = timeAt(e.target)
  clearTimeout(restT)
  if (!el) {
    tag.value = null
    return
  }
  restT = setTimeout(show, 1200, el)
}, { passive: true })
useEventListener(document, 'touchstart', (e: TouchEvent) => {
  const el = timeAt(e.target)
  pressed = false
  clearTimeout(restT)
  if (!el || e.touches.length > 1)
    return
  restT = setTimeout(() => {
    pressed = show(el)
    clearTimeout(hideT)
    hideT = setTimeout(() => tag.value = null, 3000)
  }, 600)
}, { passive: true })
for (const ev of ['touchmove', 'touchend', 'touchcancel'] as const)
  useEventListener(document, ev, () => clearTimeout(restT), { passive: true })
// the press that showed it is not also the phone's menu
useEventListener(document, 'contextmenu', (e: Event) => {
  if (pressed && timeAt(e.target))
    e.preventDefault()
})
useEventListener(window, 'scroll', () => tag.value = null, { passive: true })
watch(() => route.path, () => tag.value = null)

onUnmounted(() => {
  hangUp?.()
  clearTimeout(restT)
  clearTimeout(hideT)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="tag" class="md" aria-hidden="true" :style="{ left: `${tag.box.x}px`, top: `${tag.box.y}px`, width: `${tag.box.w}px`, height: `${tag.box.h}px` }">
      <b>{{ tag.t }}</b>
    </div>
  </Teleport>
</template>

<style scoped>
/* the Machine's calendar on a date: ink corners and a tag above, as F1's analysis draws them */
.md {
  --m: var(--color-text);
  position: absolute;
  z-index: 70;
  pointer-events: none;
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / 6px 1px,
    linear-gradient(var(--m), var(--m)) 0 0 / 1px 6px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 6px 1px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 1px 6px,
    linear-gradient(var(--m), var(--m)) 0 100% / 6px 1px,
    linear-gradient(var(--m), var(--m)) 0 100% / 1px 6px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 6px 1px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 1px 6px;
  background-repeat: no-repeat;
}
.md b {
  position: absolute;
  left: 0;
  bottom: calc(100% + 2px);
  padding: 0 4px;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  background: var(--color-text);
  color: var(--color-bg);
}
</style>
