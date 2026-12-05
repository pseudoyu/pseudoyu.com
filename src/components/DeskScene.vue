<script setup lang="ts">
import type { Desk, DeskId } from '~/three/desk'
import { createTerminal } from '~/logics/crt'
import { claimContact, machineRecords, onCrt, pickNext, recordNo, reducedMotion, ringing, useDaily, useVisitor } from '~/logics/machine'
import { sky } from '~/logics/sky'
import { deskOrder, WIDE } from '~/three/desk/layout'
import { deskMode, pickTier } from '~/three/desk/quality'
import { offerOf } from '~/three/desk/rewind'
import photos from '../../photos/data'

// The home's desk in three.js, over the DOM objects it grows out of: the slot (the DOM band) is what the server renders
// and what stays without WebGL, on Save-Data, on a weak device. Once the page has its first picture the scene loads in
// its own chunk and fades in over the band. Every object also has a real button below, in desk order.
const router = useRouter()
const records = machineRecords(router.getRoutes())
const posts = records.filter(r => r.type.split('+').includes('blog'))
const { no, cls, read } = useVisitor()
const daily = useDaily()

const root = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const ta = ref<HTMLTextAreaElement>()
const mode = ref<'live' | 'still' | 'none' | ''>('')
const live = ref(false)
const gone = ref(false)
let desk: Desk | null = null
let reduce = false

const term = createTerminal({
  records,
  no,
  cls,
  read,
  go: p => router.push(p),
  channel: (n, c) => desk?.crt.setCh(n, c),
  reduce: () => reduce,
  hear: lines => desk?.crt.hear(lines),
})
const typing = ref(false)
watch([term.lines, term.cmd], () => desk?.crt.dirty(), { deep: true })

// ---- what the marks say, and where they are ----
const ITEMS: Record<DeskId, { label: string, icon: string, say: string }> = {
  crt: { label: 'Terminal', icon: 'com.mitchellh.ghostty', say: 'TERMINAL · CLICK, THEN TYPE help' },
  phone: { label: 'Line 4', icon: 'audio-input-microphone', say: 'PICK UP LINE 4' },
  printer: { label: 'Daily', icon: 'text-x-generic', say: 'FEED THE NEXT INTERCEPT' },
  prints: { label: 'Photos', icon: 'folder-pictures', say: 'PICK IT UP' },
  tapes: {
    label: 'Records',
    icon: 'folder-documents',
    say: posts[0]
      ? `${recordNo(posts[0].no)} · ${posts[0].title}`
      : 'RECORDS',
  },
  plan: { label: 'House', icon: 'go-home', say: 'CLICK A ROOM' },
}
const order = ref<DeskId[]>(deskOrder(WIDE))
const labels = reactive<Record<string, string>>({})
const mk = ref<{ id: string, x: number, y: number, w: number, h: number } | null>(null)
const mkLabel = computed(() => mk.value
  ? labels[mk.value.id] || ITEMS[mk.value.id as DeskId].say
  : '')
const status = ref('')

// ---- line 4, lifted ----
const phoneUp = ref(false)
const answered = ref<ReturnType<typeof pickNext>>()

// ---- the rewind ----
const rew = ref(0)
const hour = ref('')
const offer = ref<{ no: string, title: string, path: string } | { none: true } | null>(null)
let peak = 0
let offerTimer: ReturnType<typeof setTimeout> | undefined
const readList = useLocalStorage<string[]>('machine.read', [])
const openedList = useLocalStorage<string[]>('machine.opened', [])
function release() {
  desk?.hold(false)
  if (peak > 0.5) {
    const r = offerOf(readList.value, openedList.value, records)
    offer.value = r
      ? {
          no: recordNo(r.no),
          title: r.title,
          path: r.path,
        }
      : { none: true }
    clearTimeout(offerTimer)
    offerTimer = setTimeout(() => (offer.value = null), 9000)
  }
  peak = 0
}
let inView = false
function onKey(e: KeyboardEvent) {
  const t = e.target as Element | null
  if (e.key !== 'r' && e.key !== 'R')
    return
  if (e.metaKey || e.ctrlKey || e.altKey || t?.closest?.('input, textarea, select, [contenteditable]'))
    return
  if (e.type === 'keydown' && !e.repeat && inView && desk)
    desk.hold(true)
  else if (e.type === 'keyup')
    release()
}

