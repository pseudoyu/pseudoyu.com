<script setup lang="ts">
import type { MachineRecord } from '~/logics/machine'
import { crtFocus, cst, dailyText, god, machineRecords, onCrt, PAGES, recordNo, reducedMotion, samaritan, toggleMachineView, useDaily, useVisitor } from '~/logics/machine'

// The one glowing thing on the site: a beige CRT with a terminal, three more channels, two knobs,
// degauss and power. Everything it shows is real: the archive, the Daily channel, the house.
const props = withDefaults(defineProps<{ h?: number }>(), { h: 290 })

const router = useRouter()
const records = machineRecords(router.getRoutes())
const { no, cls, read, relevant } = useVisitor()
const daily = useDaily()

const root = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const visible = useElementVisibility(root)
const reduce = ref(false)

// ---- the picture ----
const ch = ref(1)
const on = ref(true)
const powerAnim = ref<'' | 'off' | 'on'>('')
const dead = ref(false)
const degaussing = ref(false)
const bright = ref(0.5)
const vhold = ref(0)
const rolling = computed(() => Math.abs(vhold.value) >= 0.08 && !reduce.value)

// ---- the terminal: one line types at a time, a new reply waits for the one still typing ----
interface Line { t: string, c?: string, p?: boolean, bar?: string }
const lines = ref<Line[]>([])
const hist: string[] = []
let hi = -1
const cmd = ref('')
const timers = new Set<ReturnType<typeof setTimeout>>()
const queue: ((next: () => void) => void)[] = []
let busy = false
let pending: MachineRecord | null = null

function later(fn: () => void, ms: number) {
  const t = setTimeout(() => {
    timers.delete(t)
    fn()
  }, ms)
  timers.add(t)
}
function stopAll() {
  timers.forEach(clearTimeout)
  timers.clear()
  queue.length = 0
  busy = false
}
function pump() {
  const job = queue.shift()
  if (!job) {
    busy = false
    return
  }
  busy = true
  job(pump)
}
function enqueue(job: (next: () => void) => void) {
  queue.push(job)
  if (!busy)
    pump()
}
function push(l: Line) {
  lines.value.push(l)
  if (lines.value.length > 40)
    lines.value.shift()
  return lines.value[lines.value.length - 1]
}
function say(t: string, c?: string) {
  enqueue((next) => {
    push({ t, c })
    next()
  })
}
function echo(q: string) {
  enqueue((next) => {
    push({ t: q, p: true })
    next()
  })
}
function type(ls: string[], c?: string, done?: () => void) {
  enqueue((next) => {
    let i = 0
    const nextLine = () => {
      if (i >= ls.length) {
        done?.()
        next()
        return
      }
      const full = ls[i++]
      const l = push({ t: '', c })
      if (reduce.value) {
        l.t = full
        later(nextLine, 0)
        return
      }
      let k = 0
      const step = () => {
        k++
        l.t = full.slice(0, k)
        if (k < full.length)
          later(step, 16)
        else
          later(nextLine, 110)
      }
      step()
    }
    nextLine()
  })
}

const CMDS = [
  'help',
  'ls',
  'cd',
  'whoami',
  'cat',
  'random',
  'daily',
  'cam',
  'date',
  'clear',
  'god',
  'samaritan',
  'can you hear me?',
  'sudo',
  'exit',
]

