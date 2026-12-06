<script setup lang="ts">
import type { Cell } from '~/logics/house-walk'
import { found } from '~/logics/finds'
import { plan } from '~/logics/heyanpo-plan'
import { PX, ROOM_NAMES } from '~/logics/house'
import { CELL, GRID, PIECES, X0, Y0 } from '~/logics/house-grid'
import { beside, ENERGY, idleFor, KINDS, newRun, nextMove, pass, reach as reachable, SKILLS, useSkill } from '~/logics/house-sim'
import { FRAMES } from '~/logics/house-sprite'
import { cmOf, facing, roomOf, route, standOf } from '~/logics/house-walk'
import { corners, reducedMotion } from '~/logics/machine'

// heyanpo's pixel plan with every room a place to click. The admin, a white box round Yu's pixel figure, walks to the
// room the visitor picks: cell to cell on the walk grid (scripts/house-grid.ts), through doorways only, facing the way
// it goes. A pick mid-walk re-plans from the cell it is stepping onto. `?grid` draws the grid and the way it planned
// `play` (on /house only) makes the plan a simulation's board (house-sim.ts): it plays itself after 20 s untouched, and a
// click on the admin plays a turn by hand
const props = defineProps<{ room: string, play?: boolean }>()
const emit = defineEmits<{
  select: [id: string]
  /** the room the admin is in now, as it walks */
  at: [id: string]
  /** the footer's line while a simulation runs: never read as live */
  sim: [line: string]
}>()

const svg = ref<SVGSVGElement>()
const { width } = useElementSize(svg)
// px on screen -> picture pixels, so the ADMIN tag is the theme's 10px label at any size
const unit = computed(() => width.value
  ? PX.w / width.value
  : 1)

// on a touch screen the cats and the admin reach out to a thumb's 44px round their drawn boxes; not while a cell is being
// picked, where the cells beside the admin are the targets
const coarse = useMediaQuery('(pointer: coarse)')
function thumb(x: number, y: number, w: number, h: number, wide = true) {
  const m = coarse.value && wide
    ? 44 * unit.value
    : 0
  const W = Math.max(w, m)
  const H = Math.max(h, m)
  return {
    x: x + (w - W) / 2,
    y: y + (h - H) / 2,
    width: W,
    height: H,
  }
}

const toPx = ([x, y]: number[]): [number, number] => [PX.x + x * PX.cm, PX.y + y * PX.cm]
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1]

// the cell it last stood on, where it is in picture pixels, the cells still to walk and the way it faces
const cell = ref<Cell>(standOf(props.room))
const pos = ref(toPx(cmOf(cell.value)))
const ahead = ref<Cell[]>([])
const face = ref<keyof typeof FRAMES>('down')
const planned = ref<Cell[]>([])
const trail = ref<number[][]>([pos.value])
const step = ref(0)
let raf = 0
let here = roomOf(cell.value)

function reach(c: Cell) {
  cell.value = c
  pos.value = toPx(cmOf(c))
  trail.value = [...trail.value, pos.value].slice(-40)
  const r = roomOf(c)
  if (r && r !== here) {
    here = r
    emit('at', r)
  }
}
// what to do once the walk under way ends (a simulation's turn goes on from there)
let arrived: (() => void) | undefined
function done() {
  const then = arrived
  arrived = undefined
  then?.()
}
function walkTo(to: Cell, then?: () => void) {
  cancelAnimationFrame(raf)
  arrived = then
  // mid-walk it finishes the step it is on, then takes the new way from there
  const from = ahead.value[0] ?? cell.value
  const way = route(from, to)
  if (!way.length)
    return
  planned.value = way
  if (reducedMotion()) {
    ahead.value = []
    reach(way[way.length - 1])
    face.value = 'down'
    return done()
  }
  ahead.value = same(way[0], cell.value)
    ? way.slice(1)
    : way
  // 60 picture pixels (1.2 m) a second
  let last = performance.now()
  let gone = 0
  const tick = (now: number) => {
    let d = (now - last) / 1000 * 60
    last = now
    while (d > 0 && ahead.value.length) {
      const next = ahead.value[0]
      face.value = facing(cell.value, next)
      const [tx, ty] = toPx(cmOf(next))
      const [x, y] = pos.value
      const left = Math.hypot(tx - x, ty - y)
      if (left <= d) {
        ahead.value = ahead.value.slice(1)
        reach(next)
        d -= left
        gone += left
      }
      else {
        pos.value = [x + (tx - x) * d / left, y + (ty - y) * d / left]
        gone += d
        d = 0
      }
    }
    // a step every 5 pixels lifts the figure one
    step.value = Math.floor(gone / 5) % 2
    if (ahead.value.length) {
      raf = requestAnimationFrame(tick)
    }
    else {
      step.value = 0
      face.value = 'down'
      done()
    }
  }
  raf = requestAnimationFrame(tick)
}
function go(to: string) {
  quit()
  walkTo(standOf(to))
}
watch(() => props.room, go)
onUnmounted(() => cancelAnimationFrame(raf))

