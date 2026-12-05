<script setup lang="ts">
import type { MachineRecord, Pick } from '~/logics/machine'
import { CLASSES, crtFocus, god, iconFor, jstDay, machineRecords, machineView, notice, PAGES, paletteOpen, pickNext, recordNo, reducedMotion, ring, samaritan, samaritanOn, say, terminalOpen, toggleMachineView, useVisitor, wipeVisitor } from '~/logics/machine'

// Everything the window does besides showing pages: ⌘K, the follow frame, its own terminal, the simulations,
// Samaritan, the payphone, the midnight wipe, god mode, M. Client only.
const router = useRouter()
const route = useRoute()
const records = machineRecords(router.getRoutes())
const { no, cls, level, read } = useVisitor()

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
const narrow = useMediaQuery('(max-width: 720px)')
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
const sim = ref<{ lit: Set<number>, pick: Pick, cur: MachineRecord, k: number, n: number, done: boolean } | null>(null)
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
  return `Visitor ${no.value}, classified ${cls.value.toLowerCase()}.\nFinish three records and you become relevant; a whole series, or three days back, and you are an asset. You have finished ${read.value.length}.\nThis number lives only in your browser.`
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
    terminalOpen.value = true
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
      return go(sim.value.pick.record)
    run(items.value[sel.value])
  }
  else if (e.key === 'Escape') {
    close()
  }
}

// ---- random: it runs its simulations over the unread records, best guesses first, and lands on pickNext() ----
const RUNS = 4096
function simulate() {
  const pick = pickNext(records)
  if (!pick) {
    out.value = 'You have read every record. Nothing left to predict.'
    return
  }
  const index = new Map(records.map((r, i) => [r.path, i]))
  // the run looks at the likeliest records more often, the way its odds do
  const pool = pick.ranked.slice(0, 40)
  const state = reactive({
    lit: new Set<number>(),
    pick,
    cur: pool[0],
    k: index.get(pick.record.path) ?? -1,
    n: 0,
    done: false,
  })
  sim.value = state
  const steps = reducedMotion()
    ? 1
    : 24
  let i = 0
  const tick = () => {
    i++
    const at = pool.slice(0, Math.max(1, Math.ceil(pool.length * (1 - i / steps))))
    state.cur = at[i % at.length]
    state.lit = new Set(at.map(r => index.get(r.path) ?? -1))
    state.n = Math.round(RUNS * i / steps)
    if (i < steps) {
      setTimeout(tick, 60)
    }
    else {
      state.cur = pick.record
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
  if (e.key === 'Escape' && terminalOpen.value) {
    terminalOpen.value = false
    return
  }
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

// ---- the payphone: 90 seconds without a move, line 4 rings (if nothing else has reached out this visit) ----
const { idle } = useIdle(90_000)
watch(idle, (v) => {
  if (v)
    ring(route.path)
})
watch(() => route.path, (p) => {
  if (p === '/' && notice.value?.to === '/')
    notice.value = null
})

// ---- the classification: told once, when it moves up ----
const told = useLocalStorage('machine.told', 0)
watch(level, (v) => {
  if (v > told.value) {
    told.value = v
    say(`VISITOR ${no.value} RECLASSIFIED · ${CLASSES[v]}`, 12000)
  }
})

// ---- midnight in Tokyo: its memory compresses; the number goes, the reading and the class stay ----
let day = jstDay()
useIntervalFn(() => {
  const now = jstDay()
  if (now === day)
    return
  day = now
  say('00:00 JST · MEMORY COMPRESSING', 4000)
  setTimeout(() => {
    wipeVisitor()
    const n = read.value.length
    say(n
      ? `COMPRESSED. YOUR NUMBER IS GONE; ${n} RECORDS AND ${cls.value} KEPT.`
      : 'COMPRESSED. I DON\'T REMEMBER YOU.', 10000)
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

// ---- the follow frame: four yellow corners slide to whatever the pointer or Tab is on, and close in while it is
// pressed. Marked things (data-lock) and the page's controls take it ----
const LOCKS = '[data-lock], main :is(.btn, .seg > *, .chk, a.tr)'
const frame = ref<HTMLElement>()
const frameLabel = ref('')
const frameOn = ref(false)
let framed: Element | null = null
function place(t: Element, pad = 4) {
  const f = frame.value
  if (!f)
    return
  const r = t.getBoundingClientRect()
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
  const t = (e.target as Element | null)?.closest?.(LOCKS)
  if (t && t !== framed)
    place(t)
  else if (!t && framed)
    unframe()
})
useEventListener(document, 'focusin', (e: FocusEvent) => {
  const t = (e.target as Element | null)?.closest?.(LOCKS)
  if (t)
    place(t)
  else
    unframe()
})
useEventListener(document, 'pointerdown', (e: PointerEvent) => {
  if (framed && framed.contains(e.target as Node))
    place(framed, 1)
})
useEventListener(document, 'pointerup', () => framed && place(framed))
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
        <span>Find</span><span class="meta">pseudoyu.com</span><span class="grow" /><span class="meta">{{ records.length }} records</span>
      </div>
      <label class="in">
        <span class="p">&gt;#</span>
        <input ref="input" v-model="q" :placeholder="narrow ? 'Search, or type help' : 'Search records, go to a page, or type help'" aria-label="Search" @keydown="onKey">
      </label>
      <div v-if="sim" class="sim">
        <div class="sub">
          {{ sim.done ? 'Ran' : 'Running' }} {{ RUNS.toLocaleString('en-US') }} simulations · {{ sim.pick.ranked.length }} unread
        </div>
        <div class="count">
          {{ sim.n.toLocaleString('en-US') }} <span class="no" :class="{ k: sim.done }">{{ recordNo(sim.cur.no) }}</span>
        </div>
        <div class="cells" aria-hidden="true">
          <i v-for="(_, i) in records" :key="i" :class="{ x: sim.lit.has(i), k: sim.done && i === sim.k }" />
        </div>
        <button v-if="sim.done" class="pick" @click="go(sim.pick.record)">
          <span class="sub">P(finish) <b>{{ sim.pick.p.toFixed(2) }}</b> · {{ sim.pick.reason }} · ↵ to open</span>
          <span class="t">{{ sim.pick.record.title }}</span>
        </button>
      </div>
      <ul v-else class="list">
        <li v-for="(r, i) in items" :key="r.kind + r.t + r.d" :class="{ on: i === sel }" @mouseenter="sel = i" @click="run(r)">
          <img class="ico" :src="iconFor(r.kind === 'page' ? r.d : r.kind === 'post' ? 'record' : 'command')" alt="" width="16" height="16">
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

  <!-- can you hear me?: the home CRT answers if it is there; any other page mounts one, already full -->
  <MachineCrt v-if="terminalOpen && !crtFocus" full />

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
  margin: 0;
  box-shadow:
    var(--raise),
    3px 3px 0 var(--edge-k);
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
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 0 12px;
  white-space: nowrap;
  cursor: pointer;
  font: var(--type-data);
}
li .t {
  margin-right: 4px;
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
  border: 1px solid var(--edge-k);
}
.count {
  display: flex;
  justify-content: space-between;
  font: 500 32px/40px var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.count .no {
  color: var(--color-term-dim);
}
.count .no.k,
.pick b {
  color: var(--color-term-accent);
  font-weight: 500;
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
  background: var(--color-term-accent);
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
@media (max-width: 720px) {
  .pal-wrap {
    padding-top: 56px;
  }
  .in {
    height: 44px;
  }
  li {
    min-height: 44px;
  }
}
</style>