// ---- the keyboard on the CRT: a hidden textarea while it is selected ----
function focusTerm() {
  ta.value?.focus({ preventScroll: true })
}
function onInput() {
  // one line only: what was pasted with a newline runs up to it
  const v = ta.value!.value
  const nl = v.indexOf('\n')
  term.cmd.value = nl < 0
    ? v
    : v.slice(0, nl)
  if (nl >= 0) {
    ta.value!.value = ''
    term.run(term.cmd.value)
    term.cmd.value = ''
  }
}
function onTaKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    ta.value?.blur()
    return
  }
  if (term.key(e))
    ta.value!.value = term.cmd.value
}
// read aloud: the last lines once they are typed out
const said = ref('')
let sayTimer: ReturnType<typeof setTimeout> | undefined
watch(() => term.lines.value.length, () => {
  clearTimeout(sayTimer)
  sayTimer = setTimeout(() => {
    said.value = term.lines.value.slice(-4).map(l => (l.p
      ? `> ${l.t}`
      : l.t)).join('\n')
  }, 700)
})

let offCrt: (() => void) | undefined
let printTimer: ReturnType<typeof setTimeout> | undefined
let seen: IntersectionObserver | undefined

async function start() {
  const nav = navigator as Navigator & { deviceMemory?: number, connection?: { saveData?: boolean } }
  const env = {
    width: innerWidth,
    height: innerHeight,
    coarse: matchMedia('(pointer: coarse)').matches,
    cores: nav.hardwareConcurrency,
    memory: nav.deviceMemory,
    webgl: 'WebGL2RenderingContext' in window,
    saveData: !!nav.connection?.saveData,
    reduced: reduce,
  }
  mode.value = deskMode(env)
  if (mode.value === 'none')
    return
  await nextTick()
  await document.fonts?.ready
  const { createDesk } = await import('~/three/desk')
  if (!canvas.value)
    return
  try {
    desk = createDesk(canvas.value, {
      tier: pickTier(env),
      still: mode.value === 'still',
      crt: {
        term,
        daily,
        focused: () => typing.value,
        focus: focusTerm,
        hold: on => (on
          ? desk?.hold(true)
          : release()),
        status: (t) => {
          status.value = t
        },
        label: (t) => {
          labels.crt = t
        },
      },
      things: {
        posts,
        daily,
        photos,
        ringing,
        go: p => router.push(p),
        phone(up, ans) {
          phoneUp.value = up
          answered.value = ans
            ? pickNext(records)
            : undefined
        },
        label(id, t) {
          labels[id] = t
        },
      },
      onMark(m) {
        mk.value = m
      },
      onReady() {
        live.value = true
        setTimeout(() => (gone.value = true), reduce ? 0 : 420)
      },
      sky: sky.value,
      onRewind(k, jst) {
        rew.value = k
        peak = Math.max(peak, k)
        hour.value = jst
      },
    })
  }
  catch (e) {
    if (import.meta.env.DEV) {
      console.error(e);
      (window as any).__deskErr = String((e as Error).stack)
    }
    mode.value = 'none'
    return
  }
  order.value = desk.order() as DeskId[]
  if (import.meta.env.DEV)
    (window as any).__desk = desk
  term.boot()
  offCrt = onCrt((ls, c) => {
    if (desk?.crt.isOn())
      term.type(ls, c)
  })
  // the Machine prints by itself, once a visit, if nothing else has reached out first
  printTimer = setTimeout(function attempt() {
    if (document.hidden || !inView) {
      printTimer = setTimeout(attempt, 4000)
      return
    }
    const pick = pickNext(records)
    if (pick && claimContact())
      desk?.printer.print([`NEXT · ${recordNo(pick.record.no)} · P ${pick.p.toFixed(2)}`, pick.record.title, pick.reason], pick.record.path)
  }, 26000)
}

// the light follows the sky over Asakusa: the dial, the minute, the pinned looks
watch(sky, s => desk?.setSky(s))