// ---- the simulation (house-sim.ts has the rules): a turn shows where the unit can go, walks, forecasts, plays a skill ----
const run = reactive(newRun())
// this browser's simulations, counted: the number in the footer
const sims = useStorage('machine.sims', 0)
const simNo = ref(0)
const started = ref(false)
watch(() => [started.value, run.turn], () => {
  if (started.value)
    emit('sim', `SIMULATION ${String(simNo.value).padStart(4, '0')} · TURN ${run.turn}`)
})
function start() {
  if (started.value)
    return
  started.value = true
  simNo.value = ++sims.value
}
// 'auto' plays itself; 'pick' shows where the visitor can send the unit; 'menu' asks what it does there
const mode = ref<'' | 'auto' | 'pick' | 'menu'>('')
const range = ref<Cell[]>([])
const cursor = ref<Cell | null>(null)
const target = ref<string | null>(null)
const forecast = ref<{ skill: string, target: string, idle: string } | null>(null)
// the skill playing, the number floating up, and what each piece has had done to it this visit
const fx = ref<{ id: string, skill: string, n: number } | null>(null)
const float = ref<{ t: string, x: number, y: number, n: number } | null>(null)
const kept = reactive<Record<string, string>>({})
const scan = ref<{ id: string, t: string } | null>(null)
// the visitor's action menu
const menu = ref<{ t: string, act: () => void }[]>([])
const menuEls = ref<HTMLButtonElement[]>([])
const adminEl = ref<SVGRectElement>()
const timers = new Set<ReturnType<typeof setTimeout>>()
function wait(ms: number, fn: () => void) {
  const t = setTimeout(() => {
    timers.delete(t)
    fn()
  }, reducedMotion()
    ? Math.min(ms, 400)
    : ms)
  timers.add(t)
}
function quit() {
  timers.forEach(clearTimeout)
  timers.clear()
  arrived = undefined
  mode.value = ''
  range.value = []
  cursor.value = null
  target.value = null
  forecast.value = null
  menu.value = []
  // its timers are gone, so what they would have cleared goes now
  fx.value = null
  float.value = null
  scan.value = null
}
onUnmounted(quit)

const NAMES: Record<string, string> = {
  counter: 'COUNTER',
  desk: 'DESK',
  bed: 'BED',
  washer: 'WASHER',
  sofa: 'SOFA',
}
const pieceName = (id: string) => NAMES[id] ?? id.toUpperCase()
const STATES: Record<string, string> = {
  BREW: 'BREWED',
  COMPILE: 'BUILT',
  REST: 'SLEPT IN',
  SPIN: 'SPUN',
  HUG: 'HUGGED',
}
// a piece's middle, kept 20 picture pixels in from the plan's sides so its effect shows whole
function centre(id: string) {
  const r = Object.values(PIECES).find(p => p.id === id)!.rect
  const [x, y] = toPx([(r[0] + r[2]) / 2, (r[1] + r[3]) / 2])
  return [
    Math.min(Math.max(x, 20), PX.w - 20),
    y,
  ]
}
function box(id: string) {
  const r = Object.values(PIECES).find(p => p.id === id)!.rect
  const [x, y] = toPx([r[0], r[1]])
  return {
    x,
    y,
    w: (r[2] - r[0]) * PX.cm,
    h: (r[3] - r[1]) * PX.cm,
  }
}
function play(id: string) {
  const { skill } = SKILLS[id]
  const gain = useSkill(run, id)
  kept[id] = `${STATES[skill]} T${run.turn - 1}`
  fx.value = { id, skill, n: run.turn }
  const [x, y] = centre(id)
  float.value = { t: gain, x, y, n: run.turn }
  wait(1400, () => {
    fx.value = null
    float.value = null
  })
}

