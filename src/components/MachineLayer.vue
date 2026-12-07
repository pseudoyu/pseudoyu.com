<script setup lang="ts">
import { found, openFile } from '~/logics/finds'
import { nextStop } from '~/logics/focus'
import { mayRing, pageOf } from '~/logics/line4'
import { CLASSES, crtFocus, god, iconFor, jstDay, machineRecords, machineView, notice, PAGES, paletteOpen, recordNo, ring, SAM_MS, samaritan, samaritanOn, say, terminalOpen, toCrt, toggleMachineView, useVisitor, wipeVisitor } from '~/logics/machine'
import { blip } from '~/logics/sound'

// the full CRT, only once "can you hear me?" is asked away from the home
const MachineCrt = defineAsyncComponent(() => import('./MachineCrt.vue'))
// the show's ways of looking: the cut between pages, Samaritan's read, the reader tracked (WatchLayer.vue)
const WatchLayer = defineAsyncComponent(() => import('./WatchLayer.vue'))

// Everything the window does besides showing pages: ⌘K, the follow frame, Samaritan, the payphone, the midnight wipe,
// god mode, M. Client only. ⌘K searches; its commands run in the CRT, the only terminal
const router = useRouter()
const route = useRoute()
const records = machineRecords(router.getRoutes())
const { no, number, cls, level, read } = useVisitor()

const COMMANDS = [
  'help',
  'ls',
  'whoami',
  'cat',
  'cd',
  'random',
  'daily',
  'cam',
  'ch',
  'god',
  'samaritan',
  'can you hear me?',
]
/** The ones that take what follows ("cat 12", "cd posts") */
const ARGS = ['cat', 'cd', 'cam', 'ch']
/** The command typed, if it is one; anything else is a search */
function command(typed: string) {
  const t = typed.trim().toLowerCase().replace(/[?？]$/, '')
  return COMMANDS.some(c => t === c.replace('?', '')) || ARGS.some(c => t.startsWith(`${c} `))
    ? typed.trim()
    : ''
}

interface Item { t: string, d: string, kind: 'page' | 'post' | 'cmd' | 'file', to?: string, cmd?: string, no?: string }
/** The visitor's file: what it keeps on them, and the anomalies */
const FILE: Item = { t: 'My file', d: 'anomalies', kind: 'file' }

const q = ref('')
const sel = ref(0)
const narrow = useMediaQuery('(max-width: 720px)')
const input = ref<HTMLInputElement>()

const items = computed<Item[]>(() => {
  const s = q.value.trim().toLowerCase()
  const pages: Item[] = PAGES.map(([t, to]) => ({ t, d: to, kind: 'page', to }))
  // a record keeps its number here as on every list (R-208), and answers to it
  const posts: Item[] = records.map(r => ({
    t: r.title,
    d: r.date.slice(0, 10),
    kind: 'post',
    to: r.path,
    no: recordNo(r.no),
  }))
  if (!s) {
    return [
      ...pages.slice(0, 5),
      FILE,
      ...posts.slice(0, 5),
    ]
  }
  const cmds: Item[] = COMMANDS.filter(c => c.startsWith(s)).map(t => ({ t, d: 'in the CRT', kind: 'cmd' }))
  const hits = [
    ...cmds,
    ...[
      FILE,
      ...pages,
      ...posts,
    ].filter(x => x.t.toLowerCase().includes(s) || x.to?.toLowerCase().includes(s) || !!x.no?.toLowerCase().startsWith(s)),
  ].slice(0, 9)
  // nothing here: the CRT asks the Machine (src/logics/ask.ts)
  return hits.length
    ? hits
    : [
        {
          t: 'ASK THE MACHINE →',
          d: 'in the CRT',
          kind: 'cmd',
          cmd: `ask ${q.value.trim()}`,
        },
      ]
})
watch(q, () => {
  sel.value = 0
})

