<script setup lang="ts">
import { createTerminal } from '~/logics/crt'
import { CAMS } from '~/logics/house'
import { crtFocus, dailyText, jst, machineRecords, onCrt, reducedMotion, terminalOpen, useDaily, useVisitor } from '~/logics/machine'

// The one glowing thing on the site: a beige CRT with a terminal, three more channels, two knobs,
// degauss and power. Everything it shows is real: the archive, the Daily channel, the house.
// "can you hear me?" (typed here, or anywhere through terminalOpen) gives its picture the whole screen; esc gives it
// back. `full` is the CRT a page without one mounts just for that, already full
const props = withDefaults(defineProps<{ h?: number, full?: boolean }>(), { h: 290 })

const router = useRouter()
const records = machineRecords(router.getRoutes())
const { no, cls, read } = useVisitor()
const daily = useDaily()

const root = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const visible = useElementVisibility(root)
const reduce = ref(false)

// ---- the picture ----
const ch = ref(1)
// channel 3's camera, 0..5
const cam = ref(0)
const on = ref(true)
const powerAnim = ref<'' | 'off' | 'on'>('')
const dead = ref(false)
const degaussing = ref(false)
const bright = ref(0.5)
const vhold = ref(0)
const rolling = computed(() => Math.abs(vhold.value) >= 0.08 && !reduce.value)

// ---- the terminal: src/logics/crt.ts, the same one the desk's CRT answers with ----
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const t = setTimeout(() => {
    timers.delete(t)
    fn()
  }, ms)
  timers.add(t)
}
const term = createTerminal({
  records,
  no,
  cls,
  read,
  go: p => router.push(p),
  channel(n, c) {
    // a camera by number stays on channel 3; 3 again on channel 3 is the next camera
    if (c == null)
      return setCh(n)
    cam.value = c
    if (ch.value !== 3)
      setCh(3)
  },
  reduce: () => reduce.value,
  hear: said => hear(said),
})
const { lines, cmd } = term
function stopAll() {
  timers.forEach(clearTimeout)
  timers.clear()
  term.stop()
}

// ---- the whole screen: same terminal, same commands, bigger glass ----
const big = ref(!!props.full)
// it opens typing what it has to say in about a second and a half; a key or a click shows it all at once
function hear(said = term.heard()) {
  big.value = true
  terminalOpen.value = true
  if (!on.value)
    power()
  if (ch.value !== 1)
    setCh(1)
  stopAll()
  term.clear()
  term.type(said, undefined, undefined, 1500)
  nextTick(() => input.value?.focus({ preventScroll: true }))
}
function leave() {
  big.value = false
  terminalOpen.value = false
}
watch(terminalOpen, (v) => {
  if (v && !big.value)
    hear()
  else if (!v && big.value)
    big.value = false
})
watch(big, (v) => {
  document.documentElement.style.overflow = v ? 'hidden' : ''
})
useEventListener('keydown', (e: KeyboardEvent) => {
  if (!big.value)
    return
  if (e.key === 'Escape')
    leave()
  // Enter in the prompt runs a command, and is the very key that asked "can you hear me?"
  else if (!(e.key === 'Enter' && e.target === input.value))
    term.skip()
})

// ---- channel 2: Daily, as it comes in ----
const dailyShown = ref(0)
const dailyRows = computed(() => daily.value.slice(0, 8).reverse().map(p => ({
  id: p.id,
  at: jst(p.datetime),
  t: dailyText(p),
})))
function reveal() {
  if (ch.value !== 2)
    return
  if (dailyShown.value < dailyRows.value.length)
    dailyShown.value++
  later(reveal, reduce.value ? 0 : 420)
}

// ---- channel 3: the house cameras, stills from heyanpo's 3D; on channel 3 already, 3 again is the next one ----
const now = useNow({ interval: 1000 })
const camNow = computed(() => CAMS[cam.value])
// Tokyo time, whatever the visitor's clock says
const stamp = computed(() => `${jst(now.value.toISOString()).slice(0, 19).replace('T', ' ')} JST`)