// auto play: one turn every few seconds, while the plan is on screen, the tab is seen and nobody has touched anything for
// 20 s; any touch stops it where it stands
const { idle } = useIdle(20000)
const seen = useElementVisibility(svg)
const tab = useDocumentVisibility()
watch(() => !!props.play && idle.value && seen.value && tab.value === 'visible', (on) => {
  if (on && !mode.value) {
    start()
    mode.value = 'auto'
    turn()
  }
  else if (!on && mode.value === 'auto') {
    quit()
  }
})
function turn() {
  if (mode.value !== 'auto')
    return
  const m = nextMove(cell.value, run)
  if (!m)
    return quit()
  range.value = [
    ...reachable(cell.value).values(),
  ].map(v => v.cell)
  target.value = m.target
  wait(600, () => walkTo(m.way.at(-1)!, () => {
    range.value = []
    if (!m.arrives) {
      pass(run)
      target.value = null
      return wait(900, turn)
    }
    forecast.value = {
      skill: SKILLS[m.target].skill,
      target: pieceName(m.target),
      idle: idleFor(run, m.target),
    }
    wait(1000, () => {
      forecast.value = null
      play(m.target)
      target.value = null
      wait(1500, turn)
    })
  }))
}

// by hand: the admin clicked shows where it can go; a cell clicked (or the arrows and Enter) sends it there; then a menu
// of what it can do beside it. Esc steps back
let before: Cell | null = null
function choose() {
  if (!props.play)
    return
  quit()
  start()
  mode.value = 'pick'
  range.value = [
    ...reachable(cell.value).values(),
  ].map(v => v.cell)
  cursor.value = cell.value
}
function moveTo(c: Cell) {
  if (mode.value !== 'pick' || !range.value.some(r => same(r, c)))
    return
  before = cell.value
  range.value = []
  cursor.value = null
  walkTo(c, offer)
}
function offer() {
  const near = beside(cell.value)
  const end = (passed: boolean) => {
    menu.value = []
    mode.value = ''
    if (passed)
      pass(run)
    adminEl.value?.focus()
  }
  menu.value = [
    ...near.filter(id => SKILLS[id]).map(id => ({
      t: `${SKILLS[id].skill} · ${pieceName(id)}`,
      act: () => {
        end(false)
        play(id)
      },
    })),
    ...near.map(id => ({
      t: `SCAN · ${pieceName(id)}`,
      act: () => {
        end(false)
        run.turn++
        scan.value = { id, t: `${pieceName(id)} · ${KINDS[id] ?? 'OBJECT'} · ${kept[id] ?? 'UNTOUCHED'}` }
        wait(2600, () => scan.value = null)
      },
    })),
    {
      t: 'WAIT',
      act: () => end(true),
    },
  ]
  mode.value = 'menu'
  nextTick(() => menuEls.value[0]?.focus())
}
function back() {
  if (mode.value === 'menu' && before) {
    menu.value = []
    const c = before
    before = null
    // straight back, no walk: the move is taken back
    cancelAnimationFrame(raf)
    ahead.value = []
    reach(c)
    face.value = 'down'
    mode.value = 'pick'
    range.value = [
      ...reachable(c).values(),
    ].map(v => v.cell)
    cursor.value = c
    nextTick(() => adminEl.value?.focus())
  }
  else if (mode.value === 'pick') {
    quit()
  }
}
// the admin, clicked: shows its range; clicked again while it shows, it acts where it stands. Enter while picking is
// the cursor's (onKey)
function onAdmin() {
  if (mode.value === 'pick')
    moveTo(cell.value)
  else if (mode.value !== 'menu')
    choose()
}
function onAdminKey(e: KeyboardEvent) {
  if (mode.value !== 'pick' && mode.value !== 'menu') {
    // the same Enter would otherwise reach onKey and send the unit to the cell it stands on
    e.stopPropagation()
    choose()
  }
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && (mode.value === 'pick' || mode.value === 'menu')) {
    e.preventDefault()
    return back()
  }
  if (mode.value === 'menu' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault()
    const i = menuEls.value.indexOf(document.activeElement as HTMLButtonElement)
    const n = menuEls.value.length
    menuEls.value[(i + (e.key === 'ArrowDown'
      ? 1
      : n - 1)) % n]?.focus()
    return
  }
  if (mode.value !== 'pick' || !cursor.value)
    return
  const d = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }[e.key]
  if (d) {
    e.preventDefault()
    const n: Cell = [cursor.value[0] + d[0], cursor.value[1] + d[1]]
    if (range.value.some(r => same(r, n)))
      cursor.value = n
  }
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    moveTo(cursor.value)
  }
}
const cellBox = ([c, r]: Cell) => ({ x: PX.x + (X0 + c * CELL) * PX.cm, y: PX.y + (Y0 + r * CELL) * PX.cm, s: CELL * PX.cm })
// a window beside a thing on the plan (picture pixels), on the side with more room, and kept inside the plan: moved back
// by its own size as far along as it sits. Up by the run's window (top left) it goes right, or below when right is short
function nextTo(x: number, y: number, w: number, h: number) {
  const top = (y + h / 2) / PX.h * 100
  const right = { left: `calc(${(x + w) / PX.w * 100}% + 4px)`, top: `${top}%`, transform: `translateY(-${top}%)` }
  if (started.value && top < 36) {
    if (x + w < PX.w * 0.66)
      return right
    const mid = (x + w / 2) / PX.w * 100
    return { left: `${mid}%`, top: `calc(${(y + h) / PX.h * 100}% + 4px)`, transform: `translateX(-${mid}%)` }
  }
  return x + w / 2 > PX.w / 2
    ? { right: `calc(${(1 - x / PX.w) * 100}% + 4px)`, top: `${top}%`, transform: `translateY(-${top}%)` }
    : right
}
function nearPiece(id: string) {
  const b = box(id)
  return nextTo(b.x, b.y, b.w, b.h)
}
const nearAdmin = computed(() => nextTo(pos.value[0] - 10, pos.value[1] - 26, 20, 30))
function pts(c: Cell) {
  const b = cellBox(c)
  return corners(b.x - 1, b.y - 1, b.s + 2, b.s + 2, 3)
}
function pieceMarks(id: string, l = 4) {
  const b = box(id)
  return corners(b.x - 2, b.y - 2, b.w + 4, b.h + 4, l)
}
const STATS = ['FOCUS', 'BUILDS', 'CLEAN', 'CALM']