function open(r: MachineRecord) {
  type([`OPENING ${recordNo(r.no)} · ${r.date.slice(0, 10)}`], 'ok', () => router.push(r.path))
}
function run(q: string) {
  const s = q.trim()
  const l = s.toLowerCase()
  if (!s && pending) {
    const r = pending
    pending = null
    echo('')
    return open(r)
  }
  echo(s)
  if (!s)
    return
  pending = null
  if (l === 'help') {
    type([
      'ls          every section',
      'cd <name>   go there',
      'whoami      your number here',
      'cat <word>  open a record',
      'random      let it pick one for you',
      'daily, cam  channels 2 and 3',
      'god         see where every link goes (or hold G)',
      'm           its view',
      'samaritan   don\'t',
    ], 'd')
  }
  else if (l === 'ls') {
    say(PAGES.map(([, to]) => `${to.slice(1)}/`).join('  '))
  }
  else if (l === 'cd' || l.startsWith('cd ')) {
    const k = l.slice(2).trim().replace(/^\/|\/$/g, '')
    if (!k || k === '~' || k === '..')
      return say('YOU ARE HOME.', 'd')
    const hit = PAGES.find(([name, to]) => to.slice(1).startsWith(k) || name.toLowerCase().startsWith(k))
    if (hit)
      type([`→ ${hit[1]}`], 'ok', () => router.push(hit[1]))
    else
      say(`NO SUCH SECTION: ${k}. TRY ls.`, 'd')
  }
  else if (l === 'whoami') {
    type([
      `VISITOR ${no.value}. CLASSIFIED ${cls.value}.`,
      `FINISH THREE RECORDS AND YOU BECOME RELEVANT. YOU HAVE FINISHED ${read.value.length}.`,
      'THIS NUMBER LIVES ONLY IN YOUR BROWSER.',
    ])
  }
  else if (l.startsWith('cat ')) {
    const k = l.slice(4).trim()
    const hit = records.find(r => r.path.toLowerCase().includes(k) || r.title.toLowerCase().includes(k))
    if (hit) {
      type([`${recordNo(hit.no)} · ${hit.title}`, 'PRESS ENTER TO OPEN IT.'], 'ok')
      pending = hit
    }
    else {
      say('NO SUCH RECORD.', 'd')
    }
  }
  else if (l === 'cat') {
    say('cat what? try: cat rsshub', 'd')
  }
  else if (l === 'random') {
    simulate()
  }
  else if (l === 'daily') {
    setCh(2)
  }
  else if (l === 'cam') {
    setCh(3)
  }
  else if (l === 'date') {
    say(new Date().toString().slice(0, 24))
  }
  else if (l === 'clear') {
    enqueue((next) => {
      lines.value = []
      next()
    })
  }
  else if (l === 'god') {
    god(true)
    setTimeout(god, 2600, false)
    say('EVERY LINK, FOR 2.6 SECONDS.', 'd')
  }
  else if (l === 'm') {
    toggleMachineView()
  }
  else if (l === 'samaritan') {
    samaritan()
  }
  else if (l.replace(/[?？]$/, '') === 'can you hear me') {
    type([
      '',
      'CAN YOU HEAR ME?',
      '',
      `VISITOR ${no.value}.`,
      'I KEEP EVERY RECORD PSEUDOYU WRITES.',
      `${records.length} SINCE ${records[records.length - 1]?.date.slice(0, 4)}.`,
      'YOU ARE BEING WATCHED.',
    ])
  }
  else if (l === 'sudo' || l.startsWith('sudo ')) {
    say('YOU ARE NOT ADMIN.', 'd')
  }
  else if (l === 'exit' || l === 'quit') {
    say('THERE IS NO EXIT. TRY THE POWER BUTTON.', 'd')
  }
  else if (l === 'admin' || l === 'harold') {
    say(`HELLO, ADMIN. JUST KIDDING. VISITOR ${no.value}.`, 'd')
  }
  else {
    say('IRRELEVANT COMMAND. TYPE help.', 'd')
  }
}

