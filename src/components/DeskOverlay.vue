<script setup lang="ts">
import type { MachineRecord } from '~/logics/machine'
import type { Reading } from '~/three/desk'
import { pad, released, useAssets } from '~/logics/assets-live'
import { todayStrip } from '~/logics/backup'
import { bookCall, codeAt } from '~/logics/bookcode'
import { tripleText } from '~/logics/cipher'
import { asakusaDay } from '~/logics/eggs'
import { found } from '~/logics/finds'
import { jstDay, recordNo, reducedMotion, useDaily } from '~/logics/machine'
import { recordReads } from '~/logics/seen'
import { sky } from '~/logics/sky'
import { sfx } from '~/logics/sound'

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
  /** line 4 was picked up while it rang */
  answered?: boolean
  reading: Reading | null
  fed: { head: string, text: string, to: string } | null
  fedAt: Record<string, string>
  boxes: Record<'printer' | 'mini', { x: number, y: number, w: number, h: number } | null>
  records: MachineRecord[]
  inView: boolean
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
    c: '#f0b27a',
    d: '-3.1s',
  },
  {
    x: '11%',
    y: '8%',
    c: '#ecebe4',
    d: '-2.4s',
  },
]
// ---- today's backup. Its memory was wiped every night, so the Machine printed itself out and had it typed back in;
// here the printer runs off the day once, on the first visit of each Tokyo day, with only what is true of it: the
// day's intercepts, the records filed today and kept in all, this visitor's reads today. Torn off by a hand, the
// visitor's file keeps it (machine.backups); left, it goes with the page ----
type Strip = ReturnType<typeof todayStrip>
const printed = useLocalStorage('machine.backup-printed', '')
const keptStrips = useLocalStorage<Strip[]>('machine.backups', [])
const daily = useDaily()
const strip = shallowRef<Strip | null>(null)
const tearing = ref(false)
const waited = ref(false)
const waitT = setTimeout(() => (waited.value = true), 4000)
onUnmounted(() => clearTimeout(waitT))
// the day's intercepts come a moment after the page: it waits for them, or four seconds, and for the printer itself
// whole on screen and the tab in front, so the one time it prints is seen
const slot = ref<HTMLElement>()
const slotSeen = ref(false)
useIntersectionObserver(slot, ([e]) => (slotSeen.value = !!e?.isIntersecting), { threshold: 1 })
const tab = useDocumentVisibility()
watchEffect(() => {
  const day = jstDay()
  if (strip.value || printed.value === day || !slotSeen.value || tab.value !== 'visible' || (!daily.value.length && !waited.value))
    return
  printed.value = day
  strip.value = todayStrip({
    daily: daily.value,
    records: props.records,
    reads: recordReads.value,
  })
})
// above the paper slot, a strip a little narrower than the printer; where the picture has no room above, beside it
const STRIP_W = 168
const STRIP_H = 150
const stripAt = computed((): Record<string, string> => {
  const b = props.boxes.printer
  if (!b)
    return {}
  const slot = b.y + b.h * 0.2
  const x = Math.max(8, b.x + b.w * 0.55 - STRIP_W / 2)
  return slot >= STRIP_H + 8
    ? { left: `${x}px`, top: `${slot - STRIP_H}px` }
    : { left: `${Math.max(8, b.x - STRIP_W - 12)}px`, top: `${Math.max(8, b.y)}px` }
})
function tear() {
  const s = strip.value
  if (!s || tearing.value)
    return
  sfx('tear')
  keptStrips.value = [
    ...keptStrips.value.filter(k => k.day !== s.day),
    s,
  ].slice(-30)
  tearing.value = true
  setTimeout(() => {
    strip.value = null
    tearing.value = false
  }, reducedMotion()
    ? 0
    : 240)
}
const pad2 = (n: number) => String(n).padStart(2, '0')
// left on the desk it is not kept: a click or tap anywhere else, or Esc, and it is gone (a click, so a thumb that
// only scrolls the page leaves it)
useEventListener('click', (e) => {
  if (strip.value && !tearing.value && !(e.target as Element | null)?.closest?.('.bkp'))
    strip.value = null
}, { capture: true })
useEventListener('keydown', (e) => {
  if (e.key === 'Escape' && strip.value && !tearing.value)
    strip.value = null
})

// ---- the mini. The Machine ran as many processes across many machines; this one runs Yu's agents (counts and kinds
// only, from the live feed). Its mark says how many run now; one released while the page is open, its box blinks
// once and names it, the way the panel's RELEASED does ----
const { ready: feedIn, n: running, tally, idle } = useAssets(undefined)
const markLabel = computed(() => props.mk?.id !== 'mini' || !feedIn.value
  ? props.label
  : running.value
    ? `${running.value} ${running.value === 1
      ? 'PROCESS'
      : 'PROCESSES'} · ${tally.value}`
    : idle.value)