const path = computed(() => [...trail.value, pos.value].map(p => p.join(',')).join(' '))
const pick = (id: string) => emit('select', id)

const spoken = (r: { id: string, name: string }) => (ROOM_NAMES[r.id] ?? r.name).toLowerCase()

// the name of the room under the pointer or the keyboard, on the plan itself: on the room's label point, or below the
// admin when the admin stands there, so the two never cover each other
const hover = ref<string | null>(null)
const hoverTag = computed(() => {
  const r = plan.rooms.find(r => r.id === hover.value)
  if (!r)
    return null
  let [x, y] = toPx(r.label)
  const [ax, ay] = pos.value
  // the admin's box and tag reach from 42 px above its feet to 4 below
  if (Math.abs(x - ax) < 30 && y > ay - 44 && y < ay + 14)
    y = ay + 16
  return {
    x,
    y,
    t: (ROOM_NAMES[r.id] ?? r.name).toUpperCase(),
  }
})

// ?grid: the walk grid and the last way planned, drawn over the plan
const route_ = useRoute()
const debug = computed(() => route_.query.grid !== undefined)
const cells = computed(() => debug.value
  ? GRID.flatMap((row, r) => [...row].map((k, c) => ({ k, x: PX.x + (X0 + c * CELL) * PX.cm, y: PX.y + (Y0 + r * CELL) * PX.cm })))
  : [])
// the admin's three cats where plan.png draws them (heyanpo's pictures, in picture pixels): pointed at, the Machine boxes
// one as an asset and names her; clicked, the cats are found
const CATS = [
  {
    t: 'TUANTUAN 团团',
    x: 32,
    y: 204,
    w: 27,
    h: 16,
  },
  {
    t: 'NIENIE 捏捏',
    x: 101,
    y: 281,
    w: 25,
    h: 15,
  },
  {
    t: 'FANFAN 饭饭',
    x: 220,
    y: 371,
    w: 28,
    h: 14,
  },
]
// the tag's width in the 10px label's pixels: a Chinese character takes about a square
function tagW(t: string) {
  return [...t].reduce((a, c) => a + (c.charCodeAt(0) > 0x2E80
    ? 10.5
    : 6.9), 10)
}
const meet = () => found('cats')

