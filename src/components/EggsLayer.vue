<script setup lang="ts">
import { band, classify, countWords, daysBetween, finishAt, KONAMI, midWord, typedWord } from '~/logics/eggs'
import { ALIASES, swipeOf, touchKey } from '~/logics/eggs-more'
import { found } from '~/logics/finds'
import { placeOf } from '~/logics/intercept'
import { claimContact, corners, crtSay, god, iceNine, jst, jstDay, machineRecords, machineView, paletteOpen, pFinish, recordNo, reducedMotion, samaritanOn, say, toCrt, useVisitor } from '~/logics/machine'
import '~/styles/print.css'

// The hidden interactions that have no object of their own (brief F and E): each one quiet, found rather than
// announced, and gone the moment the visitor moves on. Client only, loaded after the page
const route = useRoute()
const records = machineRecords(useRouter().getRoutes())
const { no, cls, read } = useVisitor()
const record = computed(() => records.find(r => r.path === route.path.replace(/\/$/, '')))

const fine = useMediaQuery('(hover: hover) and (pointer: fine)')
function typing(t: EventTarget | null) {
  const el = t as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}
/** A box on the page, in the document's coordinates */
interface Box { x: number, y: number, w: number, h: number }
function boxOf(r: DOMRect, pad = 4): Box {
  return {
    x: r.left + scrollX - pad,
    y: r.top + scrollY - pad,
    w: r.width + pad * 2,
    h: r.height + pad * 2,
  }
}
function at(b: Box) {
  return {
    left: `${b.x}px`,
    top: `${b.y}px`,
    width: `${b.w}px`,
    height: `${b.h}px`,
  }
}

// ---- F2, F12, F8: keys typed with no input focused ----
let buf = ''
let keys: string[] = []
const reboot = ref(false)
// the tap that completes it on glass also lands as a click, on the boot screen it just opened: not a skip
let bootAt = 0
function skipBoot() {
  if (Date.now() - bootAt > 500)
    reboot.value = false
}
/** One key of the old code, from the keyboard or from glass; true when it completes it */
function code(k: string) {
  keys = [...keys, k].slice(-KONAMI.length)
  if (keys.join() !== KONAMI.join())
    return false
  keys = []
  found('konami')
  reboot.value = true
  bootAt = Date.now()
  return true
}
// on glass the arrows are swipes and B, A two taps (eggs-more.ts); nothing here stops a scroll or a tap
let touchAt: { x: number, y: number, t: number } | null = null
useEventListener(window, 'touchstart', (e: TouchEvent) => {
  const p = e.touches[0]
  touchAt = e.touches.length === 1
    ? { x: p.clientX, y: p.clientY, t: e.timeStamp }
    : null
}, { passive: true })
useEventListener(window, 'touchend', (e: TouchEvent) => {
  const p = e.changedTouches[0]
  const k = touchAt && swipeOf(p.clientX - touchAt.x, p.clientY - touchAt.y, e.timeStamp - touchAt.t)
  touchAt = null
  if (k)
    code(touchKey(k, keys[keys.length - 1]))
}, { passive: true })
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (typing(e.target))
    return
  // F8: ⌘A / Ctrl+A selects the page as usual; the Machine counts what it selected
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !e.altKey) {
    requestAnimationFrame(selectAll)
    return
  }
  if (e.metaKey || e.ctrlKey || e.altKey)
    return
  if (reboot.value && e.key === 'Escape') {
    reboot.value = false
    return
  }
  if (code(e.key.length === 1
    ? e.key.toLowerCase()
    : e.key)) {
    return
  }
  if (e.key.length !== 1)
    return
  buf = (buf + e.key).slice(-16)
  // M and G are shortcuts; inside a word ("adm…", "northern lig…") they are only letters
  if ((e.key === 'm' || e.key === 'g') && midWord(buf))
    e.stopImmediatePropagation()
  const w = typedWord(buf)
  if (!w)
    return
  buf = ''
  if (w === 'help') {
    paletteOpen.value = true
  }
  else if (w === 'admin') {
    found('not-admin')
    say('YOU ARE NOT ADMIN', 4000)
  }
  else if (w === 'relevant') {
    // short enough for the status cell; the visitor's number is in the cell beside it
    say(`${read.value.length} READ · ${cls.value}`, 6000)
  }
  else if (w === 'god') {
    god(true)
    setTimeout(god, 2600, false)
  }
  else if (w === 'ice-9') {
    iceNine()
  }
  else if (w === 'northern lights') {
    // its hint says type them: the terminal runs it, here on home or opened full elsewhere
    toCrt(w)
  }
  else if (w === 'finch' || w === 'harold') {
    found('aliases')
    say(`NO HAROLD FINCH · ${ALIASES.join(' · ')}`, 6000)
  }
}, { capture: true })

