<script setup lang="ts">
import { asakusaDay } from '~/logics/eggs'
import { jstDay } from '~/logics/machine'

// Where pseudoyu has lived, city level only, as the Machine would show it: each city a fix at its real latitude and
// longitude on a graticule (the background map's own type), white brackets round each, one solid line through them in
// the order lived, the last (now) in the theme's yellow, tagged ADMIN. Drawn on the page like the map, no case of its
// own, so the monitor stays the one object in the hero. Decorative: the sentence beside it says the city in words, so it takes no keyboard focus
const STOPS = [
  { code: 'SUQ', lat: 34.0, lon: 118.3 },
  { code: 'HGH', lat: 30.3, lon: 120.2 },
  { code: 'HKG', lat: 22.3, lon: 114.2 },
  // the line leaves Beijing to the right, so its code goes on the left
  {
    code: 'BJS',
    lat: 39.9,
    lon: 116.4,
    left: true,
  },
  { code: 'TYO', lat: 35.7, lon: 139.7 },
]
const NOW = STOPS.length - 1
// the window onto the map, in degrees: each axis linear, so a fix stands where the city is
const W = 110
const E = 142
const S = 20
const N = 42
const x = (lon: number) => (lon - W) / (E - W) * 100
const y = (lat: number) => (N - lat) / (N - S) * 100
const MERIDIANS = [115, 120, 125, 130, 135, 140]
const PARALLELS = [25, 30, 35, 40]
const no = (i: number) => String(i + 1).padStart(2, '0')
const route = STOPS.map(s => `${x(s.lon)},${y(s.lat)}`).join(' ')

// B4: on Sanja Matsuri's three days, paper lanterns hang over the TYO fix (the day is the browser's, not the build's)
const sanja = ref(false)
onMounted(() => sanja.value = asakusaDay(jstDay()) === 'sanja')
</script>

<template>
  <figure class="trace" aria-hidden="true">
    <figcaption class="strip">
      <span>TRACE <b>· {{ STOPS.length }} FIX</b></span><span>NOW <b>{{ STOPS[NOW].code }}</b></span>
    </figcaption>
    <div class="well">
      <div class="plot">
        <i v-for="m in MERIDIANS" :key="m" class="mer" :style="{ left: `${x(m)}%` }"><span>{{ m }}E</span></i>
        <i v-for="p in PARALLELS" :key="p" class="par" :style="{ top: `${y(p)}%` }"><span>{{ p }}N</span></i>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          <polyline :points="route" />
        </svg>
        <span
          v-for="(s, i) in STOPS" :key="s.code" class="fx" :class="{ now: i === NOW, l: s.left }"
          :style="{ 'left': `${x(s.lon)}%`, 'top': `${y(s.lat)}%`, '--i': i }"
        >
          <i class="pin" />
          <span class="cd"><em>{{ no(i) }}</em>{{ s.code }}</span>
          <span v-if="i === NOW" class="tag">ADMIN</span>
          <span v-if="i === NOW && sanja" class="lantern"><i /><i /><i /></span>
        </span>
        <span class="last"><b>LAST KNOWN</b>{{ STOPS[NOW].lat.toFixed(1) }}N {{ STOPS[NOW].lon.toFixed(1) }}E</span>
      </div>
    </div>
  </figure>
</template>

<style scoped>
/* no case of its own beside the monitor's: it is drawn on the page as the map behind it is, a strip of type over a
   field held by four corner marks, the graticule dashed across it */