// whatever had the keyboard when ⌘K or the full CRT opened gets it back when they close without going anywhere
let opener: HTMLElement | null = null
function giveBack() {
  if (opener?.isConnected)
    opener.focus()
  opener = null
}
function open() {
  paletteOpen.value = true
}
function close() {
  paletteOpen.value = false
}
/** Esc, the backdrop or the close button: nothing chosen */
function dismiss() {
  close()
  giveBack()
}
watch(terminalOpen, (v) => {
  if (v)
    opener ??= document.activeElement as HTMLElement | null
  else
    giveBack()
})
// however it opens (⌘K, the strip's ># button, an egg), it starts empty and knows where the keyboard was
watch(paletteOpen, (v) => {
  if (!v)
    return
  q.value = ''
  sel.value = 0
  opener = document.activeElement as HTMLElement | null
  nextTick(() => input.value?.focus())
})
// a dialog: Tab goes round what it holds (the field, and the close button where a thumb gets one), never to the page
const pal = ref<HTMLElement>()
function trap(e: KeyboardEvent) {
  if (e.key === 'Escape')
    return dismiss()
  if (e.key !== 'Tab' || !pal.value)
    return
  e.preventDefault()
  const all = Array.from(pal.value.querySelectorAll<HTMLElement>('input, button')).filter(el => el.offsetParent)
  nextStop(all, document.activeElement as HTMLElement, e.shiftKey)?.focus()
}
// the row chosen by the arrows stays in sight in a list taller than its well (a thumb's rows)
const list = ref<HTMLElement>()
watch(sel, i => nextTick(() => list.value?.children[i]?.scrollIntoView({ block: 'nearest' })))

// what devtools' machine.help() and machine.whoami() print
function help() {
  return [
    'ls                every section',
    'whoami            your number here',
    'random            let it pick a record for you',
    'god               every link, or hold G',
    'M                 its view',
    'can you hear me?  …',
    'samaritan         don\'t',
  ].join('\n')
}
function whoami() {
  return `Visitor ${number.value}, classified ${cls.value.toLowerCase()}.\nFinish three records and you become a person of interest; ten, and you are an asset; break the book cipher and you are an analog interface. You have finished ${read.value.length}.\nThis number lives only in your browser.`
}

// a command goes to the CRT; anything else is a page or a record
function run(item?: Item) {
  if (item?.kind === 'file' && !command(q.value)) {
    close()
    opener = null
    return openFile()
  }
  const cmd = command(q.value) || (item?.kind === 'cmd'
    ? item.cmd ?? item.t
    : '')
  if (cmd) {
    close()
    toCrt(cmd)
    // the full CRT hands the keyboard back when it closes; the home one keeps it
    if (!terminalOpen.value)
      opener = null
  }
  else if (item?.to) {
    close()
    opener = null
    router.push(item.to)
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
    run(items.value[sel.value])
  }
}

