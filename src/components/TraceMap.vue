<script setup lang="ts">
import { corners } from '~/logics/machine'

// Where pseudoyu has lived, city level only: the stops on one dotted line in the order lived, a small landmark over
// each, a pointer travelling it, the last stop (now) in the theme's corner marks. After Yu's portfolio
// (yu-portfolio components/trace-map.tsx). Decorative: the sentence beside it says the city in words
const W = 400
const H = 96
const STOPS = [
  {
    code: 'HKG',
    x: 28,
    y: 64,
    mark: '<path d="M-3 -6 V-13 M3 -6 V-13 M-3 -13 L0 -16.5 L3 -13 M-4.5 -6 H4.5"/><circle cx="0" cy="-10.5" r="1.1"/>',
  },
  {
    code: 'BJS',
    x: 114,
    y: 42,
    over: true,
    mark: '<path d="M-5.5 -6 Q0 -9 5.5 -6 M-4 -9.5 Q0 -12 4 -9.5 M-2.2 -12.5 Q0 -14.2 2.2 -12.5 M0 -14.2 V-16.5"/>',
  },
  {
    code: 'SFO',
    x: 200,
    y: 60,
    mark: '<path d="M-2.2 -6 V-16 M2.2 -6 V-16 M-2.2 -9 H2.2 M-2.2 -12.5 H2.2 M-7 -6 Q-4.5 -9.5 -2.2 -13 M7 -6 Q4.5 -9.5 2.2 -13"/>',
  },
  {
    code: 'SIN',
    x: 286,
    y: 38,
    over: true,
    mark: '<path d="M-4.5 -6 V-12.5 M0 -6 V-12.5 M4.5 -6 V-12.5 M-6.5 -12.5 H6.5 M-7 -14 H7"/>',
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
</script>

<template>
  <figure class="trace" aria-hidden="true">
    <figcaption><span>TRACE · {{ STOPS.length }} FIX</span><span>NOW · TYO · ASAKUSA, TOKYO</span></figcaption>
    <div class="plot">
      <svg :viewBox="`0 0 ${W} ${H}`" focusable="false">
        <path id="trace-route" class="route" :d="ROUTE" />
        <g v-for="s in STOPS" :key="s.code" class="stop" :class="{ now: s === now }" :transform="`translate(${s.x} ${s.y})`">
          <g class="mk" v-html="s.mark" />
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
        :style="{ left: `${s.x / W * 100}%`, top: `${s.y / H * 100}%` }"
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
  margin-bottom: 14px;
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
.node {
  fill: var(--color-bg);
  stroke: var(--color-text-secondary);
  stroke-linejoin: miter;
}
.stop.now .mk {
  stroke: var(--color-text);
}
.stop.now .node,
.ptr {
  fill: var(--color-text);
  stroke: none;
}
/* the one thing in focus: the theme's yellow corners with their dark key */
.lock,
.lock-o {
  stroke-linecap: square;
  stroke-linejoin: miter;
}
.lock-o {
  stroke: var(--mark-key);
  stroke-width: 3.5;
}
.lock {
  stroke: var(--mark);
  stroke-width: 1.5;
}
.fix {
  position: absolute;
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--color-text-secondary);
  pointer-events: none;
  transform: translate(-50%, 9px);
}
.fix em {
  margin-right: 5px;
  font-style: normal;
  color: var(--color-text-muted);
}
.fix.now {
  color: var(--color-text);
  transform: translate(-50%, 14px);
}
.fix.over {
  transform: translate(-50%, calc(-100% - 24px));
}
@media (prefers-reduced-motion: reduce) {
  .ptr {
    display: none;
  }
}
</style>
