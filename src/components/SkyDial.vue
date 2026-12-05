<script setup lang="ts">
import type { SkyMode } from '~/logics/sky'
import { say } from '~/logics/machine'
import { crossing, sky, skyAt, skyMode, sunAt } from '~/logics/sky'

// The one control for the look: every choice is a time in Tokyo, the look is the sun over Asakusa then. The cell
// shows that time and the phase; it opens the dial: Live, Paper, Screen, and a 24h strip of today's sun to drag
const open = ref(false)
const cell = ref<HTMLButtonElement>()
const pop = ref<HTMLElement>()
const strip = ref<HTMLElement>()

const up = computed(() => sky.value.elevation > 0)
const PHASE = computed(() => sky.value.phase.toUpperCase())

// ---- the strip: 24h across 288 units (5 min each), elevation up and down from the horizon ----
const W = 288
const H = 92
const MID = 46
const K = 0.52
const yOf = (e: number) => MID - e * K
function xOf(hm: string) {
  const [h, m] = hm.split(':').map(Number)
  return (h * 60 + m) / 5
}
const day = computed(() => Math.floor((+sky.value.at + 324e5) / 864e5) * 864e5 - 324e5)
const curve = computed(() => {
  const pts: string[] = []
  for (let i = 0; i <= 96; i++)
    pts.push(`${(i * 3).toFixed(1)},${yOf(sunAt(new Date(day.value + i * 15 * 6e4)).elevation).toFixed(1)}`)
  return pts.join(' ')
})
const mx = computed(() => xOf(sky.value.jst))
const my = computed(() => yOf(sky.value.elevation))