.trace {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 176px;
  margin: 0;
}
.strip {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.14em;
  white-space: nowrap;
  color: var(--color-text-muted);
}
.strip b {
  font-weight: 500;
}
.strip span:last-child b {
  padding: 0 4px;
  color: var(--color-on-sel);
  background: var(--color-sel);
}
.well {
  position: relative;
  flex: 1;
  min-height: 140px;
  --c: var(--color-text-secondary);
  background:
    linear-gradient(var(--c), var(--c)) 0 0/12px 1px,
    linear-gradient(var(--c), var(--c)) 0 0/1px 12px,
    linear-gradient(var(--c), var(--c)) 100% 0/12px 1px,
    linear-gradient(var(--c), var(--c)) 100% 0/1px 12px,
    linear-gradient(var(--c), var(--c)) 0 100%/12px 1px,
    linear-gradient(var(--c), var(--c)) 0 100%/1px 12px,
    linear-gradient(var(--c), var(--c)) 100% 100%/12px 1px,
    linear-gradient(var(--c), var(--c)) 100% 100%/1px 12px;
  background-repeat: no-repeat;
  overflow: hidden;
}
.plot {
  position: absolute;
  inset: 20px 14px 12px 30px;
}
.mer,
.par {
  position: absolute;
  --g: color-mix(in oklab, var(--color-text-muted) 45%, transparent);
}
.mer {
  top: -20px;
  bottom: -12px;
  width: 1px;
  background: repeating-linear-gradient(180deg, var(--g) 0 2px, transparent 2px 6px);
}
.par {
  left: -30px;
  right: -14px;
  height: 1px;
  background: repeating-linear-gradient(90deg, var(--g) 0 2px, transparent 2px 6px);
}
.mer span,
.par span {
  position: absolute;
  font: 500 9px/10px var(--font-mono);
  letter-spacing: 0.04em;
  white-space: nowrap;
  color: var(--color-text-muted);
}
.mer span {
  top: 5px;
  right: 4px;
}
.par span {
  left: 4px;
  top: -11px;
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
polyline {
  fill: none;
  stroke: var(--color-text);
  stroke-width: 1.5;
  stroke-linejoin: miter;
  vector-effect: non-scaling-stroke;
}
/* a fix: a square pin on the city, white brackets round it as the Machine boxes a face, its number and code to the
   right; the last one yellow, its code on the left where the sea leaves room, ADMIN under it */
.fx {
  position: absolute;
  z-index: 1;
  width: 0;
  height: 0;
  color: var(--color-text);
}
.pin {
  position: absolute;
  left: -4px;
  top: -4px;
  width: 8px;
  height: 8px;
  background: var(--color-surface);
  border: 1.5px solid currentColor;
}
.pin::after {
  content: '';
  position: absolute;
  inset: -6px;
  --m: currentColor;
  background:
    linear-gradient(var(--m), var(--m)) 0 0/5px 1px,
    linear-gradient(var(--m), var(--m)) 0 0/1px 5px,
    linear-gradient(var(--m), var(--m)) 100% 0/5px 1px,
    linear-gradient(var(--m), var(--m)) 100% 0/1px 5px,
    linear-gradient(var(--m), var(--m)) 0 100%/5px 1px,
    linear-gradient(var(--m), var(--m)) 0 100%/1px 5px,
    linear-gradient(var(--m), var(--m)) 100% 100%/5px 1px,
    linear-gradient(var(--m), var(--m)) 100% 100%/1px 5px;
  background-repeat: no-repeat;
  opacity: 0.55;
}
.cd {
  position: absolute;
  left: 13px;
  top: -7px;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  color: var(--color-text-secondary);
}
.cd em {
  margin-right: 3px;
  font-style: normal;
  font-weight: 500;
  color: var(--color-text-muted);
}
.l .cd {
  left: auto;
  right: 13px;
}
.now {
  color: var(--color-sel);
}
.now .pin {
  background: var(--color-sel);
  border-color: var(--mark-key);
}
.now .pin::after {
  inset: -8px;
  background: none;
  border: 1.5px solid var(--color-sel);
  box-shadow:
    0 0 0 1px var(--mark-key),
    inset 0 0 0 1px var(--mark-key);
  opacity: 1;
}
.now .cd {
  left: auto;
  right: 15px;
  padding: 0 4px;
  color: var(--color-on-sel);
  background: var(--color-sel);
  box-shadow: inset 0 0 0 1px var(--mark-key);
}
.now .cd em {
  color: inherit;
}
.tag {
  position: absolute;
  right: -10px;
  top: 12px;
  padding: 0 3px;
  font: 600 8px/12px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-on-sel);
  background: var(--color-sel);
}
/* the sea between the coast and Tokyo holds the readout */
.last {
  position: absolute;
  left: 42%;
  bottom: 0;
  display: grid;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--color-text);
}
.last b {
  font-weight: 500;
  color: var(--color-text-muted);
}
/* Sanja's lanterns, strung over the TYO box */
.lantern {
  position: absolute;
  left: -9px;
  bottom: 13px;
  display: flex;
  gap: 2px;
}
.lantern i {
  width: 5px;
  height: 7px;
  border: 1px solid var(--color-text);
  border-radius: 2px;
  background: var(--color-surface);
}
/* under a mouse the Machine replays the trace: each fix's brackets close on it in the order lived */
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .trace:hover .fx:not(.now) .pin::after {
    animation: fix 4s calc(var(--i) * 0.6s) steps(1) infinite;
  }
}
@keyframes fix {
  0% {
    opacity: 1;
    inset: -4px;
  }
  15% {
    opacity: 0.55;
    inset: -6px;
  }
}
</style>
