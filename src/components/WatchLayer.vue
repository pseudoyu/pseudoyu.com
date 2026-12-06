<script setup lang="ts">
import { finds } from '~/logics/finds'
import { startHops } from '~/logics/hop'
import { paragraphsIn } from '~/logics/intercept'
import { machineRecords, minutes, PAGES, recordNo, reducedMotion, samaritanOn, useVisitor } from '~/logics/machine'
import { assess, clockOf, feedOf } from '~/logics/watch'
import '~/styles/watch.css'

// The show's ways of looking, on any page (loaded with MachineLayer, after the page): the cut between pages through
// the Machine's feed (hop.ts), Samaritan's read of what the visitor is really doing while it holds the site, and on a
// record, the Machine tracking its reader from the margin
const router = useRouter()
const route = useRoute()
const records = machineRecords(router.getRoutes())
const record = computed(() => records.find(r => r.path === route.path.replace(/\/$/, '')))
const { no, read } = useVisitor()

startHops(router, records, reducedMotion)

// how long on this page, and how far down it: what both reads below are made of
const since = ref(Date.now())
watch(() => route.path, () => since.value = Date.now())
// read when asked, not kept from scroll events, which a background tab holds back
function depth() {
  const total = document.documentElement.scrollHeight - innerHeight
  return total > 0
    ? Math.min(100, Math.round(scrollY / total * 100))
    : 100
}

// ---- Samaritan: OBJECTIVE and ASSESSMENT, typed out while it holds the site ----
const samLines = ref<{ k: string, v: string }[]>([])
const typed = ref(0)
let typeT: ReturnType<typeof setTimeout> | undefined
watch(samaritanOn, (on) => {
  clearTimeout(typeT)
  if (!on) {
    samLines.value = []
    return
  }
  samLines.value = assess({
    path: route.path,
    record: record.value && {
      no: record.value.no,
      min: minutes(record.value),
    },
    seconds: Math.round((Date.now() - since.value) / 1000),
    depth: depth(),
    read: read.value.length,
    finds: Object.keys(finds.value).length,
    photos: document.querySelectorAll('img[data-photo-index]').length,
    listed: document.querySelectorAll('main a.tr').length,
    visitor: no.value,
  })
  const total = samLines.value.reduce((n, l) => n + l.k.length + l.v.length, 0)
  typed.value = reducedMotion()
    ? total
    : 0
  // 80 characters a second after a beat, by the clock, so a slowed timer still types the right amount
  const t0 = Date.now() + 320
  const tick = () => {
    typed.value = Math.min(total, Math.max(0, Math.floor((Date.now() - t0) * 0.08)))
    if (typed.value < total)
      typeT = setTimeout(tick, 24)
  }
  if (typed.value < total)
    typeT = setTimeout(tick, 320)
})
// each line as far as the typing has got
const shown = computed(() => {
  let left = typed.value
  return samLines.value.map((l) => {
    const k = l.k.slice(0, Math.max(0, left))
    left -= l.k.length
    const v = l.v.slice(0, Math.max(0, left))
    left -= l.v.length
    return { k, v }
  }).filter(l => l.k)
})

// ---- on a record, beside the text from 1100 up: the reader tracked, the paragraph being read boxed ----
const side = useMediaQuery('(min-width: 1100px)')
const hud = ref<{ left: number, width: number } | null>(null)
const para = ref<{ x: number, y: number, w: number, h: number, i: number, n: number } | null>(null)
let queued = 0
function look() {
  queued = 0
  const art = document.querySelector('.page.rec .pbody > article')
  const prose = art?.querySelector('.prose')
  const body = art?.parentElement
  if (!side.value || !record.value || !art || !prose || !body) {
    hud.value = null
    para.value = null
    return
  }
  const a = art.getBoundingClientRect()
  const b = body.getBoundingClientRect()
  const line = innerHeight * 0.35
  // only while the text is what the screen is on
  if (a.top > line || a.bottom < line) {
    hud.value = null
    para.value = null
    return
  }
  // in the Contents' column: the grid's last track, at the end of the body's box
  const cs = getComputedStyle(body)
  const width = Number.parseFloat(cs.gridTemplateColumns.split(' ').pop() || '') || 168
  const right = b.right - Number.parseFloat(cs.paddingRight)
  hud.value = { left: right - width, width }
  const ps = paragraphsIn(prose)
  const i = ps.findIndex(p => p.getBoundingClientRect().bottom > line)
  const r = ps[i]?.getBoundingClientRect()
  para.value = r && r.top < innerHeight
    ? {
        x: r.left - 8,
        y: r.top - 6,
        w: r.width + 16,
        h: r.height + 12,
        i: i + 1,
        n: ps.length,
      }
    : null
}
const later = () => queued ||= requestAnimationFrame(look)
useEventListener(window, 'scroll', later, { passive: true })
useEventListener(window, 'resize', later, { passive: true })
watch([
  () => route.path,
  side,
], () => setTimeout(later, 120), { immediate: true })
const feed = computed(() => feedOf(route.path, records, PAGES).cam)
// the clock in the margin ticks only while it is up
const now = ref(Date.now())
const clock = useIntervalFn(() => now.value = Date.now(), 1000, { immediate: false })
watch(() => !!hud.value, (on) => {
  now.value = Date.now()
  if (on)
    clock.resume()
  else
    clock.pause()
})
</script>

<template>
  <div v-if="samaritanOn && shown.length" class="sam-read" role="status">
    <p v-for="l in shown" :key="l.k">
      <b>{{ l.k }}</b>{{ l.v }}
    </p>
  </div>
  <div v-if="hud && record" class="track" :style="{ left: `${hud.left}px`, width: `${hud.width}px` }" aria-hidden="true">
    <b>TRACKING · {{ recordNo(record.no) }}</b>
    <span><i>FEED</i>{{ feed }}</span>
    <span><i>ON RECORD</i>{{ clockOf(now - since) }}</span>
    <span v-if="para"><i>PARAGRAPH</i>{{ String(para.i).padStart(2, '0') }} / {{ String(para.n).padStart(2, '0') }}</span>
  </div>
  <span v-if="hud && para" class="track-box" :style="{ transform: `translate(${para.x}px, ${para.y}px)`, width: `${para.w}px`, height: `${para.h}px` }" aria-hidden="true" />
</template>
