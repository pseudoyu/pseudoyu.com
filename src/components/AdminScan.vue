<script setup lang="ts">
import { reducedMotion } from '~/logics/machine'

// the profile around it runs the first scan when it comes into sight, and reads the match off it
const emit = defineEmits<{ state: ['idle' | 'scan' | 'lock'] }>()
// The admin's portrait as the Machine keeps it: the whole square painting in the camera's grade, the ADMIN box round
// the face with its label above the box (yellow at rest: the identity exception). Pressing it runs a scan: a line steps
// down the picture, the landmarks it passes light up, then the mesh joins and the box locks again. A beat later the
// mesh fades and leaves the portrait clear, a few landmarks kept as small ticks; pointing at it (or focus, or a press
// held) brings the mesh back faintly while it lasts, and a press runs the scan again
const POINTS: [number, number][] = [
  [40, 12],
  [22, 32],
  [17, 38],
  [18, 43],
  [27, 44],
  [32, 46],
  [20, 50.5],
  [26.5, 51],
  [15, 54],
  [13.5, 60],
  [17.5, 61.5],
  [16.5, 66],
  [31, 55],
  [34, 63],
  [57, 52],
  [58, 61],
  [46, 73],
  [26, 67],
  [37, 70],
  [45, 76],
  [51, 81],
  [18, 90],
  [72, 70],
  [66, 10],
]
const EDGES = [
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [3, 6],
  [6, 7],
  [7, 5],
  [6, 8],
  [8, 9],
  [9, 10],
  [10, 11],
  [7, 12],
  [12, 13],
  [13, 10],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [17, 11],
  [13, 16],
  [12, 14],
  [14, 15],
  [15, 16],
  [16, 19],
  [5, 14],
  [1, 0],
  [0, 23],
  [0, 14],
  [15, 22],
  [17, 21],
]
const MESH = EDGES.map(([a, b]) => `M${POINTS[a][0]} ${POINTS[a][1]}L${POINTS[b][0]} ${POINTS[b][1]}`).join('')
// what stays once the mesh has gone: two corners round a few landmarks (brow, eye, nose, mouth, chin)
const TICKS = [1, 4, 7, 13, 16].map((i) => {
  const [x, y] = POINTS[i]
  return `M${x - 1.8} ${y - 0.6}V${y - 1.8}H${x - 0.6}M${x + 0.6} ${y + 1.8}H${x + 1.8}V${y + 0.6}`
}).join('')

const state = ref<'idle' | 'scan' | 'lock'>('idle')
// locked and the mesh faded
const settled = ref(false)
// the line's place, 0 to 100, in steps
const line = ref(0)
let t: ReturnType<typeof setTimeout> | undefined
function scan() {
  clearTimeout(t)
  if (reducedMotion()) {
    line.value = 100
    state.value = 'lock'
    settled.value = true
    return
  }
  settled.value = false
  state.value = 'scan'
  line.value = 0
  const step = () => {
    line.value += 10
    if (line.value < 100) {
      t = setTimeout(step, 90)
    }
    else {
      t = setTimeout(() => {
        state.value = 'lock'
        t = setTimeout(() => settled.value = true, 700)
      }, 120)
    }
  }
  t = setTimeout(step, 90)
}
onUnmounted(() => clearTimeout(t))
watch(state, s => emit('state', s))
defineExpose({ scan })

const lit = computed(() => POINTS.map(([, y]) => state.value === 'lock' || (state.value === 'scan' && y <= line.value)))
const readout = computed(() => state.value === 'lock'
  ? ['Identity confirmed: ADMIN', 'Source: oil on canvas · 24 landmarks']
  : state.value === 'scan'
    ? ['Scanning', `${lit.value.filter(Boolean).length} landmarks`]
    : ['Capture 01 · archive', 'Press the picture to scan'])

// the camera's clock, Tokyo time; the server draws dashes of the same width
const clock = ref('--:--:--')
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})
const tickClock = () => clock.value = fmt.format(new Date())
const { resume } = useIntervalFn(tickClock, 1000, { immediate: false })
onMounted(() => {
  tickClock()
  resume()
})
</script>