// ---- channel 4: static, and something in it ----
const canvas = ref<HTMLCanvasElement>()
const ghost = ref('')
const GHOST = ['NOTHING ON THIS CHANNEL', 'THE TAPE IS STILL RUNNING']
function noise() {
  const cv = canvas.value
  if (!cv || ch.value !== 4)
    return
  const cx = cv.getContext('2d')!
  const img = cx.createImageData(cv.width, cv.height)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 200 | 0
    img.data[i] = v * 0.85
    img.data[i + 1] = v * 0.9
    img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  cx.putImageData(img, 0, 0)
  if (!reduce.value && visible.value)
    later(noise, 70)
}
let gk = 0
function haunt() {
  if (ch.value !== 4)
    return
  ghost.value = GHOST[gk++ % 2]
  later(() => {
    ghost.value = ''
  }, 900)
  later(haunt, 2600)
}

let started = false
function setCh(n: number) {
  stopAll()
  if (n === 3 && ch.value === 3 && on.value)
    cam.value = (cam.value + 1) % CAMS.length
  ch.value = n
  if (!on.value)
    return
  if (n === 1) {
    nextTick(() => {
      if (started)
        input.value?.focus({ preventScroll: true })
    })
  }
  if (n === 2) {
    dailyShown.value = 0
    reveal()
  }
  if (n === 4) {
    nextTick(noise)
    later(haunt, 600)
  }
}
watch(visible, (v) => {
  if (v && ch.value === 4)
    noise()
})

function degauss() {
  degaussing.value = false
  requestAnimationFrame(() => {
    degaussing.value = true
    setTimeout(() => {
      degaussing.value = false
    }, 780)
  })
}
function power() {
  on.value = !on.value
  stopAll()
  if (!on.value) {
    powerAnim.value = 'off'
    setTimeout(() => {
      if (!on.value)
        dead.value = true
    }, 540)
  }
  else {
    dead.value = false
    powerAnim.value = 'on'
    setTimeout(() => {
      if (powerAnim.value === 'on')
        powerAnim.value = ''
    }, 440)
    term.clear()
    setCh(1)
    term.boot()
  }
}

// ---- knobs: drag up or down, the wheel, or the arrow keys ----
function knob(which: 'b' | 'v') {
  const lo = which === 'b'
    ? 0
    : -1
  const get = () => which === 'b'
    ? bright.value
    : vhold.value
  const set = (v: number) => {
    const x = Math.max(lo, Math.min(1, v))
    if (which === 'b')
      bright.value = x
    else
      vhold.value = x
  }
  let y0 = 0
  let v0 = 0
  return {
    pointerdown(e: PointerEvent) {
      y0 = e.clientY
      v0 = get();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      e.preventDefault()
    },
    pointermove(e: PointerEvent) {
      if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId))
        set(v0 + (y0 - e.clientY) / 120)
    },
    wheel(e: WheelEvent) {
      e.preventDefault()
      set(get() - e.deltaY / 600)
    },
    keydown(e: KeyboardEvent) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight')
        set(get() + 0.05)
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft')
        set(get() - 0.05)
      else
        return
      e.preventDefault()
    },
  }
}
const kb = knob('b')
const kv = knob('v')

function focusTerm() {
  if (!root.value || !visible.value)
    return false
  if (!on.value)
    power()
  if (ch.value !== 1)
    setCh(1)
  root.value.scrollIntoView({
    block: 'center',
    behavior: reduce.value ? 'auto' : 'smooth',
  })
  input.value?.focus({ preventScroll: true })
  return true
}
let off: (() => void) | undefined
onMounted(() => {
  reduce.value = reducedMotion()
  term.boot()
  started = true
  if (!props.full)
    crtFocus.value = focusTerm
  off = onCrt((ls, c) => {
    if (on.value && ch.value === 1)
      term.type(ls, c)
  })
  if (big.value)
    hear()
})
onUnmounted(() => {
  stopAll()
  off?.()
  if (big.value)
    document.documentElement.style.overflow = ''
  if (crtFocus.value === focusTerm)
    crtFocus.value = null
})

const CH_NAMES = ['TERM', 'DAILY', 'CAMS', '???']
</script>