const ack = shallowRef<{ text: string, key: number } | null>(null)
let ackT: ReturnType<typeof setTimeout> | undefined
watch(released, (r) => {
  if (!r || !props.inView)
    return
  ack.value = { text: `ASSET ${pad(r.no)} · ${r.k.toUpperCase()} · RELEASED${r.n > 1
    ? ` +${r.n - 1}`
    : ''}`, key: r.key }
  clearTimeout(ackT)
  ackT = setTimeout(() => (ack.value = null), 2400)
})
onUnmounted(() => clearTimeout(ackT))

// ---- line 4 picked up while it rang: the same book code the payphone reads (logics/bookcode.ts), a triple at a time,
// then the words they land on, then the record to dial; reduced motion says it all at once. Answering is God mode for a
// day, as on the payphone (logics/god.ts) ----
const code = shallowRef<ReturnType<typeof bookCall> | null>(null)
const shown = ref(0)
let codeT: ReturnType<typeof setTimeout>[] = []
function hangUp() {
  codeT.forEach(clearTimeout)
  codeT = []
  code.value = null
  shown.value = 0
}
watch(() => props.phoneUp && props.answered, async (on) => {
  hangUp()
  if (!on)
    return
  import('~/logics/god').then(m => m.grantGod())
  const { calls } = await import('virtual:codenames')
  if (!props.phoneUp)
    return
  const c = bookCall(props.records, calls)
  const n = c.triples.length + c.words.length
  code.value = c
  if (reducedMotion()) {
    shown.value = n
  }
  else {
    for (let i = 1; i <= n; i++) codeT.push(setTimeout(() => (shown.value = i), codeAt(i)))
  }
})
onUnmounted(hangUp)
const codeTriple = computed(() => {
  const c = code.value
  if (!c || !c.triples.length || shown.value > c.triples.length)
    return ''
  return shown.value
    ? tripleText([c.triples[shown.value - 1]])
    : '···'
})
const codeSaid = computed(() => code.value
  ? code.value.words.slice(0, Math.max(0, shown.value - code.value.triples.length))
  : [])
const dial = computed(() => code.value && shown.value >= code.value.triples.length + code.value.words.length
  ? code.value.r
  : undefined)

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
    <span class="mk-l" :class="{ up: mk.y > 40 }" :style="line">{{ markLabel }}</span>
  </div>
  <div
    v-if="ack && boxes.mini && !reading" :key="ack.key" class="cmk ack" role="status"
    :style="{ left: `${boxes.mini.x}px`, top: `${boxes.mini.y}px`, width: `${boxes.mini.w}px`, height: `${boxes.mini.h}px` }"
  >
    <span class="tag">{{ ack.text }}</span>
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

  <i
    v-if="boxes.printer" ref="slot" class="bkp-slot" aria-hidden="true"
    :style="{ left: `${boxes.printer.x}px`, top: `${boxes.printer.y}px`, width: `${boxes.printer.w}px`, height: `${boxes.printer.h}px` }"
  />
  <div v-if="strip && !fed && !reading && !phoneUp" class="bkp-at" :style="stripAt">
    <button class="bkp" :class="{ torn: tearing }" :aria-label="`Memory backup, ${strip.day}. Tear it off to keep it in your file`" @click="tear">
      <span class="s-h">Memory backup</span>
      <span class="s-d">{{ strip.day }} · JST</span>
      <span>Intercepts <b>{{ pad2(strip.entries) }}</b></span>
      <span>Records filed <b>{{ pad2(strip.filed) }}</b></span>
      <span>Records kept <b>{{ strip.kept }}</b></span>
      <span>Your reads <b>{{ pad2(strip.read) }}</b></span>
      <span class="s-t"><i class="fine">Tear to keep</i><i class="coarse">Tap to keep</i></span>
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
    <div v-if="code" class="bc">
      <span class="bc-top">{{ code.top }}</span>
      <span v-if="codeTriple" class="bc-t">{{ codeTriple }}</span>
      <!-- the words said so far: the newest at the right, the first ones run off the left of a long sentence -->
      <span v-else class="bc-t bc-w">
        <RouterLink v-for="(w, i) in codeSaid" :key="i" :to="w.to || '/'" :title="w.of" :aria-label="`${w.w}, ${w.of}`">{{ w.w }}</RouterLink>
      </span>
      <RouterLink v-if="dial" :to="dial.path" class="bc-dial" :aria-label="`Open ${recordNo(dial.no)}: ${dial.title}`">
        DIAL {{ dial.no }}
      </RouterLink>
      <span v-else class="bc-dial" aria-hidden="true" />
    </div>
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
/* the mini's lights breathing: a soft cream over each lit one, slow, and still where motion is reduced */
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
  background: radial-gradient(closest-side, rgb(255 248 230 / 0.85), rgb(236 228 207 / 0.35) 45%, transparent);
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
/* today's backup: receipt paper, the same by day and night (it is a thing on the desk, not the screen), torn along
   its top edge, fed up out of the slot in the printer's steps once */
