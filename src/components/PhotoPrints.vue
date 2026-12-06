<script setup lang="ts">
import { framed } from '~/logics/boxes'
import { reducedMotion } from '~/logics/machine'
import { sfx } from '~/logics/sound'
import photos from '../../photos/data'

// Three prints on the shelf, still developing when you arrive. Click one to put it at the bottom of the pile
const POS = [
  [0, 22, -5],
  [66, 0, 3.5],
  [32, 46, -1.5],
] as const
// who the Machine sees in them, shown only in its view (M): the boxes placed on /photos, in a 3:2 frame (the camera's own)
const prints = ref(photos.slice(0, 3).map((p, i) => ({
  ...p,
  seen: framed(p.boxes, 1.5),
  z: i + 1,
  raw: true,
})))

onMounted(() => {
  prints.value.forEach((p, i) => setTimeout(() => p.raw = false, reducedMotion()
    ? 0
    : 400 + i * 700))
})
function under(i: number) {
  sfx('paper')
  const p = prints.value[i]
  p.z = Math.min(...prints.value.map(x => x.z)) - 1
  p.raw = true
  setTimeout(() => p.raw = false, 60)
}
</script>

<template>
  <div class="prints">
    <button
      v-for="(p, i) in prints" :key="p.name" class="print" :class="{ raw: p.raw }"
      :style="{ left: `${POS[i][0]}px`, top: `${POS[i][1]}px`, transform: `rotate(${POS[i][2]}deg)`, zIndex: p.z }"
      :data-lock="p.name.toUpperCase()" :aria-label="`Put ${p.name} at the bottom`" @click="under(i)"
    >
      <span class="frame">
        <img :src="p.url" :alt="p.text || p.name" loading="lazy" class="no-preview">
        <span
          v-for="(b, k) in p.seen" :key="k" class="bx mv-only" :class="{ y: b.label?.startsWith('ASSET') }"
          :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"
        ><b>{{ b.label ?? 'IRRELEVANT' }}</b></span>
      </span>
      <span class="cap">{{ p.name.toUpperCase() }}</span>
    </button>
  </div>
</template>

<style scoped>
.prints {
  position: relative;
  width: 262px;
  height: 210px;
}
/* prints are paper from the theme's wells: cream in the light look, black with a line frame in the dark one.
   They lie on the desk, so each casts the theme's hard offset, no blur */
.print {
  position: absolute;
  width: 196px;
  padding: 7px 7px 24px;
  background: var(--color-surface);
  border: 1px solid var(--edge-k);
  box-shadow: 2px 2px 0 var(--edge-k);
  cursor: pointer;
  transition: transform 260ms cubic-bezier(0.2, 0.9, 0.3, 1);
}
.frame {
  position: relative;
  display: block;
  overflow: hidden;
}
.frame .bx b {
  bottom: auto;
  top: 100%;
  font-size: 10px;
  line-height: 13px;
}
.print img {
  display: block;
  width: 180px;
  height: 120px;
  object-fit: cover;
  transition: filter 2.6s ease-out;
}
.print.raw img {
  filter: brightness(2.1) contrast(0.35) sepia(0.6);
}
.print .cap {
  position: absolute;
  left: 8px;
  bottom: 5px;
  font: 400 10px/14px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
.print:hover,
.print:focus-visible {
  transform: rotate(0deg) translateY(-6px) !important;
  z-index: 9 !important;
  box-shadow: 3px 3px 0 var(--edge-k);
}
@media (prefers-reduced-motion: reduce) {
  .print,
  .print img {
    transition: none;
  }
}
</style>