// ---- F12: the full reboot, 4 s, Esc skips ----
const bootLines = computed(() => [
  'PSEUDOYU MODEL 4 · COLD BOOT',
  'MEMORY CHECK ............ OK',
  `${records.length} RECORDS INDEXED`,
  `VISITOR ${no.value} · ${cls.value}`,
  'RESUMING',
])
const bootShown = ref(0)
let bootT: ReturnType<typeof setTimeout> | undefined
watch(reboot, (v) => {
  clearTimeout(bootT)
  if (!v)
    return
  bootShown.value = reducedMotion()
    ? bootLines.value.length
    : 0
  const tick = () => {
    if (bootShown.value < bootLines.value.length) {
      bootShown.value++
      bootT = setTimeout(tick, 600)
    }
    else {
      // lines at 0.2 to 2.6 s, this tick at 3.2 s: gone at 4 s
      bootT = setTimeout(() => reboot.value = false, 800)
    }
  }
  bootT = setTimeout(tick, reducedMotion()
    ? 4000 - 1000
    : 200)
})

// ---- F8: every block on the page boxed for 1.2 s, with the count ----
const objects = shallowRef<Box[]>([])
let objT: ReturnType<typeof setTimeout> | undefined
function selectAll() {
  const all = [
    ...document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3, h4, p, li, pre, img, figure, table, blockquote, .win, button)'),
  ]
    .filter(el => el.offsetWidth || el.offsetHeight)
  if (!all.length)
    return
  found('select-all')
  objects.value = all
    .map(el => el.getBoundingClientRect())
    .filter(r => r.bottom > 0 && r.top < innerHeight)
    .slice(0, 300)
    .map(r => boxOf(r, 2))
  say(`${all.length.toLocaleString('en-US')} OBJECTS`, 1200)
  clearTimeout(objT)
  objT = setTimeout(() => objects.value = [], 1200)
}

// ---- F1: the pointer rests 8 s, and the Machine classifies what is under it ----
const analysis = ref<{ box: Box, t: string } | null>(null)
let px = -1
let py = -1
let idleT: ReturnType<typeof setTimeout> | undefined
function look() {
  const hit = document.elementFromPoint(px, py)?.closest<HTMLElement>('a, img, video, pre, button, h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption')
  if (!hit || !hit.closest('main'))
    return
  const tag = hit.tagName.toLowerCase()
  const src = hit instanceof HTMLImageElement
    ? hit.currentSrc || hit.src
    : ''
  const t = classify({
    tag,
    words: countWords(hit.textContent || ''),
    lines: tag === 'pre'
      ? (hit.textContent || '').trimEnd().split('\n').length
      : undefined,
    year: src.match(/(?:^|\D)(20[0-3]\d)(?:\D|$)/)?.[1] ?? record.value?.date.slice(0, 4),
    href: hit.getAttribute('href') || undefined,
    threat: samaritanOn.value,
  }, location.origin)
  if (!t)
    return
  analysis.value = {
    box: boxOf(hit.getBoundingClientRect(), 3),
    t,
  }
  found('analysis')
}
function moved(e: PointerEvent) {
  analysis.value = null
  clearTimeout(idleT)
  if (e.pointerType !== 'mouse' || !fine.value || reducedMotion())
    return
  px = e.clientX
  py = e.clientY
  idleT = setTimeout(look, 8000)
}
useEventListener(window, 'pointermove', moved, { passive: true })
useEventListener(window, 'scroll', () => analysis.value = null, { passive: true })

