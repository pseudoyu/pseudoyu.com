<script setup lang="ts">
import { asakusaDay } from '~/logics/eggs'
import { corners, jstDay, reducedMotion } from '~/logics/machine'

// Where pseudoyu has lived, city level only: the stops on one dotted line in the order lived, a small landmark over
// each, a pointer travelling it, the last stop (now) in the theme's corner marks. After Yu's portfolio
// (yu-portfolio components/trace-map.tsx). Decorative: the sentence beside it says the city in words, so it takes no
// keyboard focus of its own
const W = 400
const H = 96
const STOPS = [
  {
    code: 'SUQ',
    x: 28,
    y: 64,
    // Xiangwang Guli's paifang: three bays, the middle one raised
    mark: '<path d="M-2.2 -6 V-13 M2.2 -6 V-13 M-5.5 -6 V-10.5 M5.5 -6 V-10.5 M-4.2 -13 H4.2 M-4.8 -15 Q0 -14.2 4.8 -15 L5.6 -16 M-4.8 -15 L-5.6 -16 M-7 -10.5 H-2.2 M2.2 -10.5 H7"/>',
  },
  {
    code: 'HGH',
    x: 114,
    y: 42,
    over: true,
    // a Three Pools stone pagoda: round belly with its holes, a gourd on top
    mark: '<path d="M-1 -6 V-8 M1 -6 V-8 M-2.5 -8 H2.5 M-3.4 -13.2 Q0 -14.6 3.4 -13.2 M0 -17.4 V-18.4"/><circle cx="0" cy="-10.5" r="2.4"/><circle cx="0" cy="-15.6" r="0.9"/><circle cx="-1" cy="-10.5" r="0.35"/><circle cx="1" cy="-10.5" r="0.35"/>',
  },
  {
    code: 'HKG',
    x: 200,
    y: 60,
    mark: '<path d="M-3 -6 V-13 M3 -6 V-13 M-3 -13 L0 -16.5 L3 -13 M-4.5 -6 H4.5"/><circle cx="0" cy="-10.5" r="1.1"/>',
  },
  {
    code: 'BJS',
    x: 286,
    y: 38,
    over: true,
    mark: '<path d="M-5.5 -6 Q0 -9 5.5 -6 M-4 -9.5 Q0 -12 4 -9.5 M-2.2 -12.5 Q0 -14.2 2.2 -12.5 M0 -14.2 V-16.5"/>',
  },
  {
    code: 'TYO',
    x: 372,
    y: 54,
    mark: '<path d="M-4.5 -6 Q-1.2 -11 0 -16.5 Q1.2 -11 4.5 -6 M-2.6 -9.5 H2.6 M0 -16.5 V-18"/>',
  },
]
const ROUTE = 'M28 64 Q71 32 114 42 Q157 72 200 60 Q243 22 286 38 Q329 70 372 54'
const now = STOPS[STOPS.length - 1]
const lock = corners(now.x - 11, now.y - 23, 22, 30, 5)

// the pointer travels only under a mouse (with the route's march, machine.css); at rest it holds where it is
const svg = ref<SVGSVGElement>()
// B4: on Sanja Matsuri's three days, paper lanterns hang by the TYO landmark (the day is the browser's, not the build's)
const sanja = ref(false)
onMounted(() => {
  // paused before its first frame the pointer would sit at the drawing's origin, off the line: put it a little way
  // along the route first
  svg.value?.pauseAnimations()
  svg.value?.setCurrentTime(1.2)
  sanja.value = asakusaDay(jstDay()) === 'sanja'
})
function ride(e: PointerEvent, on: boolean) {
  if (e.pointerType !== 'mouse' || reducedMotion())
    return
  if (on)
    svg.value?.unpauseAnimations()
  else
    svg.value?.pauseAnimations()
}
</script>

