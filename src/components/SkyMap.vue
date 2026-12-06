<script setup lang="ts">
import { corners, machineView } from '~/logics/machine'
import { crossing, feed } from '~/logics/sky'

// The map round the window: Asakusa from overhead, as the Machine sees it. OpenStreetMap's streets, river, rail and
// public cameras (public/map/asakusa.json, drawn by scripts/asakusa-map.ts), a lat/long graticule at real coordinates.
// Its own chunk, fetched once the page is idle; until it comes the ground alone shows, and its arrival moves nothing.
// Desktop: the Sumida at Azumabashi in the right margin, the map drifting up as the page scrolls (on the compositor).
// Phones: the strip under the window holds Kaminarimon and the river
interface AsakusaMap {
  box: [number, number, number, number]
  size: [number, number]
  k: [number, number]
  roads: [string, string, string]
  rail: string
  water: string
  cams: [number, number, number | null][]
  labels: [string, number, number][]
}
const map = shallowRef<AsakusaMap>()
fetch('/map/asakusa.json').then(r => r.ok
  ? r.json()
  : undefined).then(m => map.value = m).catch(() => {})

const { width: vw } = useWindowSize({ includeScrollbar: false })
const GRID = 0.0025
const at = (name: string) => map.value?.labels.find(l => l[0] === name)

const frame = computed(() => {
  const m = map.value
  if (!m)
    return null
  const [W, H] = m.size
  const w = vw.value
  const phone = w <= 720
  const az = at('AZUMABASHI') ?? ['', W * 0.6, H * 0.6]
  const km = at('KAMINARIMON') ?? az
  // px per metre: at this scale the cameras west of the temple reach the left margin
  const s = phone
    ? 0.6
    : Math.min(1.4, Math.max(0.6, w / 2000))
  const [ax, ay] = phone
    ? [(az[1] + km[1]) / 2, (az[2] + km[2]) / 2]
    : [az[1], az[2]]
  // the window's side margin (machine.css: 16px to 1100, then centred at 1160)
  const margin = w <= 1100
    ? 16
    : Math.max(0, (w - 1160) / 2)
  const left = (phone
    ? w / 2
    : w - Math.max(margin * 0.65, 8)) - ax * s
  // a place's name only where all of it is in the clear: not under the window, not off the screen (10px mono, 6.6px a
  // letter with its spacing)
  const clear = (a: number, b: number) => phone
    ? a >= 4 && b <= w - 4
    : (a >= 4 && b <= margin - 4) || (a >= w - margin + 4 && b <= w - 4)
  const [S, Wl, N, E] = m.box
  const lats: { y: number, t: string }[] = []
  for (let v = Math.ceil(S / GRID) * GRID; v <= N; v += GRID)
    lats.push({ y: (N - v) * m.k[1], t: `${v.toFixed(4)}N` })
  const lons: { x: number, t: string }[] = []
  for (let v = Math.ceil(Wl / GRID) * GRID; v <= E; v += GRID)
    lons.push({ x: (v - Wl) * m.k[0], t: `${v.toFixed(4)}E` })
  return {
    s,
    u: 1 / s,
    W,
    H,
    phone,
    lats,
    labels: m.labels.filter(([t, x]) => clear(left + x * s + 5, left + x * s + 5 + t.length * 6.6)),
    // only those that land in the viewport, clear of the frame's corners
    lons: lons.filter(l => left + l.x * s > 26 && left + l.x * s < w - 90),
    // the lat labels sit at the viewport's left edge
    edge: (8 - left) / s,
    style: {
      left: `${left.toFixed(1)}px`,
      ...(phone
        ? { bottom: `${(48 - (H - ay) * s).toFixed(1)}px` }
        : { top: `calc(58% - ${(ay * s).toFixed(1)}px)` }),
      width: `${W * s}px`,
      height: `${H * s}px`,
    },
    lonLeft: left,
  }
})

// ---- a feed goes live: the camera nearest the window's edge that is in sight, for a moment ----
const pan = ref<HTMLElement>()
const live = ref(-1)
let off: ReturnType<typeof setTimeout> | undefined
function goLive() {
  const m = map.value
  const f = frame.value
  const box = pan.value?.getBoundingClientRect()
  const win = document.querySelector('.win')?.getBoundingClientRect()
  if (!m || !f || !box || !win)
    return
  let best = -1
  let far = Infinity
  m.cams.forEach(([x, y], i) => {
    const px = box.left + x * f.s
    const py = box.top + y * f.s
    if (px < 3 || py < 44 || px > innerWidth - 3 || py > innerHeight - 8)
      return
    const el = document.elementFromPoint(px, py)
    // only in the clear: nothing of the page (the window, the bar, a layer) over it
    if (el && el !== document.documentElement && el !== document.body && el.id !== 'app')
      return
    const d = Math.min(Math.abs(px - win.left), Math.abs(px - win.right), Math.abs(py - win.bottom))
    if (d < far) {
      far = d
      best = i
    }
  })
  if (best < 0)
    return
  clearTimeout(off)
  live.value = best
  off = setTimeout(() => live.value = -1, 2400)
}
watch(feed, goLive)
watch(machineView, v => v && goLive())
watch(crossing, c => c && goLive())
onBeforeUnmount(() => clearTimeout(off))
</script>