// ---- E4: a selection in a record gets corner marks and a tag: in a paragraph, INTERCEPTED and the book code of its
// first word (record.paragraph.word, counted as the cipher counts), so a reader can make codes of their own; elsewhere
// in the record, a long one is an excerpt. On a finger the tag goes under it, clear of the phone's own menu ----
const excerpt = ref<{ box: Box, t: string } | null>(null)
let selT: ReturnType<typeof setTimeout> | undefined
useEventListener(document, 'selectionchange', () => {
  clearTimeout(selT)
  selT = setTimeout(() => {
    const sel = getSelection()
    const art = document.querySelector('.page.rec article')
    if (!sel || sel.isCollapsed || !sel.rangeCount || !art || !record.value) {
      excerpt.value = null
      return
    }
    const range = sel.getRangeAt(0)
    const words = countWords(sel.toString())
    const prose = art.querySelector('.prose')
    const at = prose && art.contains(range.commonAncestorContainer)
      ? placeOf(range, prose)
      : undefined
    if (!art.contains(range.commonAncestorContainer) || (!at && !machineView.value && words < 8)) {
      excerpt.value = null
      return
    }
    excerpt.value = {
      box: boxOf(range.getBoundingClientRect(), 6),
      t: at
        ? `INTERCEPTED · ${record.value.no}.${at.p}.${at.w}${words > 1
          ? ` · ${words} WORDS`
          : ''}`
        : `EXCERPT · ${words} WORDS · ${recordNo(record.value.no)}`,
    }
    found('excerpt')
  }, 160)
})

// ---- F7: a long press on the admin's name in the footer ----
const admin = ref<Box | null>(null)
let pressT: ReturnType<typeof setTimeout> | undefined
let adminT: ReturnType<typeof setTimeout> | undefined
let pressed = false
useEventListener(document, 'pointerdown', (e: PointerEvent) => {
  const name = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('.foot .by')
  if (!name)
    return
  pressed = false
  clearTimeout(pressT)
  pressT = setTimeout(() => {
    pressed = true
    found('who-built-me')
    admin.value = boxOf(name.getBoundingClientRect(), 4)
    clearTimeout(adminT)
    adminT = setTimeout(() => admin.value = null, 4000)
  }, 700)
})
for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const)
  useEventListener(document, ev, () => clearTimeout(pressT))
// the press that drew the box is not also a right click or a selection on touch
useEventListener(document, 'contextmenu', (e: Event) => {
  if (pressed && (e.target as HTMLElement | null)?.closest?.('.foot .by'))
    e.preventDefault()
})

// ---- F10: the layout changes width under a resize: once a visit, only after the visitor has done something here,
// and only when the width comes to rest past a breakpoint (a drag there and back, or a window the browser sizes as it
// opens, is not one) ----
let lastBand = typeof window === 'undefined'
  ? 0
  : band(innerWidth)
let acted = false
for (const ev of ['pointerdown', 'keydown'] as const)
  useEventListener(window, ev, () => acted = true, { capture: true, passive: true })
let resizeT: ReturnType<typeof setTimeout> | undefined
useEventListener(window, 'resize', () => {
  clearTimeout(resizeT)
  resizeT = setTimeout(() => {
    const b = band(innerWidth)
    const crossed = b !== lastBand
    lastBand = b
    if (!crossed || !acted || sessionStorage.getItem('poi-optics'))
      return
    sessionStorage.setItem('poi-optics', '1')
    found('recalibrating')
    say('RECALIBRATING OPTICS', 1600)
  }, 400)
}, { passive: true })

// ---- F4: the network goes, the records stay ----
useEventListener(window, 'offline', () => {
  found('isolation')
  say('ISOLATED · CACHED RECORDS', 0)
})
useEventListener(window, 'online', () => say('PRIMARY FEED RESTORED', 4000))

// ---- E3: the tab looked away from, and back ----
const EMPTY_BOX = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4" fill="none" stroke="#888" stroke-width="2"/></svg>')}`
let lost: { title: string, icons: [HTMLLinkElement, string][] } | null = null
let backT: ReturnType<typeof setTimeout> | undefined
useEventListener(document, 'visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    clearTimeout(backT)
    if (!lost) {
      const icons = [
        ...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'),
      ].map(l => [l, l.href] as [HTMLLinkElement, string])
      lost = { title: document.title, icons }
    }
    document.title = `VISITOR ${no.value} · SIGNAL LOST`
    lost.icons.forEach(([l]) => l.href = EMPTY_BOX)
    return
  }
  if (!lost)
    return
  const was = lost
  lost = null
  was.icons.forEach(([l, href]) => l.href = href)
  document.title = 'REACQUIRED'
  found('signal-lost')
  backT = setTimeout(() => {
    if (document.title === 'REACQUIRED')
      document.title = was.title
  }, 2000)
})

