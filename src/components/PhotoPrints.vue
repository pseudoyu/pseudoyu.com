<script setup lang="ts">
import { reducedMotion } from '~/logics/machine'
import photos from '../../photos/data'

// Three prints on the shelf, still developing when you arrive. Click one to put it at the bottom of the pile
const POS = [
  [0, 22, -5],
  [80, 0, 3.5],
  [40, 46, -1.5],
] as const
// who the Machine sees in them, hand-placed in % of the frame; shown only in its view (M)
const BOXES: Record<string, { x: number, y: number, w: number, h: number }[]> = {
  DSCF1823: [
    { x: 32, y: 40, w: 17, h: 52 },
    { x: 17, y: 66, w: 10, h: 29 },
  ],
  DSCF1822: [
    { x: 41, y: 14, w: 19, h: 76 },
    { x: 15, y: 52, w: 13, h: 32 },
  ],
  DSCF1704: [
    { x: 29, y: 20, w: 25, h: 76 },
  ],
  DSCF1655: [
    { x: 45, y: 44, w: 10, h: 46 },
    { x: 78, y: 20, w: 21, h: 76 },
  ],
}
const prints = ref(photos.slice(0, 3).map((p, i) => ({ ...p, z: i + 1, raw: true })))

onMounted(() => {
  prints.value.forEach((p, i) => setTimeout(() => p.raw = false, reducedMotion()
    ? 0
    : 400 + i * 700))
})
function under(i: number) {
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
          v-for="(b, k) in BOXES[p.name] || []" :key="k" class="bx mv-only"
          :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"
        ><b>IRRELEVANT</b></span>
      </span>
      <span class="cap">{{ p.name.toUpperCase() }}</span>
    </button>
  </div>
</template>

<style scoped>
.prints {
  position: relative;
  width: 300px;
  height: 220px;
}
.print {
  position: absolute;
  width: 210px;
  padding: 8px 8px 26px;
  background: #fbfaf5;
  border: 1px solid #d8d1bf;
  box-shadow: 0 6px 12px rgba(5, 5, 5, 0.22);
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
  font-size: 8px;
  line-height: 11px;
}
.print img {
  display: block;
  width: 194px;
  height: 129px;
  object-fit: cover;
  transition: filter 2.6s ease-out;
}
.print.raw img {
  filter: brightness(2.1) contrast(0.35) sepia(0.6);
}
.print .cap {
  position: absolute;
  left: 10px;
  bottom: 6px;
  font: 400 10px/14px var(--font-mono);
  color: #5a5447;
}
.print:hover,
.print:focus-visible {
  transform: rotate(0deg) translateY(-6px) !important;
  z-index: 9 !important;
}
@media (prefers-reduced-motion: reduce) {
  .print,
  .print img {
    transition: none;
  }
}
</style>