onMounted(() => {
  reduce = reducedMotion()
  seen = new IntersectionObserver((es) => {
    inView = es[es.length - 1].isIntersecting
  })
  seen.observe(root.value!)
  addEventListener('keydown', onKey)
  addEventListener('keyup', onKey)
  // after the page's first picture, when the main thread has a moment
  const go = () => ('requestIdleCallback' in window
    ? requestIdleCallback(() => start(), { timeout: 1500 })
    : setTimeout(start, 200))
  if (document.readyState === 'complete')
    go()
  else
    addEventListener('load', go, { once: true })
})
onUnmounted(() => {
  removeEventListener('keydown', onKey)
  removeEventListener('keyup', onKey)
  seen?.disconnect()
  clearTimeout(printTimer)
  clearTimeout(offerTimer)
  clearTimeout(sayTimer)
  offCrt?.()
  term.stop()
  desk?.dispose()
  desk = null
})
</script>

<template>
  <div ref="root" class="desk" :class="{ live, still: mode === 'still' }">
    <div v-if="!gone" class="dom" :aria-hidden="live || undefined">
      <slot />
    </div>
    <div v-if="mode && mode !== 'none'" class="stage">
      <canvas ref="canvas" aria-hidden="true" />
      <div class="film" aria-hidden="true">
        <i class="grain" /><i class="leak" />
      </div>
      <div v-if="mk" class="cmk mk" :style="{ left: `${mk.x}px`, top: `${mk.y}px`, width: `${mk.w}px`, height: `${mk.h}px` }" aria-hidden="true">
        <span class="mk-l" :class="{ up: mk.y > 40 }">{{ mkLabel }}</span>
      </div>

      <div v-if="rew > 0.02" class="rew" :style="{ '--k': rew.toFixed(3) }" aria-hidden="true">
        <span class="tag">◀◀ REWIND</span><span class="tag dim">{{ hour }}</span>
      </div>
      <div v-if="offer" class="pop offer" role="status">
        <template v-if="'none' in offer">
          <span class="lbl">Rewind</span>
          <span>Nothing read yet. Pick a tape.</span>
        </template>
        <template v-else>
          <span class="lbl">Rewind · {{ offer.no }}</span>
          <RouterLink :to="offer.path" class="t">
            {{ offer.title }}
          </RouterLink>
          <span class="lbl dim">The last record you read</span>
        </template>
        <button class="btn sm x" aria-label="Close" @click="offer = null">
          ×
        </button>
      </div>

      <div v-if="phoneUp" class="pop call" role="dialog" aria-label="Line 4">
        <span class="lbl">Line 4 · connected</span>
        <RouterLink v-if="answered" :to="answered.record.path" class="next">
          <b>NEXT</b><b>{{ recordNo(answered.record.no) }}</b><b>P {{ answered.p.toFixed(2) }}</b><span>{{ answered.record.title }}</span>
        </RouterLink>
        <div class="tbl">
          <RouterLink class="tr" to="/chat#约个时间聊聊天">
            <span>Chat</span><span class="u">10 min · free</span>
          </RouterLink>
          <RouterLink class="tr" to="/chat#预约咨询">
            <span>Consulting</span><span class="u">40 min</span>
          </RouterLink>
        </div>
      </div>

      <textarea
        ref="ta" class="ta" rows="1" aria-label="Type to the screen" spellcheck="false" autocomplete="off" autocapitalize="off"
        @input="onInput" @keydown="onTaKey" @focus="typing = true; desk?.focus('crt'); desk?.lean(true); desk?.crt.dirty()" @blur="typing = false; desk?.focus(null); desk?.lean(false); desk?.crt.dirty()"
      />
      <div class="sr" aria-live="polite">
        {{ said }}
      </div>
      <div class="sr" aria-live="polite">
        {{ status }}
      </div>
    </div>
    <ol v-if="live" class="keys" aria-label="On the desk">
      <li v-for="(id, i) in order" :key="id">
        <button class="btn sm" @focus="desk?.focus(id)" @blur="desk?.focus(null)" @click="desk?.activate(id)">
          <img :src="`/icons/machine/${ITEMS[id].icon}.svg`" alt="" width="16" height="16">
          <i>{{ String(i + 1).padStart(2, '0') }}</i>{{ ITEMS[id].label }}
        </button>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.desk {
  position: relative;
}
/* until the scene is ready it waits, unseen, over the DOM band; then the band fades out under it */
.stage {
  position: absolute;
  inset: 0 0 auto;
  aspect-ratio: 2 / 1;
  max-height: 600px;
  opacity: 0;
  pointer-events: none;
  overflow: hidden;
  border: 1px solid;
  border-color: var(--well-edge);
  background: var(--desk);
  transition: opacity 400ms;
}
.live .stage {
  position: relative;
  opacity: 1;
  pointer-events: auto;
}
.live .dom {
  position: absolute;
  inset: 0 0 auto;
  opacity: 0;
  pointer-events: none;
  transition: opacity 400ms;
}
.still .stage,
.still .dom {
  transition: none;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: pan-y;
}
/* the film: over the picture only, never the page; static, so a still desk draws nothing more */
.film,
.film i {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.film {
  box-shadow:
    inset 0 0 0 1px var(--edge-k),
    inset 0 0 120px rgba(8, 18, 40, 0.42);
}
.grain {
  opacity: 0.035;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.6 -.3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
}
.leak {
  background: radial-gradient(40% 55% at 100% 0%, rgba(255, 170, 90, 0.16), transparent 70%);
  mix-blend-mode: screen;
}
html.dark .leak {
  opacity: 0.35;
}
/* the corner marks round what is in focus, and one mono line of what it does */
.mk {
  position: absolute;
  pointer-events: none;
}
.mk-l {
  position: absolute;
  left: -5px;
  top: calc(100% + 8px);
  max-width: 320px;
  padding: 0 6px;
  font: 500 10px/16px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: var(--color-title);
  color: var(--color-title-text);
}
.mk-l.up {
  top: auto;
  bottom: calc(100% + 8px);
}
.rew {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 14px 16px;
  background: repeating-linear-gradient(
    180deg,
    transparent 0 46px,
    rgba(236, 228, 207, calc(0.08 * var(--k))) 46px 49px
  );
  animation: wind 0.6s linear infinite;
}
@keyframes wind {
  to {
    background-position: 0 -49px;
  }
}
.tag {
  padding: 0 6px;
  font: 600 11px/18px var(--font-mono);
  letter-spacing: 0.08em;
  background: var(--color-title);
  color: var(--color-title-text);
}
.tag.dim {
  color: var(--color-title-dim);
}
/* floating things: the theme's hard offset shadow */
.pop {
  position: absolute;
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  background: var(--color-bg);
  border: 1px solid var(--edge-k);
  box-shadow:
    var(--raise),
    3px 3px 0 var(--edge-k);
  font: var(--type-data, 400 13px/18px var(--font-body));
}
.pop .lbl {
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.offer {
  right: 16px;
  bottom: 16px;
  max-width: 340px;
  padding-right: 40px;
}
.offer .t {
  font-weight: 600;
  color: var(--color-text);
}
.x {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 24px;
  padding: 0;
  justify-content: center;
}
.call {
  left: 16px;
  bottom: 16px;
  width: 260px;
}
.call .tr {
  grid-template-columns: minmax(0, 1fr) auto;
}
.next {
  display: grid;
  grid-template-columns: auto auto auto;
  justify-content: start;
  gap: 4px;
  font: 600 11px/16px var(--font-mono);
}
.next b {
  padding: 0 4px;
  background: var(--color-term);
  color: var(--color-term-text);
}
.next span {
  grid-column: 1 / -1;
  font: 400 13px/18px var(--font-body);
  color: var(--color-text);
  text-decoration: underline;
}
.ta,
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: pre;
  opacity: 0;
  resize: none;
}
/* every object as a button, in the order they stand */
.keys {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.keys .btn {
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.keys i {
  font-style: normal;
  color: var(--color-text-muted);
}
.keys img {
  width: 16px;
  height: 16px;
}
@media (max-width: 720px) {
  .stage {
    aspect-ratio: 3 / 4;
  }
  .keys {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .keys .btn {
    width: 100%;
    height: 44px;
    justify-content: center;
  }
  .call,
  .offer {
    left: 10px;
    right: 10px;
    bottom: 10px;
    width: auto;
    max-width: none;
  }
}
</style>