// ---- E5: a record printed is a filed record ----
let printed: HTMLElement[] = []
useEventListener(window, 'beforeprint', () => {
  const r = record.value
  // a second beforeprint before its afterprint replaces the first set, never adds one
  printed.forEach(el => el.remove())
  if (!r)
    return
  found('print-dossier')
  const head = document.createElement('div')
  head.className = 'dossier-head'
  head.textContent = `RECORD ${recordNo(r.no)} · FILED ${jstDay(r.date)} JST · CLASS: PUBLIC`
  // the page footer, in the page's margin on every sheet (where the browser draws margin boxes)
  const foot = document.createElement('style')
  foot.textContent = `@page { @bottom-left { content: "PRINTED FOR VISITOR ${no.value}"; font: 600 8pt monospace; letter-spacing: 0.08em } }`
  document.body.prepend(head)
  document.head.append(foot)
  printed = [head, foot]
})
useEventListener(window, 'afterprint', () => {
  printed.forEach(el => el.remove())
  printed = []
})

// ---- F3: back on another day ----
const last = useLocalStorage('machine.last', '')
onMounted(() => nextTick(() => {
  const today = jstDay()
  const days = last.value
    ? daysBetween(last.value, today)
    : 0
  last.value = today
  if (days < 1 || !claimContact())
    return
  found('reacquired')
  // short enough for the status cell at a desk's width (the coordinator's call over the brief's longer line)
  say(`CONTACT REACQUIRED · ${days} DAY${days === 1
    ? ''
    : 'S'}`, 8000)
}))

// ---- E7: in its view, on a record, the reader's chance of finishing, from what they really scrolled past ----
const seenTenths = ref(new Set<number>())
watch(() => route.path, () => seenTenths.value = new Set())
function lookTenths() {
  const a = document.querySelector('.page.rec article')
  const r = a?.getBoundingClientRect()
  if (!r || r.height <= 0)
    return
  const from = Math.max(0, -r.top / r.height)
  const to = Math.min(1, (innerHeight - r.top) / r.height)
  let grew = false
  for (let k = Math.floor(from * 10); k < Math.ceil(to * 10); k++) {
    if (!seenTenths.value.has(k)) {
      seenTenths.value.add(k)
      grew = true
    }
  }
  if (grew)
    seenTenths.value = new Set(seenTenths.value)
}
useEventListener(window, 'scroll', lookTenths, { passive: true })
watch([machineView, record], () => nextTick(lookTenths))
const tracker = computed(() => {
  const r = record.value
  if (!machineView.value || !r)
    return null
  const seen = seenTenths.value.size / 10
  return {
    p: finishAt(pFinish(r, records), seen).toFixed(2),
    seen: Math.round(seen * 100),
  }
})

// ---- E9: in its view, the visitor's own pointer is boxed, a step behind (critically damped), by class ----
const tag = ref<{ x: number, y: number } | null>(null)
let aim = { x: 0, y: 0 }
let vel = { x: 0, y: 0 }
let springF = 0
let springT = 0
function spring(t: number) {
  const dt = Math.min(0.05, (t - (springT || t)) / 1000)
  springT = t
  const w = 18
  const p = tag.value!
  const ax = -2 * w * vel.x - w * w * (p.x - aim.x)
  const ay = -2 * w * vel.y - w * w * (p.y - aim.y)
  vel = { x: vel.x + ax * dt, y: vel.y + ay * dt }
  tag.value = { x: p.x + vel.x * dt, y: p.y + vel.y * dt }
  // at rest nothing is drawn: the loop stops once it has caught up
  if (Math.hypot(tag.value.x - aim.x, tag.value.y - aim.y) < 0.3 && Math.hypot(vel.x, vel.y) < 2) {
    tag.value = { ...aim }
    springF = 0
    springT = 0
    return
  }
  springF = requestAnimationFrame(spring)
}
useEventListener(window, 'pointermove', (e: PointerEvent) => {
  if (!machineView.value || e.pointerType !== 'mouse' || !fine.value || reducedMotion()) {
    tag.value = null
    return
  }
  aim = { x: e.clientX, y: e.clientY }
  if (!tag.value) {
    tag.value = { ...aim }
    vel = { x: 0, y: 0 }
  }
  if (!springF)
    springF = requestAnimationFrame(spring)
}, { passive: true })
watch(machineView, (on) => {
  if (!on) {
    cancelAnimationFrame(springF)
    springF = 0
    tag.value = null
  }
})
const watched = computed(() => samaritanOn.value
  ? 'threat'
  : cls.value === 'ANALOG INTERFACE'
    ? 'ai'
    : 'subject')