<template>
  <template v-if="map && frame">
    <div ref="pan" class="pan" :class="{ phone: frame.phone }" :style="frame.style">
      <svg :viewBox="`0 0 ${frame.W} ${frame.H}`" width="100%" height="100%">
        <path class="water" :d="map.water" />
        <path class="r3" :d="map.roads[2]" />
        <path class="r2" :d="map.roads[1]" />
        <path class="r1" :d="map.roads[0]" />
        <path class="rail" :d="map.rail" />
        <g class="grid" :style="{ fontSize: `${10 * frame.u}px` }">
          <path :d="frame.lats.map(l => `M0 ${l.y.toFixed(0)}H${frame!.W}`).join('') + frame.lons.map(l => `M${l.x.toFixed(0)} 0V${frame!.H}`).join('')" />
          <text v-for="l in frame.lats" :key="l.t" :x="frame.edge" :y="l.y - 4 * frame.u">{{ l.t }}</text>
        </g>
        <g class="cams">
          <g
            v-for="([x, y, dir], i) in map.cams" :key="i" class="cam" :class="{ live: live === i }"
            :transform="`translate(${x} ${y})`" :style="{ '--t': (y / frame.H).toFixed(2) }"
          >
            <rect :x="-2.5 * frame.u" :y="-2.5 * frame.u" :width="5 * frame.u" :height="5 * frame.u" />
            <path v-if="dir != null" :d="`M0 0L${(Math.sin(dir * Math.PI / 180) * 9 * frame.u).toFixed(1)} ${(-Math.cos(dir * Math.PI / 180) * 9 * frame.u).toFixed(1)}`" />
          </g>
        </g>
        <g class="places" :style="{ fontSize: `${10 * frame.u}px` }">
          <text v-for="[t, x, y] in frame.labels" :key="t" :x="x + 5 * frame.u" :y="y - 5 * frame.u">{{ t }}</text>
        </g>
        <g v-if="live >= 0" :key="live" class="feed" :transform="`translate(${map.cams[live][0]} ${map.cams[live][1]})`">
          <path :d="corners(-11 * frame.u, -11 * frame.u, 22 * frame.u, 22 * frame.u, 6 * frame.u)" />
          <text :x="14 * frame.u" :y="4 * frame.u" :style="{ fontSize: `${10 * frame.u}px` }">LIVE</text>
        </g>
      </svg>
    </div>
    <div v-if="!frame.phone" class="lon">
      <span v-for="l in frame.lons" :key="l.t" :style="{ left: `${(frame.lonLeft + l.x * frame.s + 4).toFixed(1)}px` }">{{ l.t }}</span>
    </div>
  </template>
</template>

<style scoped>
.pan {
  position: absolute;
  /* the map drifts up as the page goes down: on the compositor, still at rest. Where scroll timelines are missing, or
     under reduced motion, it holds where the scroll would end */
  --pan: -280px;
  animation: pan linear both;
  animation-timeline: scroll(root);
}
.pan.phone {
  --pan: 0px;
}
@keyframes pan {
  to {
    transform: translateY(var(--pan));
  }
}
svg {
  display: block;
  overflow: visible;
  fill: none;
  animation: acquire 600ms ease-out both;
}
svg * {
  vector-effect: non-scaling-stroke;
}
@keyframes acquire {
  from {
    opacity: 0;
  }
}
.water {
  fill: var(--sky-water);
  fill-rule: evenodd;
  /* the banks, so the river holds on the dark ground at night too */
  stroke: var(--sky-line);
  stroke-width: 0.75;
}
.r3 {
  stroke: var(--sky-street);
  stroke-width: 0.75;
}
.r2 {
  stroke: var(--sky-line);
  stroke-width: 1;
}
.r1 {
  stroke: var(--sky-road);
  stroke-width: 1.5;
}
.rail {
  stroke: var(--sky-line);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.grid path {
  stroke: color-mix(in oklab, var(--sky-mark) 30%, transparent);
  stroke-width: 0.5;
  stroke-dasharray: 2 6;
}
text {
  font-family: var(--font-mono);
  font-weight: 500;
  letter-spacing: 0.06em;
  fill: var(--sky-mark);
  /* a halo of the ground, so a label reads over the streets */
  paint-order: stroke;
  stroke: var(--sky-bottom);
  stroke-width: 3;
  stroke-linejoin: round;
}
/* the graticule settles after the map, then the cameras light one by one, north to south, and dim to rest */
.grid {
  animation: acquire 500ms 400ms ease-out both;
}
.cam {
  stroke: var(--sky-mark);
  stroke-width: 1;
  animation: lit 900ms calc(700ms + var(--t) * 900ms) ease-out both;
}
@keyframes lit {
  0% {
    stroke: transparent;
  }
  20%,
  45% {
    stroke: var(--sky-hot);
    stroke-width: 2;
  }
}
.feed {
  stroke: var(--sky-hot);
  stroke-width: 1.5;
  animation: acquire 120ms ease-out both;
}
.feed text {
  fill: var(--sky-hot);
  stroke: var(--sky-bottom);
  stroke-width: 3;
}
.cam.live {
  stroke: var(--sky-hot);
  stroke-width: 2;
}
.lon {
  position: absolute;
  top: 46px;
  left: 0;
  right: 0;
  animation: acquire 500ms 400ms ease-out both;
}
.lon span {
  position: absolute;
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--sky-mark);
}
@media (prefers-reduced-motion: reduce) {
  .pan {
    animation: none;
    transform: translateY(var(--pan));
  }
  svg,
  .grid,
  .cam,
  .feed,
  .lon {
    animation: none;
  }
}
</style>
