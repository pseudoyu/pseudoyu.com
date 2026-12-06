<script setup lang="ts">
import type { pickNext } from '~/logics/machine'
import type { Reading } from '~/three/desk'
import { asakusaDay } from '~/logics/eggs'
import { found } from '~/logics/finds'
import { jstDay, recordNo, reducedMotion } from '~/logics/machine'
import { sky } from '~/logics/sky'

// What lies over the desk's picture once it runs, and never before: the corner marks and their line, the mini's
// breathing lights, the rewind, its offer, line 4 picked up, and the window a thing opened. In the scene's own chunk
// time, not the home's first script (DeskScene loads it with the scene)
const props = defineProps<{
  mk: { id: string, x: number, y: number, w: number, h: number } | null
  label: string
  line: Record<string, string>
  glows: { x: number, y: number, r: number }[]
  rew: number
  hour: string
  offer: { no: string, title: string, path: string } | { none: true } | null
  phoneUp: boolean
  answered?: ReturnType<typeof pickNext>
  reading: Reading | null
  fed: { head: string, text: string, to: string } | null
  fedAt: Record<string, string>
}>()
const emit = defineEmits<{ shut: [], dismiss: [], unfeed: [] }>()
const win = ref<HTMLElement>()
const readTitle = computed(() => !props.reading
  ? ''
  : props.reading.kind === 'print'
    ? `Print ${props.reading.n} of ${props.reading.of}`
    : props.reading.kind === 'slip'
      ? 'Daily · the slip'
      : `Records · ${recordNo(props.reading.record.no)}`)
// a click outside the window shuts it (the scrim catches a press first)
onClickOutside(win, () => props.reading && emit('shut'))
// the Sumida fireworks (the last Saturday of July), after dark: a few pixel bursts in the night above the desk, laid
// by the page, so the desk draws nothing for them. None under reduced motion
const fireworks = computed(() => sky.value.dark && asakusaDay(jstDay()) === 'fireworks' && !reducedMotion())
const BURSTS = [
  {
    x: '54%',
    y: '12%',
    c: '#ecebe4',
    d: '0s',
  },
  {
    x: '73%',
    y: '21%',
    c: '#7fd6ff',
    d: '-1.7s',
  },
  {
    x: '90%',
    y: '9%',
    c: '#8fe0a0',
    d: '-3.1s',
  },
  {
    x: '11%',
    y: '8%',
    c: '#ecebe4',
    d: '-2.4s',
  },
]
// a tape pulled off the stack is the AUDIO INTERCEPT find
watch(() => props.reading?.kind, (k) => {
  if (k && k !== 'print' && k !== 'slip')
    found('audio-intercept')
})
</script>

<template>
  <div v-if="fireworks" class="fw" aria-hidden="true">
    <span v-for="(b, i) in BURSTS" :key="i" :style="{ 'left': b.x, 'top': b.y, '--c': b.c, '--d': b.d }">
      <i v-for="k in 12" :key="k" :style="{ '--a': `${k * 30}deg` }" />
    </span>
  </div>
  <div v-if="glows.length && rew < 0.02" class="glows" aria-hidden="true">
    <i v-for="(g, i) in glows" :key="i" :style="{ 'left': `${g.x}px`, 'top': `${g.y}px`, '--r': `${g.r}px`, 'animationDelay': `${-i * 0.7}s` }" />
  </div>
  <div v-if="mk && !reading" class="cmk mk" :style="{ left: `${mk.x}px`, top: `${mk.y}px`, width: `${mk.w}px`, height: `${mk.h}px` }" aria-hidden="true">
    <span class="mk-l" :class="{ up: mk.y > 40 }" :style="line">{{ label }}</span>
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
    <button class="btn sm x" aria-label="Close" @click="emit('dismiss')">
      ×
    </button>
  </div>

  <div v-if="fed && !reading" class="pop fed" :style="fedAt" role="status">
    <span class="lbl">Intercept · {{ fed.head }}</span>
    <RouterLink :to="fed.to" class="t">
      {{ fed.text }}
    </RouterLink>
    <button class="btn sm x" aria-label="Close" @click="emit('unfeed')">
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

  <template v-if="reading">
    <i class="scrim" aria-hidden="true" @pointerdown="emit('shut')" />
    <div ref="win" class="win reading" :class="reading.kind" role="dialog" :aria-label="readTitle">
      <div class="wbar">
        <span>{{ readTitle }}</span>
        <span v-if="reading.kind === 'print'" class="meta">{{ reading.photo.name }}</span>
        <span v-else-if="reading.kind === 'slip'" class="meta">Intercepts · JST</span>
        <span v-else class="meta">{{ reading.record.date.slice(0, 10) }}</span>
        <button class="wx" aria-label="Close" @click="emit('shut')">
          ×
        </button>
      </div>
      <figure v-if="reading.kind === 'print'" class="rd">
        <img :src="reading.photo.url" :alt="reading.photo.text || `Photo ${reading.photo.name}`">
        <figcaption>
          <span class="lbl">Shot by pseudoyu<span class="keys-hint"> · ← → the pile</span></span>
          <p>{{ reading.photo.text || `One of ${reading.of} prints. The rest are on the photos page.` }}</p>
          <RouterLink class="btn sm" to="/photos">
            All {{ reading.of }} photos
          </RouterLink>
        </figcaption>
      </figure>
      <div v-else-if="reading.kind === 'slip'" class="rd">
        <RouterLink v-for="r in reading.rows" :key="r.to" :to="r.to" class="row">
          <span class="lbl">{{ r.head }}</span><span>{{ r.text }}</span>
        </RouterLink>
        <RouterLink class="btn sm" to="/daily">
          The whole feed
        </RouterLink>
      </div>
      <div v-else class="rd">
        <span v-if="reading.record.duration" class="lbl">{{ reading.record.duration }} to read</span>
        <p class="t">
          {{ reading.record.title }}
        </p>
        <RouterLink class="btn sm" :to="reading.record.path">
          Play the tape
        </RouterLink>
      </div>
    </div>
  </template>