// ---- keys: ⌘K, M, hold G, Esc ----
function typing(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}
useEventListener('keydown', (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    // the palette on every page, the home's too: the CRT there is clicked or typed into
    if (paletteOpen.value)
      dismiss()
    else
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

// ---- the payphone: on a page with the phone, once the visitor has clicked or typed on it, 90 seconds without a move
// with the tab in front and line 4 rings (if nothing else has reached out this visit). Back in front the wait starts
// over (useIdle); the tone itself stops off the page or in the background (ringTone) ----
const touched = reactive(new Set<string>())
const touch = () => touched.add(pageOf(route.path))
useEventListener(window, 'pointerdown', touch, { capture: true, passive: true })
useEventListener(window, 'keydown', touch, { capture: true, passive: true })
const { idle } = useIdle(90_000)
const shown = useDocumentVisibility()
watch(() => mayRing(route.path, touched, shown.value === 'visible', idle.value), (v) => {
  if (v)
    ring()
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

// ---- midnight in Tokyo: its memory compresses; the Number goes (a new one from this page and hour), the reading
// and the class stay. Then the screen is blank for the show's rebuild, 1.618 s (2x21), and comes back ----
const REBUILD_MS = 1618
const rebuilding = ref(false)
let day = jstDay()
useIntervalFn(() => {
  const now = jstDay()
  if (now === day)
    return
  day = now
  say('00:00 JST · MEMORY COMPRESSING', 4000)
  found('memory-compression')
  setTimeout(() => {
    wipeVisitor(route.path, records)
    rebuilding.value = true
    setTimeout(() => {
      rebuilding.value = false
      const n = read.value.length
      say(n
        ? `COMPRESSED. YOU ARE ${number.value} NOW; ${n} RECORDS AND ${cls.value} KEPT.`
        : `COMPRESSED. I DON'T REMEMBER YOU. YOU ARE ${number.value} NOW.`, 10000)
    }, REBUILD_MS)
  }, 4000)
}, 5000)

// ---- the console, for whoever opens devtools ----
onMounted(() => {
  // eslint-disable-next-line no-console
  console.log(`%c>#%c Hello, visitor ${number.value}. Type machine.help() to see what I can do.`, 'color:#f2e02a;background:#0e0e0d;padding:2px 4px', 'color:inherit');
  (window as any).machine = {
    help: () => help(),
    whoami: () => whoami(),
    samaritan: () => samaritan(),
  }
})

const samLeft = ref(SAM_MS / 1000)
watch(samaritanOn, (on) => {
  if (!on)
    return
  samLeft.value = SAM_MS / 1000
  const t = setInterval(() => {
    samLeft.value--
    if (samLeft.value <= 0)
      clearInterval(t)
  }, 1000)
})

// ---- the follow frame: four yellow corners slide to whatever the pointer or Tab is on, and close in while it is
// pressed. Marked things (data-lock) and the page's controls take it ----
const LOCKS = '[data-lock], main :is(.btn, .seg > *, a.tr)'
const frame = ref<HTMLElement>()
const frameLabel = ref('')
const labelAt = ref<[number, number] | null>(null)
const frameOn = ref(false)
let framed: Element | null = null
let relabel: MutationObserver | undefined
function place(t: Element, pad = 4, snap = false) {
  const f = frame.value
  if (!f)
    return
  const r = t.getBoundingClientRect()
  // a scroll moves the frame with its target at once; the slide is for moving to another target
  f.classList.toggle('snap', snap)
  f.style.transform = `translate(${r.left - pad}px,${r.top - pad}px)`
  f.style.width = `${r.width + pad * 2}px`
  f.style.height = `${r.height + pad * 2}px`
  frameLabel.value = t.getAttribute('data-lock') || ''
  frameOn.value = true
  if (framed !== t) {
    blip()
    // the thing framed may change its own label while it is held (a fact button counting up): follow it
    relabel?.disconnect()
    relabel?.observe(t, {
      attributes: true,
      attributeFilter: ['data-lock'],
    })
  }
  framed = t
  nextTick(() => labelAt.value = labelSpot(t, r.left - pad, r.top - pad, r.width + pad * 2, r.height + pad * 2))
}
onMounted(() => relabel = new MutationObserver(() => framed && place(framed)))
// the window not in front (another app or window has the keys): its strip goes dim as a window drawn behind does
// (poi's .wbar.back) and the frame stands down, since yellow is only for what has focus. Read a tick later: focus
// that went into a frame of ours (the comments, a video) is still ours
function away() {
  setTimeout(() => document.documentElement.classList.toggle('away', !document.hasFocus()))
}
useEventListener(window, 'blur', away)
useEventListener(window, 'focus', away)
onMounted(away)
/** Any text of the page under the box (x, y, w, h): a grid of points, each checked against the text it lands on */
function textUnder(x: number, y: number, w: number, h: number) {
  for (let i = 0; i <= 8; i++) {
    for (let j = 0; j <= 2; j++) {
      const px = x + w * i / 8
      const py = y + h * j / 2
      const el = document.elementsFromPoint(px, py).find(e => !frame.value?.contains(e))
      for (const n of el?.childNodes ?? []) {
        if (n.nodeType !== 3 || !n.textContent?.trim())
          continue
        const range = document.createRange()
        range.selectNodeContents(n)
        if ([
          ...range.getClientRects(),
        ].some(t => px >= t.left - 2 && px <= t.right + 2 && py >= t.top - 2 && py <= t.bottom + 2)) {
          return true
        }
      }
    }
  }
  return false
}
// the label goes where it covers no text and stays inside the window round the thing (else the screen): above the
// frame, out to its left or right, below, or above and ending at its right edge; nowhere if all are taken
function labelSpot(t: Element, x: number, y: number, w: number, h: number): [number, number] | null {
  const b = frame.value?.querySelector('b')
  if (!b || !frameLabel.value)
    return null
  const lw = b.offsetWidth
  const lh = b.offsetHeight
  const win = t.closest('.win')?.getBoundingClientRect()
  const [lo, hi] = win
    ? [
        Math.max(0, win.left),
        Math.min(innerWidth, win.right),
      ]
    : [0, innerWidth]
  const spots: [number, number][] = [
    [0, -lh - 3],
    [-lw - 6, 0],
    [w + 6, 0],
    [0, h + 3],
    [w - lw, -lh - 3],
  ]
  return spots.find(([dx, dy]) => x + dx >= lo && x + dx + lw <= hi && y + dy >= 0 && !textUnder(x + dx, y + dy, lw, lh)) ?? null
}
function unframe() {
  frameOn.value = false
  framed = null
  relabel?.disconnect()
}
onUnmounted(() => relabel?.disconnect())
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
    place(framed, 4, true)
  else if (framed)
    unframe()
}, { passive: true })
watch(() => route.path, unframe)
</script>

<template>
  <div ref="frame" class="lockf" :class="{ on: frameOn }" aria-hidden="true">
    <b :class="{ off: !labelAt }" :style="labelAt && { left: `${labelAt[0]}px`, top: `${labelAt[1]}px` }">{{ frameLabel }}</b>
  </div>

  <div v-if="paletteOpen" class="pal-wrap" @click.self="dismiss">
    <div ref="pal" class="pal win" role="dialog" aria-modal="true" aria-label="Search and commands" @keydown="trap">
      <div class="wbar">
        <span>Find</span><span class="meta">pseudoyu.com</span><span class="grow" /><span class="meta">{{ records.length }} records</span>
        <button class="x" aria-label="Close" @click="dismiss">
          <span i-carbon-close />
        </button>
      </div>
      <label class="in">
        <span class="p">&gt;#</span>
        <input
          ref="input" v-model="q" :placeholder="narrow ? 'Search, or type help' : 'Search records, go to a page, or type help'" aria-label="Search"
          role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" :aria-activedescendant="items.length ? `pal-${sel}` : undefined" @keydown="onKey"
        >
      </label>
      <ul id="pal-list" ref="list" class="list" role="listbox" aria-label="Results">
        <li v-for="(r, i) in items" :id="`pal-${i}`" :key="r.kind + r.t + r.d" role="option" :aria-selected="i === sel" :class="{ on: i === sel }" @mouseenter="sel = i" @click="run(r)">
          <img class="ico" :src="iconFor(r.kind === 'page' ? r.d : r.kind === 'post' ? 'record' : r.kind === 'file' ? '/#whoami' : 'command')" alt="" width="16" height="16">
          <span v-if="r.no" class="no">{{ r.no }}</span><span class="t">{{ r.t }}</span><span class="d">{{ r.d }}</span>
        </li>
        <li v-if="!items.length" role="option" aria-disabled="true">
          <span class="d">No such record.</span>
        </li>
      </ul>
      <div class="ft">
        <span><span class="kbd">↑↓</span> choose</span><span><span class="kbd">↵</span> open</span><span><span class="kbd">esc</span> close</span>
      </div>
    </div>
  </div>

  <!-- can you hear me?: the home CRT answers if it is there; any other page mounts one, already full -->
  <MachineCrt v-if="terminalOpen && !crtFocus" full />

  <ShowFrame v-if="samaritanOn" moment="samaritan" :ms="300" />
  <div v-if="samaritanOn" class="sam-bar" role="status">
    <i class="tri" />SAMARITAN<span class="r">IN CONTROL · VISITOR {{ no }} FLAGGED</span><span class="cd">{{ String(samLeft).padStart(2, '0') }}</span>
  </div>
  <WatchLayer />
  <div v-if="rebuilding" class="rebuild" aria-hidden="true" />
</template>

<style scoped>
/* the rebuild after the midnight wipe: nothing on screen, over everything, for 1.618 s */
.rebuild {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  background: #0a0a0a;
}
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
/* the prompt and the close button stay grey: the one yellow here is the row you are on */
.in .p {
  padding: 0 5px;
  background: var(--color-title);
  color: var(--color-title-dim);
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
/* the field is the dialog's only one and its caret blinks: no ring's dark key left boxed inside the well (the one
   yellow here is the row) */
input:focus-visible {
  box-shadow: none;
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
li :is(.no, .d) {
  font: 400 12px/20px var(--font-mono);
  color: var(--color-text-muted);
}
li .no {
  flex: none;
  font-variant-numeric: tabular-nums;
}
li.on {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
li.on :is(.no, .d) {
  color: inherit;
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
/* the close button is for a thumb; a keyboard has esc, and the hints say so */
.x {
  display: none;
}
@media (pointer: coarse) {
  .wbar {
    height: 44px;
    padding-right: 0;
  }
  .x {
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    margin-left: 4px;
    padding: 0;
    background: none;
    border: 0;
    color: var(--color-title-dim);
    cursor: pointer;
  }
  .x span {
    width: var(--ctl-icon);
    height: var(--ctl-icon);
  }
  .ft {
    display: none;
  }
}
@media (max-width: 720px) {
  .pal-wrap {
    padding-top: 56px;
  }
}
/* a thumb's height on any touch screen, a tablet or a phone on its side too */
@media (max-width: 720px), (pointer: coarse) {
  .in {
    height: 44px;
  }
  li {
    min-height: 44px;
  }
}
</style>