.bkp-slot {
  position: absolute;
  pointer-events: none;
}
.bkp-at {
  position: absolute;
  width: 168px;
  height: 150px;
  display: flex;
  align-items: flex-end;
  /* the slot: paper below it is still in the printer */
  clip-path: inset(-60px -60px 0 -60px);
  pointer-events: none;
}
.bkp {
  pointer-events: auto;
  display: grid;
  width: 100%;
  padding: 10px 10px 8px;
  border: 0;
  background: #f4efe2;
  color: #1d1b17;
  text-align: left;
  font: 500 10px/15px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  box-shadow: 2px 2px 0 rgb(0 0 0 / 0.35);
  clip-path: polygon(
    0 4px,
    6% 0,
    12% 4px,
    18% 0,
    24% 4px,
    30% 0,
    36% 4px,
    42% 0,
    48% 4px,
    54% 0,
    60% 4px,
    66% 0,
    72% 4px,
    78% 0,
    84% 4px,
    90% 0,
    96% 4px,
    100% 0,
    100% 100%,
    0 100%
  );
  cursor: pointer;
  transform-origin: 50% 100%;
  animation: print 400ms steps(8, end) both;
}
.bkp > span {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.bkp b {
  font-weight: 600;
}
.bkp .s-h {
  font-weight: 600;
}
.bkp .s-d {
  margin-bottom: 4px;
  padding-bottom: 4px;
  border-bottom: 1px dashed #8c8471;
}
.bkp .s-t {
  justify-content: center;
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px dashed #8c8471;
  color: #5a5447;
}
.bkp i {
  font-style: normal;
}
.bkp .coarse {
  display: none;
}
.bkp:hover .s-t,
.bkp:focus-visible .s-t {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.bkp:focus-visible {
  outline: 1px solid var(--color-sel);
  outline-offset: 2px;
}
@keyframes print {
  from {
    transform: translateY(100%);
  }
}
/* torn off: up and away off the slot, a few degrees */
.bkp.torn {
  animation: tear 240ms ease-in both;
}
@keyframes tear {
  to {
    transform: translate(10px, -24px) rotate(4deg);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bkp,
  .bkp.torn {
    animation: none;
  }
}
@media (pointer: coarse) {
  .bkp .fine {
    display: none;
  }
  .bkp .coarse {
    display: inline;
  }
}
/* an asset released: the mini's box blinks once, in the desk's own light (not the focus yellow), and says which */
.ack {
  position: absolute;
  pointer-events: none;
  --mark: #ecebe4;
  animation: ack 360ms steps(1, end) both;
}
.ack .tag {
  position: absolute;
  left: -5px;
  bottom: calc(100% + 8px);
  white-space: nowrap;
}
@keyframes ack {
  0%,
  50% {
    opacity: 0;
  }
  25%,
  75% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ack {
    animation: none;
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
  animation: up 140ms ease-out both;
}
/* what a thing put up comes up off the desk: a few pixels and its light, never a slide across */
@keyframes up {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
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
/* the book code on the line's display: three rows of fixed height, so the call box keeps its size while it is read */
.bc {
  display: grid;
  grid-template-rows: 16px 22px 28px;
  gap: 2px;
  padding: 6px 8px;
  background: var(--color-term);
  color: var(--color-term-text);
  font: 600 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
}
.bc-top {
  color: var(--color-term-dim, var(--color-term-text));
}
.bc-t {
  overflow: hidden;
  white-space: nowrap;
  font: 600 15px/22px var(--font-mono);
}
.bc-w {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.bc-w a {
  flex: none;
  color: inherit;
}
.bc-dial {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  background: var(--color-sel);
  color: var(--color-on-sel);
}
span.bc-dial {
  visibility: hidden;
}
@media (pointer: coarse) {
  .bc {
    grid-template-rows: 16px 22px var(--ctl-touch, 44px);
  }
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
  animation: lift 160ms cubic-bezier(0.2, 1.4, 0.5, 1) both;
}
@keyframes lift {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(10px) scale(0.97);
  }
}
.scrim {
  animation: fade 160ms ease-out both;
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .pop,
  .reading,
  .scrim {
    animation: none;
  }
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
