<script setup lang="ts">
import { plan } from '~/logics/heyanpo-plan'

// heyanpo's floor plan, a few kB of inline SVG drawn in the current colour. Lit rooms are filled yellow;
// with `interactive` every room is a light switch
const props = defineProps<{ lit?: string[], labels?: 'main' | 'all', interactive?: boolean }>()
const emit = defineEmits<{ toggle: [id: string] }>()

const MAIN = [
  'bedA',
  'bedB',
  'kitchen',
  'living',
  'bath',
]
const shown = computed(() => props.labels === 'all'
  ? plan.rooms
  : props.labels === 'main'
    ? plan.rooms.filter(r => MAIN.includes(r.id))
    : [])
const isLit = (id: string) => props.lit?.includes(id)
</script>

<template>
  <svg class="house-plan" :viewBox="`-12 -12 ${plan.w + 24} ${plan.h + 68}`" role="img" aria-label="heyanpo floor plan, 2LDK">
    <path :d="plan.walls" fill="currentColor" />
    <path :d="plan.wins" fill="none" stroke="currentColor" stroke-width="2" />
    <path :d="plan.doors" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="3 3" />
    <path
      v-for="r in plan.rooms" :key="r.id" :d="r.d" class="room" :class="{ lit: isLit(r.id), click: props.interactive }"
      :role="props.interactive ? 'switch' : undefined" :aria-checked="props.interactive ? !!isLit(r.id) : undefined"
      :aria-label="props.interactive ? `${r.name} light` : undefined" :tabindex="props.interactive ? 0 : undefined"
      @click="props.interactive && emit('toggle', r.id)"
      @keydown.enter.prevent="props.interactive && emit('toggle', r.id)"
      @keydown.space.prevent="props.interactive && emit('toggle', r.id)"
    />
    <text
      v-for="r in shown" :key="`t${r.id}`" :x="r.label[0]" :y="r.label[1] + 9" text-anchor="middle"
      :class="{ on: isLit(r.id), small: props.labels === 'all' && !MAIN.includes(r.id) }"
    >{{ r.name }}</text>
  </svg>
</template>

<style scoped>
.house-plan {
  display: block;
  width: 100%;
  height: auto;
}
.room {
  fill: transparent;
  transition: fill 160ms;
}
.room.click {
  cursor: pointer;
}
.room.click:hover {
  fill: rgba(255, 255, 255, 0.12);
}
.room:focus-visible {
  outline: none;
  stroke: #f2e02a;
  stroke-width: 4;
}
.room.lit {
  fill: #f2e02a;
}
text {
  font: 600 26px var(--font-mono);
  letter-spacing: 0.04em;
  fill: currentColor;
  pointer-events: none;
}
text.small {
  font-size: 18px;
  opacity: 0.8;
}
text.on {
  fill: #0a0a0a;
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .room {
    transition: none;
  }
}
</style>