<template>
  <div ref="root" class="crt" :class="{ full: big }" :role="big ? 'dialog' : undefined" :aria-label="big ? 'Its terminal' : undefined" :style="{ '--glow': (bright * 2).toFixed(2) }" @click="big && term.skip()">
    <div class="bezel">
      <div
        class="glass"
        :class="{ rolling, degauss: degaussing, [powerAnim]: !!powerAnim, dead }"
        :style="{ '--glass-h': `${props.h}px`, '--b': (0.55 + bright * 0.9).toFixed(2), '--roll': `${(0.25 / Math.max(0.08, Math.abs(vhold))).toFixed(2)}s` }"
      >
        <div class="pic">
          <div class="roll">
            <div v-if="on" class="in" @click="ch === 1 && input?.focus({ preventScroll: true })">
              <template v-if="ch === 1">
                <div class="scroll" aria-live="polite">
                  <div v-for="(l, i) in lines" :key="i" class="ln" :class="l.c">
                    <span v-if="l.p" class="p">&gt;# </span>{{ l.t }}<span v-if="l.bar" class="d">  {{ l.bar }}</span>
                  </div>
                </div>
                <label class="inp">
                  <span class="p">&gt;#</span>
                  <input ref="input" v-model="cmd" aria-label="Talk to it" spellcheck="false" autocomplete="off" autocapitalize="off" @keydown="term.key">
                  <span class="cur" />
                </label>
              </template>
              <template v-else-if="ch === 2">
                <div class="d chead">
                  CH 2 · INTERCEPTS · @pseudoyulife
                </div>
                <div class="scroll top">
                  <RouterLink v-for="r in dailyRows.slice(0, dailyShown)" :key="r.id" :to="`/daily/${r.id}`" class="ln dl">
                    <span class="d">{{ r.at.slice(5, 10) }} {{ r.at.slice(11, 16) }}</span>  {{ r.t.slice(0, 48) }}
                  </RouterLink>
                  <div v-if="!dailyRows.length" class="ln d">
                    NO SIGNAL. THE CHANNEL IS QUIET.
                  </div>
                </div>
              </template>
              <template v-else-if="ch === 3">
                <div class="cam" :style="{ backgroundImage: `url(${camNow.src})` }" />
                <div class="tint" />
                <div class="hud">
                  <span>CAM 0{{ camNow.n }} · {{ camNow.room }}</span><span class="rec">REC</span>
                </div>
                <span v-for="b in camNow.boxes" :key="b.t" class="box" :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"><b>{{ b.t }}</b></span>
                <div class="hud bot">
                  <span>{{ stamp }}</span><span>{{ camNow.n }}/{{ CAMS.length }} · 3 FOR NEXT</span>
                </div>
              </template>
              <template v-else>
                <canvas ref="canvas" width="160" height="100" />
                <div class="msg" :class="{ on: ghost }">
                  {{ ghost }}
                </div>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="panel">
      <span class="name">PSEUDOYU <i>MODEL 4</i></span>
      <span class="grow" />
      <span class="knob" title="Brightness: drag up or down, or use the arrow keys">
        <span
          class="dial" tabindex="0" role="slider" aria-label="Brightness" aria-valuemin="0" aria-valuemax="100"
          :aria-valuenow="Math.round(bright * 100)" :style="{ '--a': `${bright * 270 - 135}deg` }" v-on="kb"
        />
        <span>BRIGHT</span>
      </span>
      <span class="knob" title="Vertical hold: off centre and the picture rolls">
        <span
          class="dial" tabindex="0" role="slider" aria-label="Vertical hold" aria-valuemin="-100" aria-valuemax="100"
          :aria-valuenow="Math.round(vhold * 100)" :style="{ '--a': `${vhold * 135}deg` }" v-on="kv"
        />
        <span>V-HOLD</span>
      </span>
      <span class="name">CH</span>
      <span class="seg" role="group" aria-label="Channel">
        <button v-for="(c, i) in CH_NAMES" :key="c" :class="{ on: ch === i + 1 }" :title="`Channel ${i + 1}: ${c}`" :aria-pressed="ch === i + 1" @click="setCh(i + 1)">{{ i + 1 }}</button>
      </span>
      <button class="btn sm" @click="degauss">
        Degauss
      </button>
      <span class="led" :class="{ on }" />
      <button class="pwr" :class="{ down: !on }" aria-label="Power" @click="power">
        I/O
      </button>
    </div>
    <button v-if="big" class="esc" @click="leave">
      esc
    </button>
  </div>
</template>

