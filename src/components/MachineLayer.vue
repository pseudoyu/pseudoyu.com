<script setup lang="ts">
import type { MachineRecord } from '~/logics/machine'
import { analysis, crtFocus, god, machineRecords, machineView, notice, PAGES, paletteOpen, samaritan, samaritanOn, say, terminalOpen, toggleMachineView, useVisitor, wipeVisitor } from '~/logics/machine'

// Everything the window does besides showing pages: ⌘K, the follow frame, its own terminal, the simulations,
// Samaritan, the payphone, the midnight wipe, god mode, M. Client only.
const router = useRouter()
const route = useRoute()
const records = machineRecords(router.getRoutes())
const { no, cls, read } = useVisitor()

const COMMANDS = [
  'help',
  'ls',
  'whoami',
  'random',
  'god',
  'samaritan',
  'can you hear me?',
]

interface Item { t: string, d: string, kind: 'page' | 'post' | 'cmd', to?: string }

const q = ref('')
const sel = ref(0)
const out = ref('')
const input = ref<HTMLInputElement>()

const items = computed<Item[]>(() => {
  const s = q.value.trim().toLowerCase()
  const pages: Item[] = PAGES.map(([t, to]) => ({ t, d: to, kind: 'page', to }))
  const posts: Item[] = records.map(r => ({
    t: r.title,
    d: r.date.slice(0, 10),
    kind: 'post',
    to: r.path,
  }))
  if (!s) {
    return [
      ...pages.slice(0, 5),
      ...posts.slice(0, 5),
    ]
  }
  const cmds: Item[] = COMMANDS.filter(c => c.startsWith(s)).map(t => ({ t, d: 'command', kind: 'cmd' }))
  return [
    ...cmds,
    ...[
      ...pages,
      ...posts,
    ].filter(x => x.t.toLowerCase().includes(s) || x.to?.toLowerCase().includes(s)),
  ].slice(0, 9)
})
const sim = ref<{ lit: Set<number>, pick: MachineRecord, k: number, n: number, done: boolean } | null>(null)
watch(q, () => {
  sel.value = 0
  out.value = ''
  sim.value = null
})

function open() {
  q.value = ''
  out.value = ''
  sim.value = null
  sel.value = 0
  paletteOpen.value = true
}
function close() {
  paletteOpen.value = false
}
watch(paletteOpen, (v) => {
  if (v)
    nextTick(() => input.value?.focus())
})

const stats = analysis(records)
function help() {
  return [
    'ls                every section',
    'whoami            your number here',
    'random            let it pick a record for you',
    'god               see where every link goes (or hold G)',
    'M                 its view',
    'can you hear me?  …',
    'samaritan         don\'t',
  ].join('\n')
}
function whoami() {
  return `Visitor ${no.value}, classified ${cls.value.toLowerCase()}.\nFinish three records and you become relevant. You have finished ${read.value.length}.\nThis number lives only in your browser.`
}

function run(item?: Item) {
  const typed = q.value.trim().toLowerCase()
  const cmd = COMMANDS.includes(typed)
    ? typed
    : item?.kind === 'cmd'
      ? item.t
      : ''
  if (!cmd) {
    if (item?.to) {
      close()
      router.push(item.to)
    }
    return
  }
  if (cmd === 'help') {
    out.value = help()
  }
  else if (cmd === 'ls') {
    out.value = PAGES.map(([, to]) => `${to.slice(1)}/`).join('   ')
  }
  else if (cmd === 'whoami') {
    out.value = whoami()
  }
  else if (cmd === 'random') {
    simulate()
  }
  else if (cmd === 'god') {
    close()
    god(true)
    setTimeout(god, 2600, false)
  }
  else if (cmd === 'samaritan') {
    close()
    samaritan()
  }
  else if (cmd === 'can you hear me?') {
    close()
    hear()
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    sel.value = Math.min(items.value.length - 1, sel.value + 1)
    e.preventDefault()
  }
  else if (e.key === 'ArrowUp') {
    sel.value = Math.max(0, sel.value - 1)
    e.preventDefault()
  }
  else if (e.key === 'Enter') {
    if (sim.value?.done)
      return go(sim.value.pick)
    run(items.value[sel.value])
  }
  else if (e.key === 'Escape') {
    close()
  }
}