function simulate() {
  enqueue((next) => {
    const pick = records[Math.floor(Math.random() * records.length)]
    const steps = reduce.value ? 1 : 16
    let n = 0
    const l = push({ t: '', bar: '' })
    const tick = () => {
      n++
      l.t = `RUNNING SIMULATIONS ${Math.round(833333 * n / steps).toLocaleString('en-US')}`
      l.bar = Array.from({ length: 22 }, () => Math.random() < 0.3
        ? '█'
        : '░').join('')
      if (n < steps) {
        later(tick, 70)
        return
      }
      l.bar = ''
      next()
      type([`PICKED ${recordNo(pick.no)} · ${(100 / records.length).toFixed(2)}% CHANCE`, pick.title, 'PRESS ENTER TO OPEN IT.'], 'ok')
      pending = pick
    }
    tick()
  })
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    const q = cmd.value
    cmd.value = ''
    if (q.trim()) {
      hist.unshift(q)
      hi = -1
    }
    run(q)
  }
  else if (e.key === 'ArrowUp') {
    if (hi < hist.length - 1)
      cmd.value = hist[++hi]
    e.preventDefault()
  }
  else if (e.key === 'ArrowDown') {
    if (hi > 0) {
      cmd.value = hist[--hi]
    }
    else {
      hi = -1
      cmd.value = ''
    }
    e.preventDefault()
  }
  else if (e.key === 'Tab') {
    e.preventDefault()
    const m = CMDS.filter(c => c.startsWith(cmd.value.toLowerCase()))
    if (m.length === 1)
      cmd.value = `${m[0]} `
    else if (m.length)
      say(m.join('   '), 'd')
  }
}

// ---- channel 2: Daily, as it comes in ----
const dailyShown = ref(0)
const dailyRows = computed(() => daily.value.slice(0, 8).reverse().map(p => ({
  id: p.id,
  at: cst(p.datetime),
  t: dailyText(p),
})))
function reveal() {
  if (ch.value !== 2)
    return
  if (dailyShown.value < dailyRows.value.length)
    dailyShown.value++
  later(reveal, reduce.value ? 0 : 420)
}

// ---- channel 3: the house camera ----
const now = useNow({ interval: 1000 })

// ---- channel 4: static, and something in it ----
const canvas = ref<HTMLCanvasElement>()
const ghost = ref('')
const GHOST = ['IF EVEN A SINGLE PERSON REMEMBERS YOU', 'THEN MAYBE YOU NEVER REALLY DIE AT ALL']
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
    lines.value = []
    setCh(1)
    boot()
  }
}
function boot() {
  type([
    'PSEUDOYU MODEL 4 · 640K OK',
    `LOADING ${records.length} RECORDS ......... OK`,
    `VISITOR ${no.value} · ${cls.value}`,
    'TYPE help, OR TURN THE KNOBS.',
  ], 'd')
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

let mountedAt = 0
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
  mountedAt = Date.now()
  boot()
  started = true
  crtFocus.value = focusTerm
  off = onCrt((ls, c) => {
    if (on.value && ch.value === 1)
      type(ls, c)
  })
})
onUnmounted(() => {
  stopAll()
  off?.()
  if (crtFocus.value === focusTerm)
    crtFocus.value = null
})
// three records read: it says so
watch(relevant, (v, was) => {
  if (v && !was && Date.now() - mountedAt > 1500 && on.value && ch.value === 1)
    type([`VISITOR ${no.value} RECLASSIFIED: RELEVANT.`], 'ok')
})

const CH_NAMES = ['TERM', 'DAILY', 'CAM 06', '???']
</script>

<template>
  <div ref="root" class="crt" :style="{ '--glow': (bright * 2).toFixed(2) }">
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
                  <input ref="input" v-model="cmd" aria-label="Talk to it" spellcheck="false" autocomplete="off" autocapitalize="off" @keydown="onKey">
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
                <div class="cam" />
                <div class="tint" />
                <div class="hud">
                  <span>CAM 06 · HEYANPO</span><span class="rec">REC</span>
                </div>
                <span class="box y" style="left:37%;top:52%;width:12%;height:26%"><b>STUDY · LIGHT ON</b></span>
                <span class="box" style="left:50%;top:22%;width:12%;height:24%"><b>BATH</b></span>
                <div class="hud bot">
                  <span>{{ now.toLocaleString('sv-SE').slice(0, 19) }}</span><span>ADMIN: NOT DETECTED</span>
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
  </div>
</template>