// ---- F5: a minute before midnight in Tokyo the terminal warns, with the seconds really left (none under ten: the
// wipe comes first); at midnight its scrollback goes ----
let warned = ''
let lastDay = jstDay()
// useIntervalFn starts only in the browser, so the static build never holds a timer
useIntervalFn(() => {
  const now = jst(Date.now())
  const day = now.slice(0, 10)
  if (now.slice(11, 16) === '23:59' && warned !== day) {
    warned = day
    const left = 60 - Number(now.slice(17, 19))
    if (left >= 10) {
      crtSay([`MEMORY COMPRESSION IN ${left} S.`], 'd')
      say(`MEMORY COMPRESSION IN ${left} S`, 8000)
    }
  }
  if (day !== lastDay) {
    lastDay = day
    crtSay(['00:00 JST · SCROLLBACK COMPRESSED.'], 'wipe')
  }
}, 5000)

// ---- J5: five minutes on screen and untouched: dormant; any move brings it back ----
const { idle } = useIdle(300_000)
let dormant = false
watch(idle, (v) => {
  if (v && document.visibilityState === 'visible') {
    dormant = true
    say(`VISITOR ${no.value} · DORMANT`, 0)
  }
  else if (!v && dormant) {
    dormant = false
    say('WELCOME BACK', 3000)
  }
})

onUnmounted(() => {
  cancelAnimationFrame(springF)
  ;[
    bootT,
    objT,
    idleT,
    selT,
    pressT,
    adminT,
    resizeT,
    backT,
  ].forEach(clearTimeout)
  printed.forEach(el => el.remove())
})
</script>

<template>
  <Teleport to="body">
    <div class="eggs" aria-hidden="true">
      <span v-for="(b, i) in objects" :key="i" class="obj" :style="at(b)" />
      <span v-if="analysis" class="an" :style="at(analysis.box)"><b>{{ analysis.t }}</b></span>
      <span v-if="excerpt" class="bx y ex" :class="{ low: !fine }" :style="at(excerpt.box)"><b>{{ excerpt.t }}</b></span>
      <span v-if="admin" class="bx y adm" :style="at(admin)"><span class="cap"><b>ADMIN</b><i>THE ONE WHO BUILT ME</i></span></span>
    </div>
    <div v-if="tracker" class="pf" aria-hidden="true">
      <!-- not the strip's READ (where you are on the page): how much of the text has been on screen, never going down -->
      <b>P(FINISH)</b><span>{{ tracker.p }}</span><i>TEXT SEEN {{ tracker.seen }}%</i>
    </div>
    <!-- the show's marks: a white box watches a subject; the analog interface is black with yellow corners and
         crosshairs; Samaritan marks its target with a red triangle, point down -->
    <div v-if="tag" class="me" :class="watched" :style="{ transform: `translate(${tag.x - 22}px, ${tag.y - 22}px)` }" aria-hidden="true">
      <svg viewBox="0 0 44 44" width="44" height="44">
        <path v-if="watched === 'threat'" class="tri" d="M3 5 H41 L22 39 Z" />
        <template v-else>
          <rect class="frame" x="0.75" y="0.75" width="42.5" height="42.5" />
          <path v-if="watched === 'ai'" class="cross" :d="`${corners(0.75, 0.75, 42.5, 42.5, 9)} M22 0.75 v6 M22 43.25 v-6 M0.75 22 h6 M43.25 22 h-6`" />
        </template>
      </svg>
      <b>VISITOR {{ no }} · {{ watched === 'threat' ? 'THREAT' : cls }}</b>
    </div>
    <div v-if="reboot" class="reboot" role="status" aria-live="polite" @click="skipBoot">
      <p v-for="l in bootLines.slice(0, bootShown)" :key="l">
        {{ l }}
      </p>
      <span class="skip">ESC TO SKIP</span>
    </div>
  </Teleport>
</template>