// ---- random: one cell per record, it runs the simulations and keeps one ----
function simulate() {
  const k = Math.floor(Math.random() * records.length)
  const state = reactive({
    lit: new Set<number>(),
    pick: records[k],
    k,
    n: 0,
    done: false,
  })
  sim.value = state
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const steps = reduce ? 1 : 18
  let i = 0
  const tick = () => {
    i++
    state.lit = new Set(Array.from({ length: 24 }, () => Math.floor(Math.random() * records.length)))
    state.n = Math.round(833333 * i / steps)
    if (i < steps) {
      setTimeout(tick, 60)
    }
    else {
      state.lit = new Set()
      state.done = true
    }
  }
  tick()
}
function go(r: MachineRecord) {
  close()
  router.push(r.path)
}

// ---- can you hear me?: its own terminal, white capitals on black, typed ----
const termLines = ref<string[]>([])
let termTimer: ReturnType<typeof setTimeout> | undefined
function hear() {
  const lines = [
    'CAN YOU HEAR ME?',
    '',
    `VISITOR ${no.value}.`,
    `CLASSIFICATION: ${cls.value}.`,
    '',
    'I KEEP EVERY RECORD PSEUDOYU WRITES.',
    `${stats.total} SINCE ${stats.first}.`,
    stats.sinceWeekly != null
      ? `THE LAST WEEKLY REVIEW WAS ${stats.sinceWeekly} DAYS AGO.`
      : '',
    '',
    'YOU ARE BEING WATCHED.',
  ]
  terminalOpen.value = true
  termLines.value = ['']
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) {
    termLines.value = lines
    return
  }
  let li = 0
  let ci = 0
  const type = () => {
    if (!terminalOpen.value)
      return
    const line = lines[li]
    if (ci <= line.length) {
      termLines.value[li] = line.slice(0, ci++)
      termTimer = setTimeout(type, 28)
    }
    else if (++li < lines.length) {
      ci = 0
      termLines.value.push('')
      termTimer = setTimeout(type, line ? 260 : 120)
    }
  }
  type()
}
function closeTerminal() {
  clearTimeout(termTimer)
  terminalOpen.value = false
}

// ---- keys: ⌘K, M, hold G, Esc ----
function typing(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}
useEventListener('keydown', (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    // on the home page the CRT takes the keyboard, if it is on screen
    if (paletteOpen.value)
      close()
    else if (!crtFocus.value?.())
      open()
    return
  }
  if (e.key === 'Escape' && terminalOpen.value)
    return closeTerminal()
  if (typing(e) || e.metaKey || e.ctrlKey || e.altKey)
    return
  if (e.key === 'm' || e.key === 'M')
    toggleMachineView()
  else if ((e.key === 'g' || e.key === 'G') && !e.repeat)
    god(true)
})
useEventListener('keyup', (e: KeyboardEvent) => {
  if (e.key === 'g' || e.key === 'G')
    god(false)
})
// the Machine's view lasts one visit; on a new page the links it frames are new too
watch(() => route.path, () => {
  if (machineView.value)
    document.documentElement.classList.add('mv')
})

// ---- the payphone: 90 seconds without a move, line 4 rings ----
const { idle } = useIdle(90_000)
watch(idle, (v) => {
  if (v && route.path !== '/chat')
    say('LINE 4 · RINGING', 0, '/chat')
})
watch(() => route.path, (p) => {
  if (p === '/chat' && notice.value?.to === '/chat')
    notice.value = null
})

// ---- midnight: the memory wipe ----
let day = new Date().toDateString()
useIntervalFn(() => {
  const now = new Date().toDateString()
  if (now === day)
    return
  day = now
  say('MEMORY WIPE', 4000)
  setTimeout(() => {
    wipeVisitor()
    const n = read.value.length
    say(n
      ? `I DON'T REMEMBER YOU. I KEPT THE ${n} RECORDS YOU READ.`
      : 'I DON\'T REMEMBER YOU.', 8000)
  }, 4000)
}, 5000)

// ---- the console, for whoever opens devtools ----
onMounted(() => {
  // eslint-disable-next-line no-console
  console.log(`%c>#%c Hello, visitor ${no.value}. Type machine.help() to see what I can do.`, 'color:#f2e02a;background:#0e0e0d;padding:2px 4px', 'color:inherit');
  (window as any).machine = {
    help: () => help(),
    whoami: () => whoami(),
    samaritan: () => samaritan(),
  }
})

