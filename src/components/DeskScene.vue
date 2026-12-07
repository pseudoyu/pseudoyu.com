<script setup lang="ts">
import type { Desk, DeskId, Reading } from '~/three/desk'
import { lowPower, watchBattery } from '~/logics/battery'
import { dialled } from '~/logics/bookcode'
import { found } from '~/logics/finds'
import { later } from '~/logics/later'
import { machineRecords, recordNo, reducedMotion, ringing, toCrt, useDaily } from '~/logics/machine'
import { useNow } from '~/logics/now'
import { clock, crossing, LOOKS, nextTurn, replay, sky, skyHeld, skyMode, stepAt } from '~/logics/sky'
import { ringMuted, ringTone, sfx } from '~/logics/sound'
import { deskMode } from '~/three/desk/quality'
import photos from '../../photos/data'

// what lies over the picture once the desk runs: its chunk is fetched with the scene's
const overlay = () => import('./DeskOverlay.vue')
const DeskOverlay = defineAsyncComponent(overlay)
// the window bar's strip of the day's sun: out of the first script, its place held by a box its size (.bar-strip)
const SkyStrip = later(() => import('./SkyStrip.vue'), { box: 'bar-strip', when: 'now' })

// The home's desk in three.js, over the DOM objects it grows out of: the slot (the DOM band) is what stays without
// WebGL, on Save-Data, on a weak device. Where the desk will run, index.html marks the page `desk3d` before the first
// paint: the band is laid out at once with a still of the desk in it, and the DOM objects never show. Once the page
// has its first picture the scene loads in its own chunk and fades in over the still. Every object also has a real
// button below, and one more for the terminal, which is the CRT in the hero above.
const router = useRouter()
const records = machineRecords(router.getRoutes())
const posts = records.filter(r => r.type.split('+').includes('blog'))
const daily = useDaily()

const root = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const mode = ref<'live' | 'still' | 'none' | ''>('')
const live = ref(false)
const gone = ref(false)
let desk: Desk | null = null
let scene: typeof import('~/three/desk') | null = null
let reduce = false
// 0 by day, 1 at night: the film's warm leak is the sun's, and goes with it
const night = ref(0)

// ---- what the marks say, and where they are ----
const ITEMS: Record<DeskId, { label: string, icon: string, say: string }> = {
  lamp: { label: 'Lamp', icon: 'desk-lamp', say: 'FLIP THE SWITCH' },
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
  mini: { label: 'Assets', icon: 'user-desktop', say: 'ALL ASSETS IDLE' },
}
// the buttons: the things as they stand on the wide desk, left to right, the same numbers on every screen; then the
// terminal, which is not on the desk
const keys = [
  'lamp',
  'phone',
  'tapes',
  'plan',
  'mini',
  'printer',
  'prints',
  'terminal',
] as const
function toTerminal() {
  const crt = document.querySelector<HTMLElement>('.hero .crt')
  crt?.scrollIntoView({
    behavior: reduce ? 'auto' : 'smooth',
    block: 'center',
  })
  crt?.querySelector('input')?.focus({ preventScroll: true })
}
// how to start it, said once under the desk: R where there is a keyboard, the phone where there is a finger
const coarse = ref(false)
const labels = reactive<Record<string, string>>({})
const mk = ref<{ id: string, x: number, y: number, w: number, h: number } | null>(null)
// the lamp, on its own switch (the desk tells which way it is): its button says so, and its line which way a press goes
const lampOn = ref<boolean | null>(null)
function onLamp(on: boolean) {
  lampOn.value = on
  labels.lamp = on
    ? 'LAMP ON · FLIP IT OFF'
    : 'LAMP OFF · FLIP IT ON'
}
// a finger taps: the room hint says so until the plan names a room of its own
const mkLabel = computed(() => mk.value
  ? labels[mk.value.id] || ITEMS[mk.value.id as DeskId].say.replace('CLICK', coarse.value ? 'TAP' : 'CLICK')
  : '')