function set(m: SkyMode) {
  skyMode.value = m
}
function pickAt(minutes: number) {
  const v = Math.max(0, Math.min(1439, Math.round(minutes)))
  skyAt.value = `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
  skyMode.value = 'at'
}
function fromPointer(e: PointerEvent) {
  const r = strip.value!.getBoundingClientRect()
  // five-minute detents
  pickAt(Math.round((e.clientX - r.left) / r.width * 1440 / 5) * 5)
}
function down(e: PointerEvent) {
  strip.value!.setPointerCapture(e.pointerId)
  fromPointer(e)
}
function move(e: PointerEvent) {
  if (strip.value!.hasPointerCapture(e.pointerId))
    fromPointer(e)
}
function key(e: KeyboardEvent) {
  const cur = xOf(sky.value.jst) * 5
  const step = {
    ArrowRight: 15,
    ArrowUp: 15,
    ArrowLeft: -15,
    ArrowDown: -15,
    PageUp: 60,
    PageDown: -60,
  }[e.key]
  if (step) {
    e.preventDefault()
    // whole quarters from wherever the marker is
    pickAt(step > 0
      ? Math.floor(cur / 15) * 15 + step
      : Math.ceil(cur / 15) * 15 + step)
  }
  else if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    pickAt(e.key === 'Home'
      ? 0
      : 1439)
  }
}

// ---- open and close: Esc, a click elsewhere, focus leaving; focus goes in, and back to the cell ----
function toggle() {
  open.value = !open.value
  if (open.value)
    nextTick(() => pop.value?.querySelector<HTMLElement>('.seg .on, .strip')?.focus())
}
function close(back = true) {
  if (!open.value)
    return
  open.value = false
  if (back)
    cell.value?.focus()
}
onClickOutside(pop, () => close(false), {
  ignore: [cell],
})
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close()
  }
}
function onFocusOut(e: FocusEvent) {
  const to = e.relatedTarget as Node | null
  if (to && !pop.value?.contains(to) && to !== cell.value)
    close(false)
}

// ---- the moments: each once a visit, none of them contact ----
onMounted(() => {
  // a visitor whose clock is not Tokyo's, whose day is Asakusa's night or the other way round: why the site looks so
  const h = new Date().getHours()
  if (skyMode.value === 'live' && new Date().getTimezoneOffset() !== -540
    && sky.value.dark === (h >= 7 && h < 19) && !sessionStorage.getItem('poi-sky-told')) {
    sessionStorage.setItem('poi-sky-told', '1')
    say(`ASAKUSA TIME · ${sky.value.jst} JST · ${PHASE.value}`, 10000)
  }
})
const told = new Set<string>()
watch(crossing, (c) => {
  if (c && !told.has(c.kind)) {
    told.add(c.kind)
    say(`${c.kind} · ASAKUSA · ${c.at}`, 12000)
  }
})
</script>

<template>
  <span class="sky">
    <button
      ref="cell" class="cell sky-cell" :aria-expanded="open" aria-haspopup="dialog"
      :aria-label="`Asakusa time ${sky.jst}, ${sky.phase}: choose the look`" @click="toggle"
    >
      <svg class="glyph" viewBox="0 0 12 12" aria-hidden="true">
        <template v-if="up">
          <circle cx="6" cy="6" r="2.5" />
          <path d="M6 0.5V2M6 10V11.5M0.5 6H2M10 6H11.5M2.1 2.1L3.2 3.2M8.8 8.8L9.9 9.9M2.1 9.9L3.2 8.8M8.8 3.2L9.9 2.1" />
        </template>
        <path v-else d="M8.6 9.2A4.5 4.5 0 0 1 4.4 1.6A4.5 4.5 0 1 0 10.6 7.6A4.5 4.5 0 0 1 8.6 9.2Z" />
      </svg>
      <span class="t"><b>{{ sky.jst }}</b> JST · {{ PHASE }}</span>
    </button>
    <div v-if="open" ref="pop" class="win sky-pop" role="dialog" aria-label="The look: Asakusa's sky" @keydown="onKey" @focusout="onFocusOut">
      <div class="wbar">
        <span>Sky</span><span class="meta">Asakusa · 35.71N 139.80E</span>
      </div>
      <div class="body">
        <div class="seg" role="group" aria-label="Look">
          <button :class="{ on: skyMode === 'live' }" :aria-pressed="skyMode === 'live'" @click="set('live')">
            Live
          </button>
          <button :class="{ on: skyMode === 'paper' }" :aria-pressed="skyMode === 'paper'" @click="set('paper')">
            Paper
          </button>
          <button :class="{ on: skyMode === 'screen' }" :aria-pressed="skyMode === 'screen'" @click="set('screen')">
            Screen
          </button>
        </div>
        <div
          ref="strip" class="strip" tabindex="0" role="slider" aria-label="Time in Tokyo"
          aria-valuemin="0" aria-valuemax="1439" :aria-valuenow="mx * 5" :aria-valuetext="`${sky.jst} JST, ${sky.phase}`"
          @pointerdown="down" @pointermove="move" @keydown="key"
        >
          <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" aria-hidden="true">
            <path class="hr" :d="[0, 6, 12, 18, 24].map(h => `M${h * 12} ${H - 4}V${H}`).join('')" />
            <line class="hz" x1="0" :x2="W" :y1="MID" :y2="MID" />
            <line class="tw" x1="0" :x2="W" :y1="yOf(-6)" :y2="yOf(-6)" />
            <polyline class="sun" :points="curve" />
            <g v-for="[k, t] in [['rise', sky.sunrise], ['set', sky.sunset]]" :key="k" class="tick">
              <path :d="`M${xOf(t)} ${MID - 4}V${MID + 4}`" />
              <!-- out of the marker's way -->
              <text v-if="Math.abs(mx - xOf(t)) > 16" :x="xOf(t)" :y="MID + 15" text-anchor="middle">{{ t }}</text>
            </g>
            <g class="mk">
              <path class="o" :d="`M${mx} 0V${H}`" />
              <path :d="`M${mx} 0V${H}`" />
              <rect class="o" :x="mx - 3" :y="my - 3" width="6" height="6" />
              <rect :x="mx - 3" :y="my - 3" width="6" height="6" />
            </g>
          </svg>
          <span class="ax"><i>00</i><i>06</i><i>12</i><i>18</i><i>24</i></span>
        </div>
        <div class="ft">
          <span>{{ sky.jst }} JST · {{ PHASE }} · {{ sky.elevation.toFixed(1) }}°</span>
          <button v-if="skyMode !== 'live'" class="btn sm" @click="set('live')">
            Back to live
          </button>
          <span v-else class="live">LIVE</span>
        </div>
      </div>
    </div>
  </span>
</template>

<style scoped>
.sky {
  position: relative;
  display: inline-flex;
  margin: 0 6px;
}
.glyph {
  width: 12px;
  height: 12px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
  stroke-linecap: square;
}
.sky-cell[aria-expanded='true'] {
  color: var(--bar-text);
  border-color: var(--bar-text);
}
.sky-pop {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  z-index: 60;
  width: 320px;
  margin: 0;
  color: var(--color-text);
  text-transform: none;
  letter-spacing: normal;
  box-shadow:
    var(--raise),
    3px 3px 0 var(--edge-k);
}
.body {
  padding: 12px 15px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.strip {
  position: relative;
  width: 290px;
  padding-bottom: 14px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  cursor: ew-resize;
  touch-action: none;
  outline: none;
}
.strip:focus-visible {
  box-shadow:
    0 0 0 2px var(--color-sel),
    0 0 0 3px var(--mark-key);
}
.strip svg {
  display: block;
  overflow: visible;
  fill: none;
  stroke: currentColor;
}
.strip svg * {
  vector-effect: non-scaling-stroke;
}
.hz {
  stroke: var(--color-text-secondary);
}
.tw {
  stroke: var(--color-text-muted);
  stroke-dasharray: 2 3;
}
.hr,
.tick path {
  stroke: var(--color-text-muted);
}
.sun {
  stroke: var(--color-text);
}
.tick text {
  font: 500 9px/1 var(--font-mono);
  letter-spacing: 0.04em;
  fill: var(--color-text-secondary);
  stroke: none;
}
/* the chosen time: the theme's yellow, keyed dark so it holds on the pale well */
.mk path,
.mk rect {
  stroke: var(--mark);
  stroke-width: 1.5;
}
.mk rect {
  fill: var(--mark);
}
.mk .o {
  stroke: var(--mark-key);
  stroke-width: 3.5;
}
.ax {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 1px;
  display: flex;
  justify-content: space-between;
  padding: 0 1px;
  font: 500 9px/12px var(--font-mono);
  color: var(--color-text-muted);
  pointer-events: none;
}
.ax i {
  font-style: normal;
}
.ft {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 24px;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
}
.ft .live {
  color: var(--color-text-muted);
}
@media (max-width: 720px) {
  .sky {
    margin: 0;
  }
  .sky-cell .t {
    display: none;
  }
  .sky-cell {
    width: 44px;
    justify-content: center;
  }
  .glyph {
    width: 14px;
    height: 14px;
  }
  .sky-pop {
    position: fixed;
    top: 50px;
    left: 50%;
    right: auto;
    transform: translateX(-50%);
  }
  .seg > * {
    height: 44px;
  }
  .ft .btn {
    height: 44px;
  }
}
</style>

<style>
/* the live crossing: one 800ms crossfade of the whole page (sky.ts adds html.sky-x around the switch) */
html.sky-x::view-transition-old(root) {
  z-index: 9999;
  animation: sky-out 800ms ease both;
}
html.sky-x::view-transition-new(root) {
  z-index: 1;
  animation: none;
}
@keyframes sky-out {
  to {
    opacity: 0;
  }
}
</style>
