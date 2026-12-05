<script setup lang="ts">
import type { Rec } from '~/logics/network'
import { recordNo } from '~/logics/machine'
import { layout, network } from '~/logics/network'

// The records drawn as a network: small squares, thin links, R-numbers on the most linked. Laid out once, drawn only
// when something changes (a hover, a focus, a pan, the look). Hover or Tab lights a record's links and names it;
// click opens it. On touch the square pans with one finger and zooms with two; a tap picks, the caption opens
const props = defineProps<{ records: Rec[] }>()
const router = useRouter()

const net = network(props.records)
layout(net)
const { nodes, links } = net
const top = [
  ...nodes.keys(),
].sort((a, b) => nodes[b].deg - nodes[a].deg || nodes[b].no - nodes[a].no).slice(0, 30)
const rank = new Map(top.map((i, k) => [i, k]))
const near = nodes.map(() => [] as number[])
for (const l of links) {
  near[l.a].push(l.b)
  near[l.b].push(l.a)
}

const wrap = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const hov = ref(-1)
const touch = useMediaQuery('(max-width: 720px), (pointer: coarse)')
// the view: scale and offset in CSS px, for the phone's pan and zoom
const view = reactive({ s: 1, x: 0, y: 0 })
const size = reactive({ w: 0, h: 0 })
const PAD = 24

function at(i: number) {
  const p = nodes[i]
  return [
    (PAD + p.x * (size.w - PAD * 2)) * view.s + view.x,
    (PAD + p.y * (size.h - PAD * 2)) * view.s + view.y,
  ] as const
}

function draw() {
  const cv = canvas.value
  if (!cv || !size.w)
    return
  const dpr = devicePixelRatio || 1
  cv.width = Math.round(size.w * dpr)
  cv.height = Math.round(size.h * dpr)
  const cx = cv.getContext('2d')!
  cx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const css = getComputedStyle(cv)
  const v = (n: string) => css.getPropertyValue(n).trim()
  const [bg, dim, text, hot] = [
    v('--color-term'),
    v('--color-term-dim'),
    v('--color-term-text'),
    v('--color-term-accent'),
  ]
  cx.fillStyle = bg
  cx.fillRect(0, 0, size.w, size.h)

  const h = hov.value
  const lit = new Set(h >= 0
    ? [h, ...near[h]]
    : [])
  cx.lineWidth = 1
  cx.strokeStyle = dim
  cx.globalAlpha = h >= 0
    ? 0.18
    : 0.4
  cx.beginPath()
  for (const l of links) {
    if (h >= 0 && (l.a === h || l.b === h))
      continue
    const [x1, y1] = at(l.a)
    const [x2, y2] = at(l.b)
    cx.moveTo(x1, y1)
    cx.lineTo(x2, y2)
  }
  cx.stroke()
  if (h >= 0) {
    cx.globalAlpha = 1
    cx.strokeStyle = hot
    cx.beginPath()
    for (const j of near[h]) {
      const [x1, y1] = at(h)
      const [x2, y2] = at(j)
      cx.moveTo(x1, y1)
      cx.lineTo(x2, y2)
    }
    cx.stroke()
  }

  cx.font = `500 10px ${v('--font-mono') || 'monospace'}`
  cx.textBaseline = 'middle'
  nodes.forEach((p, i) => {
    const [x, y] = at(i)
    const r = 1.5 + Math.min(2.5, p.deg / 4)
    const on = lit.has(i)
    cx.globalAlpha = h >= 0 && !on
      ? 0.35
      : 1
    cx.fillStyle = i === h
      ? hot
      : text
    cx.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2))
    // on a phone's square, the 12 most linked until it is zoomed in
    if (on || (h < 0 && (rank.get(i) ?? 99) < (touch.value && view.s < 2
      ? 12
      : 30))) {
      cx.fillStyle = i === h
        ? hot
        : on ? text : dim
      cx.fillText(recordNo(p.no), x + r + 4, y)
    }
  })
  cx.globalAlpha = 1
  if (h >= 0) {
    // the picked one in a box, the way the frame holds things elsewhere on the site
    const [x, y] = at(h)
    cx.strokeStyle = hot
    cx.strokeRect(Math.round(x - 8) + 0.5, Math.round(y - 8) + 0.5, 16, 16)
  }
}

function fit() {
  const w = wrap.value?.clientWidth || 0
  size.w = w
  size.h = touch.value
    ? w
    : Math.round(Math.min(600, Math.max(360, w * 0.5)))
  draw()
}
useResizeObserver(wrap, fit)
watch([hov, view], draw)
onMounted(() => {
  fit()
  // the look changes the colours: redraw
  const mo = new MutationObserver(draw)
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  onUnmounted(() => mo.disconnect())
})

