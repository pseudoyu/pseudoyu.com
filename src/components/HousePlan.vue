<script setup lang="ts">
import { plan } from '~/logics/heyanpo-plan'
import { PX, px, spot, walk } from '~/logics/house'
import { reducedMotion } from '~/logics/machine'

// heyanpo's pixel plan with every room a place to click. The admin, a white box round Yu's pixel figure, walks to the
// room the visitor picks: through the doorways, a step at a time, never by the clock. Its view draws the path it took
const props = defineProps<{ room: string }>()
const emit = defineEmits<{ select: [id: string] }>()

const svg = ref<SVGSVGElement>()
const { width } = useElementSize(svg)
// px on screen -> picture pixels, so the ADMIN tag is the theme's 10px label at any size
const unit = computed(() => width.value
  ? PX.w / width.value
  : 1)

const pos = ref(px(spot(props.room)))
const trail = ref<number[][]>([pos.value])
const step = ref(0)
let raf = 0
watch(() => props.room, (to, from) => {
  cancelAnimationFrame(raf)
  const pts = walk(from, to).map(px)
  pts[0] = pos.value
  if (reducedMotion()) {
    pos.value = pts[pts.length - 1]
    trail.value = [
      ...trail.value,
      ...pts.slice(1),
    ].slice(-40)
    return
  }
  // 60 picture pixels (1.2 m) a second
  let i = 1
  let last = performance.now()
  let gone = 0
  const tick = (now: number) => {
    let d = (now - last) / 1000 * 60
    last = now
    while (d > 0 && i < pts.length) {
      const [x, y] = pos.value
      const [tx, ty] = pts[i]
      const left = Math.hypot(tx - x, ty - y)
      if (left <= d) {
        pos.value = pts[i]
        trail.value = [...trail.value, pts[i]].slice(-40)
        d -= left
        gone += left
        i++
      }
      else {
        pos.value = [x + (tx - x) * d / left, y + (ty - y) * d / left]
        gone += d
        d = 0
      }
    }
    // a step every 5 pixels lifts the figure one
    step.value = Math.floor(gone / 5) % 2
    if (i < pts.length)
      raf = requestAnimationFrame(tick)
    else
      step.value = 0
  }
  raf = requestAnimationFrame(tick)
})
onUnmounted(() => cancelAnimationFrame(raf))

const path = computed(() => [...trail.value, pos.value].map(p => p.join(',')).join(' '))
const pick = (id: string) => emit('select', id)
</script>

<template>
  <svg ref="svg" class="house-plan" :class="{ soft: width && width < PX.w }" :viewBox="`0 0 ${PX.w} ${PX.h}`" role="group" aria-label="heyanpo floor plan, 2LDK">
    <image href="/assets/house/plan.png" :width="PX.w" :height="PX.h" class="pic" />
    <g :transform="`translate(${PX.x} ${PX.y}) scale(${PX.cm})`">
      <path
        v-for="r in plan.rooms" :key="r.id" :d="r.d" class="room" :class="{ on: r.id === props.room }"
        role="button" tabindex="0" :aria-label="`Walk to the ${r.name.toLowerCase()}`" :aria-pressed="r.id === props.room" :data-lock="r.name"
        @click="pick(r.id)" @keydown.enter.prevent="pick(r.id)" @keydown.space.prevent="pick(r.id)"
      />
    </g>
    <polyline class="trail mv-only" :points="path" />
    <g class="admin" :transform="`translate(${pos[0].toFixed(1)} ${(pos[1] - step).toFixed(1)})`">
      <image href="/assets/house/yu.png" x="-8" y="-24" width="16" height="26" />
      <rect class="k" x="-10.5" y="-26.5" width="21" height="30" />
      <rect class="w" x="-10.5" y="-26.5" width="21" height="30" />
      <g :transform="`translate(-10.5 -27.5) scale(${unit.toFixed(3)})`">
        <rect class="tag" x="0" y="-15" width="44" height="15" />
        <text x="5" y="-4">ADMIN</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.house-plan {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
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
.admin {
  pointer-events: none;
}
.admin image {
  image-rendering: pixelated;
}
.admin rect {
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
}
.admin text {
  font: 600 10px var(--font-mono);
  letter-spacing: 0.08em;
  fill: #0a0a0a;
}
</style>