<style scoped>
.eggs {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 70;
  pointer-events: none;
}
.eggs > span {
  position: absolute;
}
/* F8: each object, a thin ink frame */
.obj {
  box-shadow: inset 0 0 0 1px var(--color-text);
  opacity: 0.55;
}
/* F1: ink corners, the class on a tag above them; the yellow stays with whatever is in focus */
.an {
  --m: var(--color-text);
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / 10px 1px,
    linear-gradient(var(--m), var(--m)) 0 0 / 1px 10px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 10px 1px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 1px 10px,
    linear-gradient(var(--m), var(--m)) 0 100% / 10px 1px,
    linear-gradient(var(--m), var(--m)) 0 100% / 1px 10px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 10px 1px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 1px 10px;
  background-repeat: no-repeat;
}
.an b {
  position: absolute;
  left: 0;
  bottom: calc(100% + 2px);
  padding: 0 4px;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  background: var(--color-text);
  color: var(--color-bg);
}
/* E4 on a finger: the tag under the selection, where the phone's copy menu is not */
.ex.low b {
  bottom: auto;
  top: calc(100% + 2px);
}
/* F7: the tag and its line both under the name, so the footer's line above stays readable */
.adm .cap {
  position: absolute;
  left: -1px;
  top: calc(100% + 2px);
  display: flex;
}
.adm .cap b {
  position: static;
}
.adm i {
  padding: 0 4px;
  font: 600 11px/14px var(--font-mono);
  font-style: normal;
  letter-spacing: 0.08em;
  white-space: nowrap;
  background: var(--color-text);
  color: var(--color-bg);
}
/* E7: in the margin beside the record, ink corners like F1's; only where the window has a margin */
.pf {
  position: fixed;
  right: 16px;
  bottom: 72px;
  z-index: 70;
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-text);
  background:
    linear-gradient(var(--color-text), var(--color-text)) 0 0 / 8px 1px,
    linear-gradient(var(--color-text), var(--color-text)) 0 0 / 1px 8px,
    linear-gradient(var(--color-text), var(--color-text)) 100% 0 / 8px 1px,
    linear-gradient(var(--color-text), var(--color-text)) 100% 0 / 1px 8px,
    linear-gradient(var(--color-text), var(--color-text)) 0 100% / 8px 1px,
    linear-gradient(var(--color-text), var(--color-text)) 0 100% / 1px 8px,
    linear-gradient(var(--color-text), var(--color-text)) 100% 100% / 8px 1px,
    linear-gradient(var(--color-text), var(--color-text)) 100% 100% / 1px 8px,
    var(--color-bg);
  background-repeat: no-repeat;
  pointer-events: none;
}
.pf span {
  font-size: 20px;
  line-height: 24px;
  font-variant-numeric: tabular-nums;
}
.pf i {
  font-style: normal;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 1099px) {
  .pf {
    display: none;
  }
}
/* E9: the pointer's box; white reads on both looks with a dark hairline under it */
.me {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 71;
  width: 44px;
  height: 44px;
  pointer-events: none;
}
.me svg {
  display: block;
  overflow: visible;
  fill: none;
}
.me .frame {
  stroke: #f4f4f2;
  stroke-width: 1.5;
  filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.7));
}
.me.ai .frame {
  stroke: #0a0a0a;
  filter: drop-shadow(0 0 1px rgba(255, 255, 255, 0.5));
}
.me .cross {
  stroke: var(--mark);
  stroke-width: 2;
}
.me .tri {
  stroke: #e0262b;
  stroke-width: 2;
}
.me b {
  position: absolute;
  left: 0;
  top: calc(100% + 3px);
  padding: 0 4px;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  background: #f4f4f2;
  color: #0a0a0a;
}
.me.ai b {
  background: #0a0a0a;
  color: var(--mark);
}
.me.threat b {
  background: #e0262b;
  color: #fff;
}
/* F12 */
.reboot {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0 max(24px, 12vw);
  font: 400 15px/26px var(--font-mono);
  letter-spacing: 0.06em;
  background: var(--color-term);
  color: var(--color-term-text);
  cursor: pointer;
}
.reboot p:last-of-type::after {
  content: '█';
  margin-left: 4px;
}
.skip {
  position: absolute;
  right: 20px;
  bottom: 16px;
  font-size: 11px;
  color: var(--color-term-dim);
}
</style>

<style>
/* F7: the name presses like a key, without a callout or a selection on touch */
.foot .by {
  -webkit-touch-callout: none;
  user-select: none;
}
</style>