const samLeft = ref(10)
watch(samaritanOn, (on) => {
  if (!on)
    return
  samLeft.value = 10
  const t = setInterval(() => {
    samLeft.value--
    if (samLeft.value <= 0)
      clearInterval(t)
  }, 1000)
})

// ---- the follow frame: four yellow corners slide to whatever the pointer or Tab is on ----
const frame = ref<HTMLElement>()
const frameLabel = ref('')
const frameOn = ref(false)
let framed: Element | null = null
function place(t: Element) {
  const f = frame.value
  if (!f)
    return
  const r = t.getBoundingClientRect()
  const pad = 4
  f.style.transform = `translate(${r.left - pad}px,${r.top - pad}px)`
  f.style.width = `${r.width + pad * 2}px`
  f.style.height = `${r.height + pad * 2}px`
  frameLabel.value = t.getAttribute('data-lock') || ''
  frameOn.value = true
  framed = t
}
function unframe() {
  frameOn.value = false
  framed = null
}
useEventListener(document, 'pointerover', (e: PointerEvent) => {
  const t = (e.target as Element | null)?.closest?.('[data-lock]')
  if (t && t !== framed)
    place(t)
  else if (!t && framed)
    unframe()
})
useEventListener(document, 'focusin', (e: FocusEvent) => {
  const t = (e.target as Element | null)?.closest?.('[data-lock]')
  if (t)
    place(t)
  else
    unframe()
})
useEventListener(window, 'scroll', () => {
  if (framed && framed.isConnected)
    place(framed)
  else if (framed)
    unframe()
}, { passive: true })
watch(() => route.path, unframe)
</script>

<template>
  <div ref="frame" class="lockf" :class="{ on: frameOn }" aria-hidden="true">
    <b>{{ frameLabel }}</b>
  </div>

  <div v-if="paletteOpen" class="pal-wrap" @click.self="close">
    <div class="pal win" role="dialog" aria-label="Search and commands">
      <div class="wbar">
        <span class="box" /><span>Find — pseudoyu.com</span><span class="grow" /><span class="meta">{{ records.length }} records</span>
      </div>
      <label class="in">
        <span class="p">&gt;#</span>
        <input ref="input" v-model="q" placeholder="Search records, go to a page, or type help" aria-label="Search" @keydown="onKey">
      </label>
      <div v-if="sim" class="sim">
        <div class="count">
          {{ sim.n.toLocaleString('en-US') }}
        </div>
        <div class="sub">
          simulations · {{ records.length }} records · one is kept
        </div>
        <div class="cells" aria-hidden="true">
          <i v-for="(_, i) in records" :key="i" :class="{ x: sim.lit.has(i), k: sim.done && i === sim.k }" />
        </div>
        <button v-if="sim.done" class="pick" @click="go(sim.pick)">
          <span class="sub">Picked · {{ (100 / records.length).toFixed(2) }}% chance · ↵ to open</span>
          <span class="t">{{ sim.pick.title }}</span>
        </button>
      </div>
      <ul v-else class="list">
        <li v-for="(r, i) in items" :key="r.kind + r.t + r.d" :class="{ on: i === sel }" @mouseenter="sel = i" @click="run(r)">
          <span class="t">{{ r.t }}</span><span class="d">{{ r.d }}</span>
        </li>
        <li v-if="!items.length">
          <span class="d">No such record.</span>
        </li>
      </ul>
      <div v-if="out" class="out">
        {{ out }}
      </div>
      <div class="ft">
        <span><span class="kbd">↑↓</span> choose</span><span><span class="kbd">↵</span> open</span><span><span class="kbd">esc</span> close</span>
      </div>
    </div>
  </div>

  <div v-if="terminalOpen" class="mterm" role="dialog" aria-label="Its terminal" @click="closeTerminal">
    <div class="lines">
      <div v-for="(l, i) in termLines" :key="i" :class="{ gap: !l }">
        {{ l }}<span v-if="i === termLines.length - 1" class="cur" />
      </div>
    </div>
    <div class="esc">
      esc
    </div>
  </div>

  <div v-if="samaritanOn" class="sam-bar" role="status">
    <i class="tri" />SAMARITAN<span class="r">IN CONTROL · VISITOR {{ no }} FLAGGED</span><span class="cd">{{ String(samLeft).padStart(2, '0') }}</span>
  </div>
</template>