<template>
  <figure class="trace" aria-hidden="true" @pointerenter="ride($event, true)" @pointerleave="ride($event, false)">
    <figcaption><span>TRACE · {{ STOPS.length }} FIX</span><span>NOW · TYO · ASAKUSA, TOKYO</span></figcaption>
    <div class="plot">
      <svg ref="svg" :viewBox="`0 0 ${W} ${H}`" focusable="false">
        <path id="trace-route" class="route" :d="ROUTE" />
        <g v-for="s in STOPS" :key="s.code" class="stop" :class="{ now: s === now }" :transform="`translate(${s.x} ${s.y})`">
          <g class="mk" v-html="s.mark" />
          <g v-if="s === now && sanja" class="lantern">
            <!-- strung left of the lock, clear of the landmark and the route -->
            <path d="M-37 -21 Q-25.5 -14 -14 -21" />
            <rect x="-33.5" y="-19" width="4.5" height="6" rx="1.8" />
            <rect x="-27.75" y="-17.5" width="4.5" height="6" rx="1.8" />
            <rect x="-22" y="-19" width="4.5" height="6" rx="1.8" />
          </g>
          <path class="lead" :d="`M0 ${s === now ? 8 : 4} V${H - s.y + 2}`" />
          <rect class="node" x="-2.5" y="-2.5" width="5" height="5" />
        </g>
        <path class="lock-o" :d="lock" />
        <path class="lock" :d="lock" />
        <path class="ptr" d="M0 -2.4 L6.5 0 L0 2.4 L1.8 0 Z">
          <animateMotion dur="16s" repeatCount="indefinite" rotate="auto"><mpath href="#trace-route" /></animateMotion>
        </path>
      </svg>
      <span
        v-for="(s, i) in STOPS" :key="s.code" class="fix" :class="{ now: s === now, over: s.over }"
        :style="{ left: `${s.x / W * 100}%` }"
      ><em>{{ String(i + 1).padStart(2, '0') }}</em>{{ s.code }}</span>
    </div>
  </figure>
</template>

<style scoped>
.trace {
  margin: 0;
  max-width: 480px;
}
figcaption {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
  white-space: nowrap;
}
figcaption span:last-child {
  color: var(--color-text);
}
.plot {
  position: relative;
  aspect-ratio: 400 / 96;
  margin-bottom: 24px;
  color: var(--color-text-muted);
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
}
svg :deep(*) {
  vector-effect: non-scaling-stroke;
}
.route {
  stroke-dasharray: 1.5 4.5;
}
/* each stop drops a hairline to its label: the labels share one row under the drawing, in the order lived, so none
   floats over the line or sits on it */
.lead {
  stroke-width: 0.75;
  opacity: 0.45;
}
.node {
  fill: var(--color-bg);
  stroke: var(--color-text-secondary);
  stroke-linejoin: miter;
}
.stop.now .mk {
  stroke: var(--color-text);
}
.lantern {
  stroke: var(--color-text);
}
.lantern rect {
  fill: var(--color-bg);
}
.stop.now .node,
.ptr {
  fill: var(--color-text);
  stroke: none;
}
/* the corners hold the last stop in ink; they take the theme's yellow, with its dark key, only while the trace is the
   one thing pointed at */
.lock,
.lock-o {
  stroke-linecap: square;
  stroke-linejoin: miter;
  transition: stroke 120ms;
}
.lock-o {
  stroke: transparent;
  stroke-width: 3.5;
}
.lock {
  stroke: var(--color-text);
  stroke-width: 1.5;
}
@media (hover: hover) {
  .trace:hover .lock-o {
    stroke: var(--mark-key);
  }
  .trace:hover .lock {
    stroke: var(--mark);
  }
}
.fix {
  position: absolute;
  top: 100%;
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--color-text-secondary);
  pointer-events: none;
  transform: translate(-50%, 8px);
}
.fix em {
  margin-right: 5px;
  font-style: normal;
  color: var(--color-text-muted);
}
.fix.now {
  color: var(--color-text);
}
@media (prefers-reduced-motion: reduce) {
  .ptr {
    display: none;
  }
}
</style>