</template>

<style scoped>
/* the mini's lights breathing: a soft green over each lit one, slow, and still where motion is reduced */
/* each burst: twelve 3px squares thrown out from a point in steps, so it reads as pixels, then gone for the rest of
   its 4.8s; the four are out of step with each other */
.fw {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.fw span {
  position: absolute;
}
.fw i {
  position: absolute;
  width: 3px;
  height: 3px;
  background: var(--c);
  mix-blend-mode: screen;
  opacity: 0;
  animation: burst 4.8s steps(10) var(--d) infinite;
}
@keyframes burst {
  0% {
    transform: rotate(var(--a)) translateX(2px);
    opacity: 0;
  }
  3% {
    opacity: 1;
  }
  35% {
    transform: rotate(var(--a)) translateX(30px);
    opacity: 0.8;
  }
  50%,
  100% {
    transform: rotate(var(--a)) translateX(34px);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .fw {
    display: none;
  }
}
.glows {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.glows i {
  position: absolute;
  width: calc(var(--r) * 2);
  height: calc(var(--r) * 2);
  margin: calc(var(--r) * -1) 0 0 calc(var(--r) * -1);
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(120 255 160 / 0.85), rgb(60 220 120 / 0.35) 45%, transparent);
  mix-blend-mode: screen;
  animation: breathe 4.2s ease-in-out infinite;
}
@keyframes breathe {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .glows i {
    animation: none;
    opacity: 0.7;
  }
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
/* the intercept just printed, by the printer: three lines of it, the rest on its page */
.fed {
  padding-right: 40px;
}
.fed .t {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  color: var(--color-text);
  overflow-wrap: anywhere;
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
/* what a thing opened, over the desk: the page's own window, at reading size */
.scrim {
  position: absolute;
  inset: 0;
  background: rgba(8, 10, 14, 0.3);
}
.reading {
  position: absolute;
  top: 16px;
  left: 50%;
  width: min(520px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  margin: 0;
  display: flex;
  flex-direction: column;
  transform: translateX(-50%);
  box-shadow:
    var(--raise),
    3px 3px 0 var(--edge-k);
}
.reading.print {
  width: min(720px, calc(100% - 32px));
}
.reading .wbar {
  flex: none;
}
.wx {
  width: 24px;
  height: 24px;
  margin: 0 -8px 0 auto;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: 500 14px/1 var(--font-mono);
  cursor: pointer;
}
.wx:hover,
.wx:focus-visible {
  background: var(--color-sel);
  color: var(--color-on-sel);
  outline: none;
}
.rd {
  min-height: 0;
  margin: 0;
  padding: 14px 16px 16px;
  overflow: auto;
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 10px;
  font: var(--type-body);
  color: var(--color-text);
}
.rd p {
  margin: 0;
}
.rd .lbl {
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.rd .t {
  font: var(--type-title);
}
figure.rd {
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  justify-items: stretch;
  gap: 16px;
}
.rd img {
  display: block;
  width: 100%;
  max-height: 380px;
  object-fit: contain;
  background: #14110e;
  border: 1px solid var(--edge-k);
}
figcaption {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 10px;
}
.row {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--well-edge);
  color: var(--color-text);
  text-decoration: none;
}
.row:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.row:hover .lbl {
  color: inherit;
}
@media (pointer: coarse) {
  /* no keys to say */
  .keys-hint {
    display: none;
  }
  .reading .wbar {
    height: 44px;
  }
  .wx {
    width: 44px;
    height: 44px;
  }
  .rd .btn,
  .row {
    min-height: 44px;
  }
  /* the close is a thumb's (the site's .btn rule), so the text keeps clear of it */
  .offer,
  .fed {
    padding-right: 60px;
  }
}
@media (max-width: 720px) {
  .reading,
  .reading.print {
    top: 10px;
    width: calc(100% - 20px);
    max-height: calc(100% - 20px);
  }
  figure.rd {
    grid-template-columns: minmax(0, 1fr);
  }
  .rd img {
    max-height: 240px;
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