// the line stays one line inside the picture: from the box's left where there is room, else ending at its right
const mkLine = computed((): Record<string, string> => {
  const m = mk.value
  const w = canvas.value?.clientWidth ?? 0
  if (!m || !w)
    return {}
  return w - m.x >= 200
    ? { left: `${Math.max(-5, 4 - m.x)}px`, maxWidth: `${Math.min(320, w - Math.max(m.x, 4) - 4)}px` }
    : { left: 'auto', right: '-5px', maxWidth: `${Math.min(320, m.x + m.w - 4)}px` }
})

// ---- the mini's lights: one for each agent running, counts and kinds only. Each breathes here, over the picture, so
// the desk draws nothing for it; a count that changes draws one picture ----
const { now } = useNow(root)
const agents = computed(() => now.value?.agents ?? null)
const glows = shallowRef<{ x: number, y: number, r: number }[]>([])
watch(() => agents.value?.n, () => desk?.draw())

// ---- the window bar: the sky the desk is under, the next turn of it, and the dial's strip to move it ----
const PHASE = computed(() => sky.value.phase.toUpperCase())
const turn = computed(() => {
  const n = nextTurn(sky.value.at)
  return !n
    ? ''
    : n.min < 60
      ? `${n.kind} IN ${n.min} MIN`
      : `${n.kind} AT ${n.at}`
})

// ---- the intercept a hand just fed out of the printer, readable in the page by the printer for a while: the slip's
// own type is too small to read on the picture. Beside it where there is room, else above or below it ----
const fed = shallowRef<{ head: string, text: string, to: string } | null>(null)
const fedAt = shallowRef<Record<string, string>>({})
let fedTimer: ReturnType<typeof setTimeout> | undefined
function onFed(row: { head: string, text: string, to: string }) {
  const b = desk?.boxOf('printer')
  const w = canvas.value?.clientWidth ?? 0
  const h = canvas.value?.clientHeight ?? 0
  if (!b || !w)
    return
  const W = Math.min(260, w - 20)
  fedAt.value = b.x - W - 12 >= 10
    ? { left: `${b.x - W - 12}px`, top: `${Math.max(10, b.y)}px`, width: `${W}px` }
    : {
        left: `${Math.min(Math.max(10, b.x + b.w / 2 - W / 2), w - W - 10)}px`,
        width: `${W}px`,
        ...(b.y + b.h / 2 > h / 2
          ? { bottom: `${h - b.y + 10}px` }
          : { top: `${b.y + b.h + 10}px` }),
      }
  fed.value = row
  clearTimeout(fedTimer)
  fedTimer = setTimeout(unfeed, 9000)
}
// it goes when the hand does something else: Esc, a press outside it, another thing aimed or opened. Focus that was in
// it goes back to the printer's button
function unfeed() {
  if (!fed.value)
    return
  const back = !!root.value?.querySelector('.pop.fed')?.contains(document.activeElement)
  fed.value = null
  clearTimeout(fedTimer)
  if (back)
    root.value?.querySelector<HTMLElement>('.keys [data-id="printer"]')?.focus({ preventScroll: true })
}
// where the printer and the mini stand in the picture, for the day's backup the one prints and the release the other
// acknowledges (DeskOverlay); again when the picture resizes, a frame later, once the desk has laid itself out for
// the new size (its own observer runs after this one)
type Box = { x: number, y: number, w: number, h: number } | null
const boxes = shallowRef<{ printer: Box, mini: Box }>({ printer: null, mini: null })
function measure() {
  boxes.value = live.value && desk
    ? { printer: desk.boxOf('printer') ?? null, mini: desk.boxOf('mini') ?? null }
    : { printer: null, mini: null }
}
useResizeObserver(canvas, () => requestAnimationFrame(measure))
watch(live, measure)

// a press lands before the desk acts (on the release), so a press on the printer shuts this one and feeds the next
useEventListener('pointerdown', (e) => {
  if (fed.value && !(e.target as Element | null)?.closest?.('.pop.fed'))
    unfeed()
}, { capture: true })

// ---- line 4, lifted ----
const phoneUp = ref(false)
// picked up while it rang: the overlay reads the book code
const answered = ref(false)
// the desk's phone rings out loud once it has taken over from the DOM one (PhoneBooth rings until then)
let hush: (() => void) | undefined
watch(() => live.value && ringing.value && !phoneUp.value, (r) => {
  hush?.()
  hush = r
    ? ringTone()
    : undefined
})
onUnmounted(() => hush?.())

