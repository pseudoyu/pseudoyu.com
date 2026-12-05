<script setup lang="ts">
import { pickAt, sky, skyHeld, stepAt, sunAt } from '~/logics/sky'

// Today's sun over Asakusa across 24 hours, with the time shown on it: drag the sun (or press anywhere on the strip)
// to pick a time, arrows for quarters of an hour. The top line's dial holds one, the desk's window bar a wide, low one
const props = defineProps<{ compact?: boolean }>()

// 24h across 288 units (5 min each), elevation up and down from the horizon; the drawing stretches to the strip, so
// what must keep its shape (the sun, the labels) is laid over it in the page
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
// the low strip shows the band that matters, the day above the horizon and dusk below it, not the deep night
const Y0 = props.compact ? 14 : 0
const VH = props.compact ? 52 : H
const mx = computed(() => xOf(sky.value.jst))
const my = computed(() => yOf(sky.value.elevation))
const pct = (v: number, of: number) => `${(v / of * 100).toFixed(2)}%`
const top = (y: number) => `${Math.max(0, Math.min(100, (y - Y0) / VH * 100)).toFixed(2)}%`

const strip = ref<HTMLElement>()
// held: pressed or dragged, the sun takes the yellow until it is let go
const held = ref(false)
function fromPointer(e: PointerEvent) {
  const r = strip.value!.getBoundingClientRect()
  // five-minute detents
  pickAt(Math.round((e.clientX - r.left) / r.width * 1440 / 5) * 5)
}
// a press eases the light to where it lands; once it drags, the light follows the sun closely until it is let go
function down(e: PointerEvent) {
  strip.value!.setPointerCapture(e.pointerId)
  held.value = true
  fromPointer(e)
}
function move(e: PointerEvent) {
  if (strip.value!.hasPointerCapture(e.pointerId)) {
    skyHeld.value = true
    fromPointer(e)
  }
}
function up() {
  held.value = false
  skyHeld.value = false
}
function key(e: KeyboardEvent) {
  const cur = mx.value * 5
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    stepAt(e.key === 'ArrowRight' || e.key === 'ArrowUp'
      ? 1
      : -1)
  }
  else if (e.key === 'PageUp' || e.key === 'PageDown') {
    e.preventDefault()
    pickAt(cur + (e.key === 'PageUp'
      ? 60
      : -60))
  }
  else if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    pickAt(e.key === 'Home'
      ? 0
      : 1439)
  }
}
</script>

<template>
  <div
    ref="strip" class="strip" :class="{ compact: props.compact, held }" tabindex="0" role="slider" aria-label="Time in Tokyo"
    aria-valuemin="0" aria-valuemax="1439" :aria-valuenow="mx * 5" :aria-valuetext="`${sky.jst} JST, ${sky.phase}`"
    @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @lostpointercapture="up" @keydown="key"
  >
    <div class="plot">
      <svg :viewBox="`0 ${Y0} ${W} ${VH}`" preserveAspectRatio="none" aria-hidden="true">
        <path class="hr" :d="[0, 6, 12, 18, 24].map(h => `M${h * 12} ${H - 4}V${H}`).join('')" />
        <line class="hz" x1="0" :x2="W" :y1="MID" :y2="MID" />
        <line class="tw" x1="0" :x2="W" :y1="yOf(-6)" :y2="yOf(-6)" />
        <polyline class="sun-path" :points="curve" />
        <path v-for="t in [sky.sunrise, sky.sunset]" :key="t" class="tick" :d="`M${xOf(t)} ${MID - 4}V${MID + 4}`" />
        <path class="mk-o" :d="`M${mx} 0V${H}`" />
        <path class="mk" :d="`M${mx} 0V${H}`" />
      </svg>
      <!-- out of the marker's way -->
      <template v-for="t in [sky.sunrise, sky.sunset]" :key="t">
        <span v-if="Math.abs(mx - xOf(t)) > 16" class="when" :style="{ left: pct(xOf(t), W), top: top(MID) }">{{ t }}</span>
      </template>
      <i class="sun" :class="{ down: sky.elevation < 0 }" :style="{ left: pct(mx, W), top: top(my) }" />
    </div>
    <span v-if="!props.compact" class="ax"><i>00</i><i>06</i><i>12</i><i>18</i><i>24</i></span>
  </div>
</template>

<style scoped>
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
.plot {
  position: relative;
  height: 92px;
}
.strip.compact {
  width: auto;
  padding: 0;
}
.compact .plot {
  height: 100%;
}
.compact svg {
  overflow: hidden;
}
.strip:focus-visible {
  box-shadow:
    0 0 0 2px var(--color-sel),
    0 0 0 3px var(--mark-key);
}
svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  fill: none;
  stroke: currentColor;
}
svg * {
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
.tick {
  stroke: var(--color-text-muted);
}
.sun-path {
  stroke: var(--color-text);
}
/* the chosen time: ink at rest; the theme's yellow, keyed dark so it holds on the pale well, only while the strip is
   pointed at, held or has the keyboard */
.strip {
  --sun: var(--color-text);
  --sun-key: var(--color-surface);
}
.strip:is(.held, :focus-visible) {
  --sun: var(--mark);
  --sun-key: var(--mark-key);
}
@media (hover: hover) {
  .strip:hover {
    --sun: var(--mark);
    --sun-key: var(--mark-key);
  }
}
.mk {
  stroke: var(--sun);
  stroke-width: 1.5;
}
.mk-o {
  stroke: var(--sun-key);
  stroke-width: 3.5;
}
.sun {
  position: absolute;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  background: var(--sun);
  box-shadow: 0 0 0 1px var(--sun-key);
  pointer-events: none;
}
/* below the horizon the sun is only drawn, not filled */
.sun.down {
  background: var(--color-surface);
  box-shadow:
    inset 0 0 0 1.5px var(--sun),
    0 0 0 1px var(--sun-key);
}
.compact .sun {
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
}
.when {
  position: absolute;
  transform: translate(-50%, 6px);
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.04em;
  color: var(--color-text-secondary);
  pointer-events: none;
}
.compact .when {
  transform: translate(4px, 2px);
}
.ax {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 1px;
  display: flex;
  justify-content: space-between;
  padding: 0 1px;
  font: 500 10px/12px var(--font-mono);
  color: var(--color-text-muted);
  pointer-events: none;
}
.ax i {
  font-style: normal;
}
</style>