<style scoped>
.pal-wrap {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 14vh 12px 0;
  background: rgba(5, 5, 5, 0.5);
}
.pal {
  width: min(620px, 100%);
}
.in {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  margin: 6px 6px 0;
  padding: 0 10px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
  font: 400 14px/20px var(--font-mono);
}
.in .p {
  padding: 0 5px;
  background: var(--color-title);
  color: var(--color-title-text);
  font-weight: 600;
}
input {
  flex: 1;
  min-width: 0;
  background: none;
  border: 0;
  outline: none;
  color: var(--color-text);
  font: inherit;
}
input::placeholder {
  color: var(--color-text-muted);
}
.list {
  max-height: 340px;
  overflow: auto;
  margin: 6px;
  padding: 1px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
li {
  display: flex;
  gap: 12px;
  padding: 5px 10px;
  white-space: nowrap;
  cursor: pointer;
  font: 400 14px/20px var(--font-body);
}
li .t {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
li .d {
  font: 400 12px/20px var(--font-mono);
  color: var(--color-text-muted);
}
li.on {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
li.on .d {
  color: inherit;
}
.out {
  margin: 0 6px 6px;
  padding: 8px 10px;
  white-space: pre-wrap;
  font: 400 13px/20px var(--font-mono);
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
}
.ft {
  display: flex;
  gap: 14px;
  align-items: center;
  height: 30px;
  padding: 0 8px 4px;
  font: 400 12px/1 var(--font-body);
  color: var(--color-text-secondary);
}
.sim {
  margin: 6px;
  padding: 14px;
  background: var(--color-term);
  color: var(--color-term-text);
  border: 1px solid #000;
  box-shadow: inset 0 0 24px rgba(0, 0, 0, 0.6);
  text-shadow: 0 0 6px rgba(236, 228, 207, 0.45);
}
.count {
  font: 500 32px/40px var(--font-mono);
}
.sub {
  font: 400 12px/18px var(--font-mono);
  color: var(--color-term-dim);
}
.cells {
  margin-top: 14px;
  display: grid;
  grid-template-columns: repeat(30, 1fr);
  gap: 3px;
}
.cells i {
  aspect-ratio: 1;
  background: rgba(236, 228, 207, 0.14);
}
.cells i.x {
  background: rgba(236, 228, 207, 0.5);
}
.cells i.k {
  background: #f2e02a;
  box-shadow: 0 0 8px rgba(242, 224, 42, 0.7);
}
.pick {
  width: 100%;
  margin-top: 14px;
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  color: inherit;
  background: none;
  border-top: 1px solid var(--color-term-edge);
  cursor: pointer;
}
.pick .t {
  font: 400 16px/26px var(--font-body);
}

.mterm {
  position: fixed;
  inset: 0;
  z-index: 1100;
  padding: 12vh 8vw;
  background: #050505;
  color: #f4f4f2;
  font: 500 clamp(14px, 2vw, 20px) / 1.9 var(--font-mono);
  letter-spacing: 0.06em;
  text-shadow:
    0 0 7px rgba(244, 244, 242, 0.45),
    0 0 1.5px rgba(244, 244, 242, 0.4);
  cursor: pointer;
}
.mterm::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: repeating-linear-gradient(180deg, transparent 0 2px, rgba(0, 0, 0, 0.3) 2px 3px);
}
.mterm .gap {
  height: 1em;
}
.cur {
  display: inline-block;
  width: 0.6em;
  height: 1.1em;
  margin-left: 0.3em;
  vertical-align: -0.2em;
  background: #f4f4f2;
  animation: blink 1.06s steps(1) infinite;
}
.esc {
  position: absolute;
  right: 24px;
  bottom: 20px;
  font-size: 12px;
  color: #8b8b88;
  text-shadow: none;
}

.sam-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1050;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 44px;
  padding: 0 24px;
  background: var(--color-title);
  color: var(--color-title-text);
  border-top: 1px solid var(--color-sel);
  font: 600 12px/1 var(--font-mono);
  letter-spacing: 0.14em;
}
.tri {
  width: 0;
  height: 0;
  border-left: 7px solid transparent;
  border-right: 7px solid transparent;
  border-top: 12px solid var(--color-sel);
}
.sam-bar .r {
  color: var(--color-sel);
  letter-spacing: 0.06em;
}
.sam-bar .cd {
  margin-left: auto;
  font-size: 20px;
  color: var(--color-sel);
}
@media (prefers-reduced-motion: reduce) {
  .cur {
    animation: none;
  }
}
</style>