// every key under and over the desk clicks down and up; the things on it make their own sounds (objects.ts)
function keyDown(e: PointerEvent) {
  if (e.button === 0 && (e.target as Element).closest('button'))
    sfx('key')
}
function keyUp(e: PointerEvent) {
  if ((e.target as Element).closest('button'))
    sfx('keyUp')
}

// ---- what a thing opened, to be read at full size: a print held up, the slip, a tape. Esc, a click outside or the
// close button shut it; focus goes back where it was, or to the thing's button. The scrim shuts on a press, not a
// click: a finger's click comes after the window is up, and lands on it ----
const reading = shallowRef<Reading | null>(null)
const OPENER = { print: 'prints', slip: 'printer', tape: 'tapes' } as const
let opener: HTMLElement | null = null
function read(r: Reading) {
  const a = document.activeElement
  // the next print in the pile opens over the last: it keeps the last one's opener
  if (!reading.value) {
    opener = a instanceof HTMLElement && a !== document.body
      ? a
      : null
  }
  reading.value = r
  nextTick(() => root.value?.querySelector<HTMLElement>('.reading .wx')?.focus({ preventScroll: true }))
}
function shut() {
  const r = reading.value
  if (!r)
    return
  const inside = !document.activeElement || document.activeElement === document.body || !!root.value?.querySelector('.reading')?.contains(document.activeElement)
  reading.value = null
  desk?.shut()
  // a click outside that landed on something focusable keeps it
  if (inside)
    (opener ?? root.value?.querySelector<HTMLElement>(`.keys [data-id="${OPENER[r.kind]}"]`))?.focus({ preventScroll: true })
}