const floatAt = computed(() => {
  if (!float.value)
    return ''
  const half = (float.value.t.length * 3.3 + 4) * unit.value
  const x = Math.min(Math.max(float.value.x, half), PX.w - half)
  return `translate(${x.toFixed(1)} ${(float.value.y - 22).toFixed(1)}) scale(${unit.value.toFixed(3)})`
})
const plannedPts = computed(() => planned.value.map(c => toPx(cmOf(c)).join(',')).join(' '))
</script>

<template>
  <div class="hp" @keydown="onKey">
    <svg ref="svg" class="house-plan" :class="{ soft: width && width < PX.w }" :viewBox="`0 0 ${PX.w} ${PX.h}`" role="group" aria-label="heyanpo floor plan, 2LDK">
      <image href="/assets/house/plan.png" :width="PX.w" :height="PX.h" class="pic" />
      <g :transform="`translate(${PX.x} ${PX.y}) scale(${PX.cm})`">
        <path
          v-for="r in plan.rooms" :key="r.id" :d="r.d" class="room" :class="{ on: r.id === props.room }"
          role="button" tabindex="0" :aria-label="`Walk to the ${spoken(r)}`" :aria-pressed="r.id === props.room"
          @click="pick(r.id)" @keydown.enter.prevent="pick(r.id)" @keydown.space.prevent="pick(r.id)"
          @pointerenter="hover = r.id" @pointerleave="hover = null" @focus="hover = r.id" @blur="hover = null"
        />
      </g>
      <g v-for="c in CATS" :key="c.t" class="cat" :data-lock="`asset · ${c.t.toLowerCase()} · cat, keeps the house`">
        <rect
          class="hit" v-bind="thumb(c.x, c.y, c.w, c.h)" role="button" tabindex="0" :aria-label="`${c.t}, one of the admin's cats`"
          @click="meet" @keydown.enter.prevent="meet" @keydown.space.prevent="meet"
        />
        <rect class="box" :x="c.x + 0.5" :y="c.y + 0.5" :width="c.w - 1" :height="c.h - 1" />
        <g :transform="`translate(${c.x + 0.5} ${c.y - 0.5}) scale(${unit.toFixed(3)})`">
          <rect class="tag" x="0" y="-15" :width="tagW(c.t)" height="15" />
          <text x="5" y="-4">{{ c.t }}</text>
        </g>
      </g>
      <g v-if="debug" class="grid" aria-hidden="true">
        <rect v-for="(g, i) in cells" :key="i" :class="g.k === '#' ? 'wall' : g.k === '+' ? 'door' : g.k === '.' ? 'floor' : 'piece'" :x="g.x" :y="g.y" width="10" height="10" />
        <polyline class="way" :points="plannedPts" />
      </g>
      <polyline class="trail mv-only" :points="path" />
      <!-- the simulation: where the unit can go, what it touched this visit, the way it takes, the marks on it and its target -->
      <g v-if="range.length" class="range" :class="{ live: mode === 'pick' }">
        <rect
          v-for="c in range" :key="c.join()" :x="cellBox(c).x" :y="cellBox(c).y" :width="cellBox(c).s" :height="cellBox(c).s"
          @click="moveTo(c)" @pointerenter="cursor = c"
        />
      </g>
      <path v-for="(_, id) in kept" :key="id" class="kept" :d="pieceMarks(id, 3)" />
      <polyline v-if="mode === 'auto' && ahead.length" class="way" :points="plannedPts" />
      <template v-for="k in ['k', 'y']" :key="k">
        <path v-if="target" class="mk" :class="k" :d="pieceMarks(target)" />
        <path v-if="cursor" class="mk" :class="k" :d="pts(cursor)" />
        <path v-if="mode" class="mk" :class="k" :d="corners(pos[0] - 13, pos[1] - 29, 26, 35, 4)" />
      </template>
      <g v-if="scan" class="scan">
        <rect class="k" :x="box(scan.id).x - 1.5" :y="box(scan.id).y - 1.5" :width="box(scan.id).w + 3" :height="box(scan.id).h + 3" />
        <rect class="w" :x="box(scan.id).x - 1.5" :y="box(scan.id).y - 1.5" :width="box(scan.id).w + 3" :height="box(scan.id).h + 3" />
      </g>
      <!-- the skill playing, in the plan's own pixels -->
      <g v-if="fx?.skill === 'SPIN'" :key="fx.n" aria-hidden="true">
        <clipPath :id="`spin-${fx.n}`">
          <rect :x="box(fx.id).x" :y="box(fx.id).y" :width="box(fx.id).w" :height="box(fx.id).h" />
        </clipPath>
        <rect class="under" :x="box(fx.id).x" :y="box(fx.id).y" :width="box(fx.id).w" :height="box(fx.id).h" />
        <image href="/assets/house/plan.png" :width="PX.w" :height="PX.h" class="pic shake" :clip-path="`url(#spin-${fx.n})`" />
      </g>
      <g v-else-if="fx" :key="fx.n" class="fx" :transform="`translate(${centre(fx.id).join(' ')})`" aria-hidden="true">
        <template v-if="fx.skill === 'BREW'">
          <rect v-for="i in 3" :key="i" class="steam" :x="(i - 2) * 4 - 1" y="-5" width="2" height="2" :style="{ animationDelay: `${i * 160}ms` }" />
        </template>
        <template v-else-if="fx.skill === 'COMPILE'">
          <rect class="pb" x="-16" y="-16" width="32" height="8" />
          <rect class="bar" x="-14.5" y="-14.5" width="29" height="5" />
        </template>
        <template v-else-if="fx.skill === 'REST'">
          <text class="z" x="2" y="-4">Z</text>
          <text class="z" x="8" y="-10" style="animation-delay: 300ms">Z</text>
        </template>
        <path v-else-if="fx.skill === 'HUG'" class="heart" d="M-4 -14 l2 -2 l2 2 l2 -2 l2 2 v2 l-4 4 l-4 -4 z" />
      </g>
      <g v-if="float" :key="float.n" class="float" :transform="floatAt" aria-hidden="true">
        <text x="0" y="0">{{ float.t }}</text>
      </g>
      <g class="admin" :transform="`translate(${pos[0].toFixed(1)} ${(pos[1] - step).toFixed(1)})`">
        <g transform="translate(-8 -24)" shape-rendering="crispEdges">
          <rect v-for="(p, i) in FRAMES[face]" :key="i" :x="p.x" :y="p.y" :width="p.w" height="1" :fill="p.fill" />
        </g>
        <rect class="k" x="-10.5" y="-26.5" width="21" height="30" />
        <rect class="w" x="-10.5" y="-26.5" width="21" height="30" />
        <g :transform="`translate(-10.5 -27.5) scale(${unit.toFixed(3)})`">
          <rect class="tag" x="0" y="-15" width="44" height="15" />
          <text x="5" y="-4">ADMIN</text>
        </g>
      </g>
      <g v-if="hoverTag" class="name" :transform="`translate(${hoverTag.x.toFixed(1)} ${hoverTag.y.toFixed(1)}) scale(${unit.toFixed(3)})`" aria-hidden="true">
        <rect :x="-(hoverTag.t.length * 6.6 + 10) / 2" y="-8" :width="hoverTag.t.length * 6.6 + 10" height="16" />
        <text x="0" y="4">{{ hoverTag.t }}</text>
      </g>
      <rect
        v-if="props.play" ref="adminEl" class="hit-admin" v-bind="thumb(pos[0] - 11, pos[1] - 27, 22, 31, mode !== 'pick')" role="button" tabindex="0"
        :aria-label="mode === 'pick' ? 'Choose where the admin goes: arrow keys, then Enter; Esc cancels' : 'The admin: play a turn'"
        @click="onAdmin" @keydown.enter.prevent="onAdminKey" @keydown.space.prevent="onAdminKey"
      />
    </svg>
    <!-- the simulation's windows: the run's tally, the forecast before a skill, a scan's line, the visitor's actions -->
    <div v-if="started" class="win sw st">
      <div class="wbar">
        <span>Run</span><span class="grow" /><span class="meta">T{{ run.turn }}</span>
      </div>
      <dl class="bd">
        <dt>ENERGY</dt>
        <dd class="en" :aria-label="`${run.energy} of ${ENERGY}`">
          <i v-for="i in ENERGY" :key="i" :class="{ on: i <= run.energy }" />
        </dd>
        <template v-for="s in STATS" :key="s">
          <dt>{{ s }}</dt><dd>{{ run.stats[s] ?? 0 }}</dd>
        </template>
      </dl>
    </div>
    <div v-if="forecast && target" class="win sw" :style="nearPiece(target)">
      <div class="wbar">
        <span>Forecast</span>
      </div>
      <dl class="bd">
        <dt>SKILL</dt><dd>{{ forecast.skill }}</dd>
        <dt>TARGET</dt><dd>{{ forecast.target }}</dd>
        <dt>IDLE</dt><dd>{{ forecast.idle }}</dd>
      </dl>
    </div>
    <div v-if="scan" class="win sw" :style="nearPiece(scan.id)" role="status">
      <div class="wbar">
        <span>Scan</span>
      </div>
      <p class="bd">
        {{ scan.t }}
      </p>
    </div>
    <div v-if="mode === 'menu'" class="win sw act" :style="nearAdmin" role="menu" aria-label="What the admin does here">
      <div class="wbar">
        <span>Action</span><span class="grow" /><span class="meta">T{{ run.turn }}</span>
      </div>
      <div class="list">
        <button v-for="m in menu" :key="m.t" ref="menuEls" type="button" role="menuitem" @click="m.act">
          {{ m.t }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hp {
  position: relative;
}
.house-plan {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
/* where the unit can go: the terminal's navy, cell by cell */
.range rect {
  fill: color-mix(in srgb, var(--color-term) 34%, transparent);
  stroke: var(--color-term-edge);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.range.live rect {
  pointer-events: auto;
  cursor: pointer;
}
.way {
  fill: none;
  stroke: var(--color-term);
  stroke-width: 1.5;
  stroke-dasharray: 3 2;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
/* the selected unit, the cell it would go to and its target: yellow corners, an ink line under them */
.mk {
  fill: none;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.mk.k {
  stroke: #0a0a0a;
  stroke-width: 4;
}
.mk.y {
  stroke: var(--mark);
  stroke-width: 2;
}
/* a piece used this visit keeps a thin ink mark */
.kept {
  fill: none;
  stroke: #0a0a0a;
  stroke-width: 1;
  opacity: 0.6;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.scan rect {
  fill: none;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.scan .k {
  stroke: #0a0a0a;
  stroke-width: 3;
}
.scan .w {
  stroke: #f4f4f2;
  stroke-width: 1;
}
.hit-admin {
  fill: transparent;
  cursor: pointer;
  outline: none;
}
.hit-admin:focus-visible {
  stroke: var(--mark);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
/* the skills: short, stepped, in the plan's pixels */
.fx,
.float {
  pointer-events: none;
}
.steam {
  fill: #f4f4f2;
  stroke: #0a0a0a;
  stroke-width: 0.5;
  animation: rise 1200ms steps(6) both;
}
.z {
  font: 600 10px var(--font-mono);
  fill: #0a0a0a;
  stroke: #f4f4f2;
  stroke-width: 2px;
  paint-order: stroke;
  animation: rise 1200ms steps(6) both;
}
.pb {
  fill: var(--color-bg);
  stroke: var(--edge-k);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.bar {
  fill: var(--color-term);
  transform-box: fill-box;
  transform-origin: left;
  animation: fill 1100ms steps(8) both;
}
.heart {
  fill: #f4f4f2;
  stroke: #0a0a0a;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  animation: rise 1200ms steps(6) both;
}
.under {
  fill: #e6dfd0;
}
.shake {
  animation: shake 160ms steps(2) 7;
}
.float text {
  font: 600 10px var(--font-mono);
  letter-spacing: 0.06em;
  text-anchor: middle;
  fill: #0a0a0a;
  stroke: #f4f4f2;
  stroke-width: 3px;
  paint-order: stroke;
  animation: rise-far 1300ms steps(8) both;
}
@keyframes rise {
  from {
    transform: translateY(0);
    opacity: 1;
  }
  to {
    transform: translateY(-8px);
    opacity: 0;
  }
}
@keyframes rise-far {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-16px);
  }
}
@keyframes fill {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
@keyframes shake {
  50% {
    transform: translateX(1px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .fx *,
  .float text,
  .shake {
    animation: none;
  }
}
/* the simulation's windows: the theme's, small, floating over the plan */
.sw {
  position: absolute;
  z-index: 3;
  width: max-content;
  max-width: 62%;
  margin: 0;
  color: var(--color-text);
  pointer-events: none;
  box-shadow:
    var(--raise),
    3px 3px 0 var(--edge-k);
}
.sw .wbar {
  height: 18px;
  padding: 0 6px;
  font-size: 11px;
}
.sw .bd {
  display: grid;
  grid-template-columns: auto auto;
  gap: 0 10px;
  margin: 0;
  padding: 5px 8px 6px;
  font: 500 10px/15px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.sw p.bd {
  display: block;
}
.sw dt {
  color: var(--color-text-muted);
}
.sw dd {
  margin: 0;
  text-align: right;
}
.st {
  top: 0;
  left: 0;
}
.en {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 2px;
}
.en i {
  width: 5px;
  height: 8px;
  border: 1px solid var(--edge-k);
}
.en i.on {
  background: var(--color-text);
}
.act {
  pointer-events: auto;
}
.act .list {
  display: grid;
  padding: 3px;
  background: var(--color-face);
}
.act button {
  height: 28px;
  padding: 0 10px;
  text-align: left;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text);
  background: transparent;
  border: 0;
  outline: none;
  cursor: pointer;
}
.act button:hover,
.act button:focus-visible {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
@media (max-width: 640px) {
  .act button {
    height: 44px;
  }
}
/* whole pixels when drawn at 1x or more; drawn smaller it is smoothed, not torn */
.pic {
  image-rendering: pixelated;
}
.soft .pic {
  image-rendering: auto;
}
.room {
  fill: transparent;
  cursor: pointer;
  outline: none;
  transition: fill 120ms;
}
.room:hover {
  fill: color-mix(in srgb, var(--mark) 26%, transparent);
}
/* the room picked and the room under the keyboard: the theme's yellow edge */
.room.on,
.room:focus-visible {
  stroke: var(--mark);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.room:focus-visible {
  stroke-width: 3;
}
.trail {
  fill: none;
  stroke: var(--color-on-sel);
  stroke-width: 1;
  stroke-dasharray: 2 2;
  pointer-events: none;
}
/* a cat: nothing until pointed at, then the theme's yellow box and her name */
.cat .hit {
  fill: transparent;
  cursor: pointer;
  outline: none;
}
.cat > :not(.hit) {
  pointer-events: none;
  opacity: 0;
  transition: opacity 120ms;
}
.cat:hover > :not(.hit),
.cat:focus-within > :not(.hit) {
  opacity: 1;
}
.cat .box,
.cat .tag {
  fill: none;
  stroke: var(--mark);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.cat .tag {
  fill: var(--mark);
  stroke: #0a0a0a;
}
.cat text {
  font: 600 10px var(--font-mono);
  letter-spacing: 0.08em;
  fill: #0a0a0a;
}
.admin,
.name,
.grid {
  pointer-events: none;
}
.admin > rect {
  fill: none;
  vector-effect: non-scaling-stroke;
}
/* white box, an ink line outside it so it holds on the pale floor */
.admin .k {
  stroke: #0a0a0a;
  stroke-width: 3;
}
.admin .w {
  stroke: #f4f4f2;
  stroke-width: 1;
}
.admin .tag {
  fill: #f4f4f2;
  stroke: #0a0a0a;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.admin text,
.name text {
  font: 600 10px var(--font-mono);
  letter-spacing: 0.08em;
  fill: #0a0a0a;
}
/* the room's name: the theme's yellow, the one thing in focus */
.name rect {
  fill: var(--mark);
  stroke: #0a0a0a;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.name text {
  text-anchor: middle;
}
.grid rect {
  stroke: rgba(10, 10, 10, 0.25);
  stroke-width: 0.5;
}
.grid .floor {
  fill: none;
}
.grid .wall {
  fill: rgba(16, 32, 80, 0.55);
}
.grid .door {
  fill: rgba(40, 160, 90, 0.45);
}
.grid .piece {
  fill: rgba(200, 140, 40, 0.45);
}
.grid .way {
  fill: none;
  stroke: var(--mark);
  stroke-width: 2.5;
  stroke-linejoin: round;
}
</style>