<template>
  <figure class="cap-w">
    <button type="button" class="cap" :class="[`s-${state}`, { settled }]" :aria-label="state === 'lock' ? 'Scan the admin again' : 'Scan the admin'" @click="scan">
      <img src="/avatar.webp" alt="pseudoyu, a painted portrait" width="320" height="320" loading="lazy" decoding="async" class="no-preview">
      <span class="lines" aria-hidden="true" />
      <svg class="mesh" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path v-if="state === 'lock'" :d="MESH" />
        <template v-for="([x, y], i) in POINTS" :key="i">
          <rect v-if="lit[i]" :x="x - 0.9" :y="y - 0.9" width="1.8" height="1.8" />
        </template>
      </svg>
      <svg class="ticks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path :d="TICKS" />
      </svg>
      <span v-if="state === 'scan'" class="sweep" :style="{ transform: `translateY(${line}%)` }" aria-hidden="true" />
      <span class="bx-a" :class="{ off: state === 'scan' }" aria-hidden="true"><b>ADMIN</b></span>
      <span class="hud" aria-hidden="true"><span>CAM 00 · ARCHIVE</span><span>{{ state === 'scan' ? 'SCAN' : 'STILL' }}</span></span>
      <span class="hud lo" aria-hidden="true"><span>ADMIN 001</span><span>JST {{ clock }}</span></span>
    </button>
    <figcaption aria-live="polite">
      <span>{{ readout[0] }}</span><span>{{ readout[1] }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.cap-w {
  margin: 0;
  min-width: 0;
}
/* the capture: the house camera's grade, grey picture under the terminal's navy, scanlines on top */
.cap {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1;
  padding: 0;
  cursor: crosshair;
  overflow: hidden;
  background: var(--color-term);
  border: 1px solid var(--edge-k);
  box-shadow: inset 0 0 0 1px var(--color-term-edge);
}
.cap img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  /* light enough that the face reads at rest: was contrast 1.3, brightness 0.85 */
  filter: grayscale(1) contrast(1.15);
}
.cap::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  background: var(--color-term);
  mix-blend-mode: multiply;
  opacity: 0.55; /* was 0.85 */
  pointer-events: none;
}
.lines,
.mesh,
.ticks,
.sweep,
.bx-a,
.hud {
  position: absolute;
  z-index: 2;
  pointer-events: none;
}
.lines {
  inset: 0;
  background: repeating-linear-gradient(180deg, transparent 0 2px, rgba(0, 0, 0, 0.14) 2px 3px); /* was 0.28 */
}
.mesh,
.ticks {
  inset: 0;
  width: 100%;
  height: 100%;
  transition: opacity 600ms ease-out;
}
/* settled: the mesh gone, the ticks in; pointed at, focused or held, the mesh back faintly, quickly */
.settled .mesh {
  opacity: 0;
}
.settled:is(:hover, :focus-visible, :active) .mesh {
  opacity: 0.4;
  transition-duration: 120ms;
}
.ticks {
  opacity: 0;
}
.settled .ticks {
  opacity: 1;
}
.ticks path {
  fill: none;
  stroke: var(--color-term-text);
  vector-effect: non-scaling-stroke;
  stroke-width: 1.25px;
}
.mesh path {
  fill: none;
  stroke: var(--color-term-text);
  vector-effect: non-scaling-stroke;
  stroke-width: 0.75px;
  opacity: 0.7;
}
.mesh rect {
  fill: var(--color-term-text);
}
/* the line is the top edge of a box the picture's size, moved by a transform: it runs by itself on first sight, and a
   box moving by its place would count as a layout shift */
.sweep {
  inset: 0;
  background:
    linear-gradient(var(--color-term-text), var(--color-term-text)) 0 1px / 100% 1px no-repeat,
    linear-gradient(color-mix(in srgb, var(--color-term-text) 25%, transparent), transparent) 0 0 / 100% 3px no-repeat;
  transition: transform 90ms linear;
}
/* ADMIN: the identity box, yellow at rest (the one named exception), round the face */
.bx-a {
  left: 8%;
  top: 31%;
  width: 44%;
  height: 47%;
  --m: var(--mark);
  --l: 14px;
  --t: 2px;
  border: 1px solid color-mix(in srgb, var(--mark) 60%, transparent);
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 0 0 / var(--t) var(--l),
    linear-gradient(var(--m), var(--m)) 100% 0 / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 100% 0 / var(--t) var(--l),
    linear-gradient(var(--m), var(--m)) 0 100% / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 0 100% / var(--t) var(--l),
    linear-gradient(var(--m), var(--m)) 100% 100% / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 100% 100% / var(--t) var(--l);
  background-repeat: no-repeat;
}
.bx-a.off {
  opacity: 0;
}
.bx-a b {
  position: absolute;
  left: -1px;
  bottom: calc(100% + 2px);
  padding: 0 4px;
  font: 600 11px/14px var(--font-mono);
  letter-spacing: 0.08em;
  background: var(--mark);
  color: #0a0a0a;
}
.hud {
  left: 10px;
  right: 10px;
  top: 8px;
  display: flex;
  justify-content: space-between;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-term-text);
  /* the lighter picture can come up behind it */
  text-shadow: 0 0 3px rgba(0, 0, 0, 0.8);
}
.hud.lo {
  top: auto;
  bottom: 8px;
}
/* STILL and SCAN in the same room, so the word's box stays put */
.hud span:last-child {
  min-width: calc(5 * (1ch + 0.1em));
  text-align: right;
}
.cap-w figcaption {
  margin-top: 8px;
  display: grid;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.cap-w figcaption span:first-child {
  color: var(--color-text);
}
@media (prefers-reduced-motion: reduce) {
  .sweep,
  .mesh,
  .ticks {
    transition: none;
  }
}
</style>