// ---- the rewind ----
const rew = ref(0)
const hour = ref('')
const offer = ref<{ no: string, title: string, path: string } | { none: true } | null>(null)
// the intercept goes when another thing on the desk is aimed or opened
watch([
  () => mk.value?.id,
  phoneUp,
  reading,
  offer,
], ([id, up, r, o], [, wasUp, wasR, wasO]) => {
  if ((id && id !== 'printer') || (up && !wasUp) || (r && !wasR) || (o && !wasO))
    unfeed()
})
let peak = 0
let offerTimer: ReturnType<typeof setTimeout> | undefined
const readList = useLocalStorage<string[]>('machine.read', [])
const openedList = useLocalStorage<string[]>('machine.opened', [])
function release() {
  desk?.hold(false)
  if (peak > 0.5) {
    const r = scene?.offerOf(readList.value, openedList.value, records)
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
const inView = ref(false)
function onKey(e: KeyboardEvent) {
  const t = e.target as Element | null
  if (e.key === 'Escape' && e.type === 'keydown' && reading.value) {
    e.preventDefault()
    return shut()
  }
  if (e.key === 'Escape' && e.type === 'keydown' && fed.value)
    return unfeed()
  // a print held up: the arrows go through the pile
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.type === 'keydown' && reading.value?.kind === 'print') {
    e.preventDefault()
    return desk?.turn(e.key === 'ArrowRight'
      ? 1
      : -1)
  }
  if (e.key !== 'r' && e.key !== 'R')
    return
  if (e.metaKey || e.ctrlKey || e.altKey || t?.closest?.('input, textarea, select, [contenteditable]'))
    return
  if (e.type === 'keydown' && !e.repeat && inView.value && desk)
    desk.hold(true)
  else if (e.type === 'keyup')
    release()
}

let seen: IntersectionObserver | undefined
// no desk after all: the DOM objects come back
function plain() {
  document.documentElement.classList.remove('desk3d')
}

async function start() {
  const nav = navigator as Navigator & { deviceMemory?: number, connection?: { saveData?: boolean } }
  // the battery's first reading, where there is one, but the desk doesn't wait long for it
  await Promise.race([
    watchBattery(),
    new Promise(r => setTimeout(r, 300)),
  ])
  const env = {
    width: innerWidth,
    height: innerHeight,
    coarse: matchMedia('(pointer: coarse)').matches,
    cores: nav.hardwareConcurrency,
    memory: nav.deviceMemory,
    webgl: 'WebGL2RenderingContext' in window,
    saveData: !!nav.connection?.saveData,
    reduced: reduce,
    lowPower: lowPower.value,
  }
  mode.value = deskMode(env)
  if (mode.value === 'none')
    return plain()
  await nextTick()
  await document.fonts?.ready
  overlay()
  scene = await import('~/three/desk')
  if (!canvas.value)
    return
  try {
    desk = scene.createDesk(canvas.value, {
      tier: scene.pickTier(env),
      still: mode.value === 'still',
      things: {
        posts,
        daily,
        photos,
        ringing,
        go: p => router.push(p),
        dial(d) {
          const r = dialled(records, d)
          if (r)
            found('phone-record')
          return r
        },
        phone(up, ans) {
          phoneUp.value = up
          answered.value = ans
        },
        label(id, t) {
          labels[id] = t
        },
        hold: on => (on
          ? desk?.hold(true)
          : release()),
        read,
        agents,
        assets: () => toCrt('ch 4'),
        tap: coarse.value,
        fed: onFed,
        sound: sfx,
      },
      onMark(m) {
        mk.value = m
      },
      onLamp,
      onGlow(g) {
        glows.value = g
      },
      onReady() {
        live.value = true
        setTimeout(() => (gone.value = true), reduce ? 0 : 200)
      },
      sky: sky.value,
      onRewind(k, jst, dark) {
        rew.value = k
        if (k > 0)
          found('rewind')
        peak = Math.max(peak, k)
        hour.value = jst
        night.value = dark
      },
    })
  }
  catch (e) {
    if (import.meta.env.DEV) {
      console.error(e);
      (window as any).__deskErr = String((e as Error).stack)
    }
    mode.value = 'none'
    return plain()
  }
  if (import.meta.env.DEV)
    (window as any).__desk = desk
}

// the light follows the sky over Asakusa: the dial, the minute, the pinned looks; closely while the dial's sun is held
watch([sky, skyHeld], ([s, held]) => desk?.setSky(s, held))
// the live sky turned dark or light with the page open: the desk crossfades into its other optics, the lamp on or off
watch(crossing, c => c && desk?.fade(2000))

onMounted(() => {
  reduce = reducedMotion()
  coarse.value = matchMedia('(pointer: coarse)').matches
  seen = new IntersectionObserver((es) => {
    inView.value = es[es.length - 1].isIntersecting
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
  clearTimeout(offerTimer)
  clearTimeout(fedTimer)
  desk?.dispose()
  desk = null
})
</script>

<template>
  <div ref="root" class="desk" :class="{ live, still: mode === 'still', away: !inView }" @pointerdown="keyDown" @pointerup="keyUp">
    <div v-if="!gone" class="dom" :aria-hidden="live || undefined">
      <slot />
    </div>
    <div class="skybar" role="group" aria-label="The sky over the desk">
      <span class="sky-now"><b>Sky over Asakusa</b><span class="sky-sep"> · </span>{{ clock }}<span :class="{ 'sky-jst': replay }"> JST</span> · <span v-if="replay" class="sky-rp">{{ replay }}<span class="sky-jst"> · </span></span><span class="sky-ph" :class="{ 'sky-jst': replay }">{{ PHASE }}</span><i>{{ turn }}</i></span>
      <span class="steps">
        <button class="btn" aria-label="15 minutes earlier" @click="stepAt(-1)">◀</button>
        <button class="btn" aria-label="15 minutes later" @click="stepAt(1)">▶</button>
      </span>
      <SkyStrip compact class="bar-strip" />
      <span class="seg looks" role="group" aria-label="Look">
        <button v-for="[m, l] in LOOKS" :key="m" :class="{ on: skyMode === m }" :aria-pressed="skyMode === m" @click="skyMode = m">{{ l }}</button>
      </span>
    </div>
    <div class="stage" :style="{ '--night': night.toFixed(2) }">
      <i v-if="!gone" class="poster" aria-hidden="true" />
      <canvas v-if="mode && mode !== 'none'" ref="canvas" aria-hidden="true" />
      <div class="film" aria-hidden="true">
        <i class="grain" /><i class="leak" />
      </div>
      <DeskOverlay
        v-if="live"
        :mk="mk" :label="mkLabel" :line="mkLine" :glows="glows" :rew="rew" :hour="hour" :offer="offer"
        :phone-up="phoneUp" :answered="answered" :reading="reading" :fed="fed" :fed-at="fedAt"
        :boxes="boxes" :records="records" :in-view="inView"
        @shut="shut" @dismiss="offer = null" @unfeed="unfeed"
      />
    </div>
    <ol class="keys" aria-label="On the desk">
      <template v-for="(id, i) in keys" :key="id">
        <li>
          <button v-if="id === 'terminal'" class="btn sm" @click="toTerminal">
            <img src="/icons/machine/com.mitchellh.ghostty.svg" alt="" width="16" height="16">
            <i>{{ String(i + 1).padStart(2, '0') }}</i>Terminal
          </button>
          <button
            v-else class="btn sm" :data-id="id" :aria-pressed="id === 'lamp' && lampOn !== null ? lampOn : undefined"
            @focus="desk?.focus(id)" @blur="desk?.focus(null)" @click="desk?.activate(id)"
          >
            <img :src="`/icons/machine/${ITEMS[id].icon}.svg`" alt="" width="16" height="16">
            <i>{{ String(i + 1).padStart(2, '0') }}</i>{{ ITEMS[id].label }}<b v-if="id === 'lamp' && lampOn !== null" class="lamp-st">{{ lampOn ? 'ON' : 'OFF' }}</b>
          </button>
        </li>
        <!-- beside the phone, unnumbered: line 4's ring muted (it rings unless pressed) -->
        <li v-if="id === 'phone'">
          <button class="btn sm" :aria-pressed="ringMuted" title="Mute line 4's ring" @click="ringMuted = !ringMuted">
            <img src="/icons/machine/audio-volume-high.svg" alt="" width="16" height="16">Mute<b class="lamp-st">{{ ringMuted ? 'ON' : 'OFF' }}</b>
          </button>
        </li>
      </template>
      <li class="hint">
        {{ coarse ? 'Hold the phone' : 'Hold R' }} · back to this morning
      </li>
    </ol>
  </div>
</template>

<style scoped>
.desk {
  position: relative;
}
/* scrolled off, the mini's lights hold their breath, and the fireworks theirs */
.desk.away :deep(.glows i),
.desk.away :deep(.fw i) {
  animation-play-state: paused;
}
/* until the scene is ready it waits, unseen, over the DOM band; then the band fades out under it. Where index.html has
   marked the page desk3d the band is never shown: the stage holds the place from the first paint, with a still of the
   desk (one per light and framing) that the first frame fades in over */
.stage {
  position: absolute;
  inset: 0 0 auto;
  aspect-ratio: 2.2 / 1;
  max-height: 560px;
  visibility: hidden;
  pointer-events: none;
  overflow: hidden;
  border: 1px solid;
  border-color: var(--well-edge);
  background: var(--desk);
}
html.desk3d .stage,
.live .stage {
  position: relative;
  visibility: visible;
  pointer-events: auto;
}
html.desk3d .dom {
  display: none;
}
.live .dom {
  position: absolute;
  inset: 0 0 auto;
  opacity: 0;
  pointer-events: none;
  transition: opacity 400ms;
}
.poster {
  position: absolute;
  inset: 0;
  background: #14110e url('/desk/day-wide.webp') center / cover no-repeat;
}
html.dark .poster {
  background-color: #0a0f1c;
  background-image: url('/desk/night-wide.webp');
}
canvas {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: pan-y;
  opacity: 0;
  transition: opacity 150ms;
}
.live canvas {
  opacity: 1;
}
.still canvas,
.still .dom {
  transition: none;
}
/* the film: over the picture only, never the page; static, so a still desk draws nothing more. Its leak is the sun's,
   warm, and gone at night */
.film,
.film i {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.film {
  box-shadow:
    inset 0 0 0 1px var(--edge-k),
    inset 0 0 90px rgba(8, 18, 40, 0.22);
}
.grain {
  opacity: 0.035;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.6 -.3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
}
.leak {
  background: radial-gradient(40% 55% at 100% 0%, rgba(255, 170, 90, 0.16), transparent 70%);
  mix-blend-mode: screen;
  opacity: calc(1 - var(--night, 0));
}
/* the window bar over the desk: what sky it is under and the strip to move it; with the desk, from the first paint */
.skybar {
  display: none;
  align-items: center;
  gap: 8px;
  padding: 5px 6px 5px 10px;
  border: 1px solid;
  border-color: var(--well-edge);
  border-bottom: 0;
  background: var(--color-bg);
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
html.desk3d .skybar,
.live .skybar {
  display: flex;
}
.sky-now {
  flex: none;
  white-space: nowrap;
}
.sky-now b {
  font-weight: 600;
  color: var(--color-text);
}
.sky-now i {
  margin-left: 10px;
  font-style: normal;
  color: var(--color-text-muted);
}
/* the phase and the next turn hold the width of their longest, so the strip beside them never moves under a drag */
.sky-ph,
.sky-now i {
  display: inline-block;
}
.sky-ph {
  width: calc(6 * (1ch + 0.06em));
}
.sky-now i {
  width: calc(17 * (1ch + 0.06em));
}
.bar-strip {
  flex: 1;
  min-width: 0;
  height: 32px;
}
.steps {
  display: flex;
  gap: 4px;
  flex: none;
}
.steps .btn {
  width: 28px;
  height: 26px;
  padding: 0;
  justify-content: center;
  font-size: 10px;
}
.looks {
  flex: none;
}
.looks > * {
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* every object as a button, in the order they stand; with the desk, from the first paint, so nothing below moves */
.keys {
  display: none;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  flex-wrap: wrap;
  gap: 6px;
}
html.desk3d .keys,
.live .keys {
  display: flex;
}
.hint {
  align-self: center;
  margin-left: auto;
  font: 500 10px/16px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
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
/* the lamp's state beside its name, as wide for OFF as for ON, so the buttons after it stay put */
.lamp-st {
  display: inline-block;
  min-width: calc(3 * (1ch + 0.06em));
  margin-left: 6px;
  font-weight: 600;
  text-align: left;
}
/* too narrow for one line: what sky and the steps, then the strip and the looks */
@media (max-width: 1000px) {
  html.desk3d .skybar,
  .live .skybar {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px;
    padding: 6px;
  }
  .sky-now {
    white-space: normal;
    align-self: center;
  }
  .sky-now i {
    display: block;
    margin: 0;
  }
  .looks {
    display: flex;
  }
}
/* a phone: two lines beside the steps, whatever the look: what sky, then the time in Tokyo and its phase, or the
   replay it shows ('12:01 · REPLAY 15:30'); the strip below draws the day's sun, so the countdown to its turn is left off */
@media (max-width: 600px) {
  .sky-now b {
    display: block;
  }
  .sky-sep,
  .sky-jst,
  .sky-now i {
    display: none;
  }
}
/* a finger at any width: the strip a thumb tall (the steps and the looks are .btn and .seg, 44 by the site's rule) */
@media (pointer: coarse) {
  .bar-strip {
    height: 44px;
  }
}
@media (max-width: 720px) {
  .stage {
    aspect-ratio: 3 / 4;
  }
  .poster {
    background-image: url('/desk/day-tall.webp');
  }
  html.dark .poster {
    background-image: url('/desk/night-tall.webp');
  }
  /* every target in the bar a thumb's */
  .steps .btn {
    width: 44px;
    height: 44px;
    font-size: 11px;
  }
  .bar-strip {
    height: 44px;
  }
  .looks > * {
    height: 44px;
    flex: none;
    padding: 0 10px;
  }
  html.desk3d .keys,
  .live .keys {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .keys .btn {
    width: 100%;
    height: 44px;
    justify-content: center;
  }
  .hint {
    grid-column: 1 / -1;
    margin: 0;
  }
}
</style>