<style scoped>
/* the case is drawn from the theme's faces and edges, so the dark look and Samaritan follow on their own */
.crt {
  --glow: 1;
  --case-a: var(--face-a);
  --case-b: var(--face-b);
  --case-c: var(--color-fill-strong);
  --case-hi: var(--edge-hi);
  --case-lo: var(--edge-lo);
  --case-ink: var(--color-text-secondary);
  width: 100%;
  padding: 16px 16px 12px;
  background: linear-gradient(170deg, var(--case-a), var(--case-b) 70%, var(--case-c));
  border: 1px solid var(--edge-k);
  box-shadow:
    inset 2px 2px var(--case-hi),
    inset -2px -2px var(--case-lo);
}
.bezel {
  padding: 14px;
  background: linear-gradient(var(--color-primary-a), var(--color-title));
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow:
    inset 1px 1px var(--color-primary-edge),
    inset 3px 3px rgba(0, 0, 0, 0.35);
}
.glass {
  position: relative;
  height: var(--glass-h, 290px);
  overflow: hidden;
  border-radius: 18px / 22px;
  background: radial-gradient(120% 130% at 50% 45%, #13265a 0%, var(--color-term) 55%, #060d22 100%);
  box-shadow:
    inset 0 0 0 2px var(--desk),
    inset 0 0 40px rgba(0, 0, 0, 0.75);
  color: var(--color-term-text);
  filter: brightness(var(--b, 1));
  transition: filter 120ms;
}
html.sam .glass {
  background: radial-gradient(120% 130% at 50% 45%, #1a1d1c 0%, var(--color-term) 60%, #050605 100%);
}
.in {
  position: absolute;
  inset: 0;
  padding: 16px 20px;
  font: 400 14px/21px var(--font-mono);
  text-shadow:
    0 0 calc(6px * var(--glow, 1)) rgba(236, 228, 207, calc(0.55 * var(--glow, 1))),
    0 0 1px rgba(236, 228, 207, 0.6);
  animation: flick 4s steps(60) infinite;
}
.glass::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  background: repeating-linear-gradient(180deg, rgba(0, 0, 0, 0) 0 2px, rgba(0, 0, 0, 0.28) 2px 3px);
}
.glass::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  border-radius: inherit;
  background:
    radial-gradient(70% 45% at 30% 12%, rgba(255, 255, 255, 0.09), transparent 60%),
    radial-gradient(130% 120% at 50% 50%, transparent 55%, rgba(0, 0, 0, 0.55) 100%);
}
@keyframes flick {
  0%,
  96%,
  100% {
    opacity: 1;
  }
  97% {
    opacity: 0.93;
  }
  98% {
    opacity: 0.98;
  }
}
.pic,
.roll {
  position: absolute;
  inset: 0;
}
.pic {
  transform-origin: 50% 50%;
}
.glass.rolling .roll {
  animation: roll var(--roll, 2s) linear infinite;
}
.glass.rolling .roll::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  height: 18px;
  background: #000;
}
@keyframes roll {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(-100%);
  }
}
.p {
  color: var(--color-term-accent);
}
.d {
  color: var(--color-term-dim);
}
.ok {
  color: var(--color-term-ok);
}
.ln {
  min-height: 21px;
  white-space: pre-wrap;
  word-break: break-word;
}
.scroll {
  position: absolute;
  inset: 16px 20px 46px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}