<style scoped>
.crt {
  --glow: 1;
  --case-a: #e4dcc8;
  --case-b: #cbc2ab;
  --case-c: #bdb49d;
  --case-hi: #f3eee0;
  --case-lo: #9f967f;
  --case-ink: #4a463d;
  width: 100%;
  padding: 16px 16px 12px;
  background: linear-gradient(170deg, var(--case-a), var(--case-b) 70%, var(--case-c));
  border: 1px solid var(--edge-k);
  box-shadow:
    inset 2px 2px var(--case-hi),
    inset -2px -2px var(--case-lo);
}
:global(html.dark) .crt {
  --case-a: #3a3936;
  --case-b: #262625;
  --case-c: #1c1c1b;
  --case-hi: #4a4946;
  --case-lo: #0b0b0b;
  --case-ink: #b5b5b1;
}
.bezel {
  padding: 14px;
  background: linear-gradient(#34312a, #1f1d19);
  border: 1px solid #0e0e0d;
  box-shadow:
    inset 0 0 0 1px #4a463d,
    inset 0 6px 14px rgba(0, 0, 0, 0.6);
}
.glass {
  position: relative;
  height: var(--glass-h, 290px);
  overflow: hidden;
  border-radius: 18px / 22px;
  background: radial-gradient(120% 130% at 50% 45%, #13265a 0%, var(--color-term) 55%, #060d22 100%);
  box-shadow:
    inset 0 0 0 2px #050505,
    inset 0 0 40px rgba(0, 0, 0, 0.75);
  color: var(--color-term-text);
  filter: brightness(var(--b, 1));
  transition: filter 120ms;
}
:global(html.sam) .glass {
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
  color: #0a0a0a;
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
.inp input:focus-visible {
  outline: none;
}
.cur {
  display: inline-block;
  width: 9px;
  height: 17px;
  margin-top: 2px;
  background: var(--color-term-accent);
  box-shadow: 0 0 8px rgba(242, 224, 42, 0.7);
  animation: blink 1.06s steps(1) infinite;
}
.inp:focus-within .cur {
  box-shadow: 0 0 12px rgba(242, 224, 42, 0.95);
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
  background: url(/house/heyanpo.webp) center / cover;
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
  --m: #f2e02a;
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
  background: rgba(236, 228, 207, 0.9);
  color: #0c1a3d;
  text-shadow: none;
}
.box.y b {
  background: #f2e02a;
  color: #0a0a0a;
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
  gap: 10px 14px;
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
.panel .seg > * {
  height: 22px;
  padding: 0 7px;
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
  background: radial-gradient(circle at 35% 30%, #f0eadb, #c9c0a9 55%, #a1987f);
  border: 1px solid var(--edge-k);
  box-shadow:
    0 2px 0 #8c8471,
    inset 0 -2px 3px rgba(0, 0, 0, 0.18);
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
  background: #1d1b17;
}
.dial:hover,
.dial:focus-visible {
  outline: none;
  box-shadow:
    0 2px 0 #8c8471,
    inset 0 -2px 3px rgba(0, 0, 0, 0.18),
    0 0 0 2px var(--color-sel),
    0 0 0 3px var(--mark-key);
}
.knob > span:last-child {
  font: 500 9px/1 var(--font-mono);
  letter-spacing: 0.12em;
  color: var(--case-ink);
  white-space: nowrap;
}
.led {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #3b4a3e;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.4);
}
.led.on {
  background: var(--color-term-ok);
  box-shadow:
    0 0 6px var(--color-term-ok),
    inset 0 1px 1px rgba(255, 255, 255, 0.4);
}
.pwr {
  width: 30px;
  height: 22px;
  border: 1px solid var(--edge-k);
  background: linear-gradient(var(--face-a), var(--face-b));
  box-shadow: var(--raise);
  font: 600 10px/1 var(--font-mono);
  color: var(--case-ink);
  cursor: pointer;
}
.pwr:active,
.pwr.down {
  box-shadow: var(--press);
  background: var(--face-press);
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
  .name:first-child {
    display: none;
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