function pick(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  const px = e.clientX - r.left
  const py = e.clientY - r.top
  let best = -1
  let bd = (touch.value ? 22 : 12) ** 2
  nodes.forEach((_, i) => {
    const [x, y] = at(i)
    const d = (x - px) ** 2 + (y - py) ** 2
    if (d < bd) {
      bd = d
      best = i
    }
  })
  return best
}

// pointers: hover and click with a mouse; one finger pans, two zoom, a tap picks
const pts = new Map<number, { x: number, y: number }>()
let moved = 0
let pinch = 0
function down(e: PointerEvent) {
  if (e.pointerType === 'mouse')
    return
  canvas.value!.setPointerCapture(e.pointerId)
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
  moved = 0
  if (pts.size === 2) {
    const [a, b] = [
      ...pts.values(),
    ]
    pinch = Math.hypot(a.x - b.x, a.y - b.y)
  }
}
function move(e: PointerEvent) {
  if (e.pointerType === 'mouse') {
    hov.value = pick(e)
    return
  }
  const p = pts.get(e.pointerId)
  if (!p)
    return
  const dx = e.clientX - p.x
  const dy = e.clientY - p.y
  moved += Math.abs(dx) + Math.abs(dy)
  p.x = e.clientX
  p.y = e.clientY
  if (pts.size === 1) {
    view.x += dx
    view.y += dy
  }
  else if (pts.size === 2) {
    const [a, b] = [
      ...pts.values(),
    ]
    const d = Math.hypot(a.x - b.x, a.y - b.y)
    const r = canvas.value!.getBoundingClientRect()
    const mx = (a.x + b.x) / 2 - r.left
    const my = (a.y + b.y) / 2 - r.top
    const s = Math.min(4, Math.max(1, view.s * d / (pinch || d)))
    view.x = mx - (mx - view.x) * s / view.s
    view.y = my - (my - view.y) * s / view.s
    view.s = s
    pinch = d
  }
  clamp()
}
function up(e: PointerEvent) {
  if (e.pointerType === 'mouse') {
    const i = pick(e)
    if (i >= 0)
      router.push(nodes[i].path)
    return
  }
  if (pts.size === 1 && moved < 8)
    hov.value = pick(e)
  pts.delete(e.pointerId)
}
function clamp() {
  const s = view.s
  view.x = Math.min(0, Math.max(size.w - size.w * s, view.x))
  view.y = Math.min(0, Math.max(size.h - size.h * s, view.y))
}
function reset() {
  Object.assign(view, { s: 1, x: 0, y: 0 })
}

const cur = computed(() => hov.value >= 0
  ? nodes[hov.value]
  : null)
</script>

<template>
  <div ref="wrap" class="ng">
    <canvas
      ref="canvas" class="cv" :style="{ height: `${size.h}px` }" role="img"
      :aria-label="`${nodes.length} records linked by shared topics`"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="pts.delete($event.pointerId)"
      @pointerleave="$event.pointerType === 'mouse' && (hov = -1)"
    />
    <div class="cap" aria-live="polite">
      <template v-if="cur">
        <span class="no">{{ recordNo(cur.no) }}</span>
        <span class="t">{{ cur.title }}</span>
        <span class="m">{{ near[hov].length }} {{ near[hov].length === 1 ? 'LINK' : 'LINKS' }}<template v-if="cur.topics.length"> · {{ cur.topics.join(', ') }}</template></span>
        <RouterLink v-if="touch" class="btn sm" :to="cur.path">
          Open
        </RouterLink>
      </template>
      <span v-else class="m">
        {{ nodes.length }} RECORDS · {{ links.length }} LINKS · {{ touch ? 'TAP A RECORD, DRAG TO PAN, PINCH TO ZOOM' : 'POINT AT A RECORD, OR TAB THROUGH THE 30 MOST LINKED' }}
      </span>
      <button v-if="view.s > 1" class="btn sm" @click="reset">
        1:1
      </button>
    </div>
    <ul class="kb" aria-label="The 30 most linked records">
      <li v-for="i in top" :key="i">
        <RouterLink :to="nodes[i].path" @focus="hov = i" @blur="hov = -1">
          {{ recordNo(nodes[i].no) }} {{ nodes[i].title }}
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.ng {
  position: relative;
}
.cv {
  display: block;
  width: 100%;
  border: 1px solid var(--color-term-edge);
  background: var(--color-term);
  cursor: crosshair;
  touch-action: none;
}
.cap {
  min-height: 44px;
  padding: 6px 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  font: var(--type-label);
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
}
.cap .no {
  color: var(--color-text);
  font-weight: 600;
}
.cap .t {
  font: var(--type-data);
  color: var(--color-text);
  letter-spacing: 0;
}
.cap .btn {
  margin-left: auto;
}
.kb {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (max-width: 720px), (pointer: coarse) {
  .cap .btn {
    height: 44px;
    padding: 0 16px;
  }
}
</style>