.scroll.top {
  top: 40px;
  bottom: 16px;
  justify-content: flex-start;
}
.chead {
  font-size: 11px;
  letter-spacing: 0.1em;
}
.dl {
  display: block;
  color: inherit;
  text-decoration: none;
}
.dl:hover {
  background: var(--color-term-accent);
  color: var(--color-on-sel);
  text-shadow: none;
}
.dl:hover .d {
  color: inherit;
}
.inp {
  position: absolute;
  left: 20px;
  right: 20px;
  bottom: 14px;
  display: flex;
  gap: 10px;
}
.inp input {
  flex: 1;
  min-width: 0;
  padding: 0;
  background: none;
  border: 0;
  outline: none;
  color: inherit;
  font: inherit;
  text-shadow: inherit;
  caret-color: transparent;
}
/* the block cursor is its focus */
.inp input:focus-visible {
  outline: none;
  box-shadow: none;
}
.cur {
  display: inline-block;
  width: 9px;
  height: 17px;
  margin-top: 2px;
  background: var(--color-term-accent);
  box-shadow: 0 0 8px var(--color-term-accent);
  animation: blink 1.06s steps(1) infinite;
}
.hud {
  position: absolute;
  z-index: 2;
  left: 14px;
  right: 14px;
  top: 10px;
  display: flex;
  justify-content: space-between;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.1em;
}
.hud.bot {
  top: auto;
  bottom: 12px;
}
.rec {
  color: var(--color-danger);
}
.rec::before {
  content: '● ';
  animation: blink 1s steps(1) infinite;
}
.cam {
  position: absolute;
  inset: 0;
  background: center / cover;
  filter: grayscale(1) contrast(1.35) brightness(0.8);
}
.tint {
  position: absolute;
  inset: 0;
  background: var(--color-term);
  mix-blend-mode: multiply;
  opacity: 0.9;
}
.box {
  position: absolute;
  border: 1px solid rgba(236, 228, 207, 0.8);
}
.box.y {
  border: 0;
}
.box.y::before {
  content: '';
  position: absolute;
  inset: 0;
  --m: var(--mark);
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / 10px 2px,
    linear-gradient(var(--m), var(--m)) 0 0 / 2px 10px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 10px 2px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 2px 10px,
    linear-gradient(var(--m), var(--m)) 0 100% / 10px 2px,
    linear-gradient(var(--m), var(--m)) 0 100% / 2px 10px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 10px 2px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 2px 10px;
  background-repeat: no-repeat;
}
.box b {
  position: absolute;
  left: -1px;
  bottom: calc(100% + 2px);
  padding: 1px 5px;
  font: 500 10px/12px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  background: var(--color-term-text);
  color: var(--color-term);
  text-shadow: none;
}
.box.y b {
  background: var(--mark);
  color: var(--color-on-sel);
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.msg {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 0 24px;
  text-align: center;
  font: 500 15px/24px var(--font-mono);
  letter-spacing: 0.12em;
  opacity: 0;
  transition: opacity 60ms;
}
.msg.on {
  opacity: 0.9;
}
/* power: the picture folds to a line, then a dot */
.glass.off .pic {
  animation: off 520ms cubic-bezier(0.6, 0, 0.9, 0.4) forwards;
}
.glass.on .pic {
  animation: on 420ms cubic-bezier(0.2, 0.9, 0.3, 1);
}
.glass.dead .pic {
  transform: scale(0);
}
@keyframes off {
  0% {
    transform: scale(1, 1);
    filter: brightness(1);
  }
  45% {
    transform: scale(1, 0.006);
    filter: brightness(3);
  }
  80% {
    transform: scale(0.02, 0.006);
    filter: brightness(4);
  }
  100% {
    transform: scale(0, 0);
    filter: brightness(0);
  }
}
@keyframes on {
  0% {
    transform: scale(0.02, 0.006);
    filter: brightness(4);
  }
  40% {
    transform: scale(1, 0.006);
    filter: brightness(3);
  }
  100% {
    transform: scale(1, 1);
    filter: brightness(1);
  }
}
.glass.degauss .pic {
  animation: degauss 760ms ease-out;
}
@keyframes degauss {
  0% {
    filter: hue-rotate(0) saturate(1);
    transform: skewX(0) scale(1);
  }
  15% {
    filter: hue-rotate(140deg) saturate(4);
    transform: skewX(4deg) scale(1.03);
  }
  35% {
    filter: hue-rotate(-90deg) saturate(3);
    transform: skewX(-3deg) scale(0.99);
  }
  60% {
    filter: hue-rotate(40deg) saturate(2);
    transform: skewX(1.5deg);
  }
  100% {
    filter: none;
    transform: none;
  }
}

.panel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 0 4px;
}
.name {
  font: 600 11px/1 var(--font-mono);
  letter-spacing: 0.2em;
  color: var(--case-ink);
  text-shadow: 0 1px var(--case-hi);
  white-space: nowrap;
}
.name i {
  font-style: normal;
  font-weight: 400;
  letter-spacing: 0.08em;
  opacity: 0.8;
}
/* one row on a desk: the maker's name without the model, no CH label (each channel button says its name) */
.name i,
.panel > .name:not(:first-child) {
  display: none;
}
.panel .seg > * {
  padding: 0 9px;
  font-family: var(--font-mono);
}
.knob {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  touch-action: none;
}
.dial {
  --a: 0deg;
  position: relative;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, var(--face-hover-a), var(--face-b) 55%, var(--color-fill-strong));
  border: 1px solid var(--edge-k);
  box-shadow:
    0 2px 0 var(--edge-lo),
    inset 1px 1px var(--edge-hi),
    inset -1px -2px var(--case-lo);
  transform: rotate(var(--a));
  cursor: grab;
}
.dial::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 3px;
  width: 2px;
  height: 11px;
  margin-left: -1px;
  background: var(--color-text);
}
.dial:hover,
.dial:focus-visible {
  outline: none;
  box-shadow:
    0 2px 0 var(--edge-lo),
    0 0 0 2px var(--color-sel),
    0 0 0 4px var(--mark-key);
}
.knob > span:last-child {
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.12em;
  color: var(--case-ink);
  white-space: nowrap;
}
.led {
  width: 8px;
  height: 8px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
}
.led.on {
  background: var(--color-term-ok);
}
.pwr {
  min-width: 36px;
  height: 24px;
  border: 1px solid var(--edge-k);
  background: linear-gradient(var(--face-a), var(--face-b));
  box-shadow: var(--raise);
  font: 600 11px/1 var(--font-mono);
  color: var(--color-text);
  cursor: pointer;
}
.pwr:hover {
  background: linear-gradient(var(--face-hover-a), var(--face-hover-b));
}
.pwr:active,
.pwr.down {
  box-shadow: var(--press);
  background: var(--face-press);
}
/* the whole screen: no case, no knobs, the glass edge to edge, the type at reading size */
.crt.full {
  position: fixed;
  inset: 0;
  z-index: 1100;
  padding: 0;
  background: #050505;
  border: 0;
  box-shadow: none;
}
.full .bezel {
  height: 100%;
  padding: 0;
  background: none;
  border: 0;
  box-shadow: none;
}
.full .glass {
  height: 100%;
  border-radius: 0;
}
.full .panel {
  display: none;
}
.full .in {
  padding: 12vh 8vw;
  font-size: clamp(14px, 1.7vw, 20px);
  line-height: 1.8;
  letter-spacing: 0.06em;
}
.full .ln {
  min-height: 1.8em;
}
.full .scroll {
  inset: 12vh 8vw calc(12vh + 3em);
}
.full .scroll.top {
  inset: calc(12vh + 3em) 8vw 12vh;
}
.full .inp {
  left: 8vw;
  right: 8vw;
  bottom: 12vh;
}
.full .cur {
  width: 0.6em;
  height: 1.1em;
}
.esc {
  position: absolute;
  right: 20px;
  bottom: 16px;
  z-index: 5;
  min-width: 44px;
  height: 32px;
  padding: 0 10px;
  font: 500 12px/1 var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-term-dim);
  background: none;
  border: 1px solid var(--color-term-edge);
  cursor: pointer;
}
.esc:hover {
  color: var(--color-term-text);
}
.esc:focus-visible {
  outline: 2px solid var(--mark);
  outline-offset: 2px;
}
@media (max-width: 640px) {
  .crt {
    padding: 10px 10px 8px;
  }
  .bezel {
    padding: 8px;
  }
  .in {
    font-size: 12px;
    line-height: 18px;
    padding: 12px 14px;
  }
  .scroll {
    inset: 12px 14px 40px;
  }
  .inp {
    left: 14px;
    right: 14px;
    bottom: 12px;
  }
  /* two rows: knobs, then Degauss and power on the right; the channels underneath */
  .name:first-child,
  .grow {
    display: none;
  }
  .panel > .btn {
    margin-left: auto;
  }
  .panel::before {
    content: '';
    order: 1;
    width: 100%;
    margin-bottom: -10px;
  }
  .panel > .name,
  .panel > .seg {
    order: 2;
  }
  .panel > .name:not(:first-child) {
    display: inline;
  }
  .panel .seg > *,
  .panel .btn,
  .pwr {
    min-width: 44px;
    height: 44px;
  }
  .dial {
    width: 44px;
    height: 44px;
  }
  .crt.full {
    padding: 0;
  }
  .full .bezel {
    padding: 0;
  }
  .full .in {
    font-size: 14px;
  }
  .esc {
    height: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .in,
  .cur,
  .rec::before {
    animation: none !important;
  }
}
</style>
