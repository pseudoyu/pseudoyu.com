<script setup lang="ts">
import { useVisitor } from '~/logics/machine'

// The visitor's badge: every record read to the end punches a hole. Three holes and it turns yellow
const { no, cls, read, relevant } = useVisitor()
const holes = computed(() => Math.min(3, read.value.length))
const swing = ref(false)
function nudge() {
  swing.value = false
  requestAnimationFrame(() => swing.value = true)
}
</script>

<template>
  <button
    class="badge" :class="{ rel: relevant, swing }" :title="relevant ? 'Relevant. It knows you now.' : 'Read a record to the end to punch a hole. Three holes and you are relevant.'"
    @click="nudge" @animationend="swing = false"
  >
    <span class="k">VISITOR · PSEUDOYU.COM</span>
    <span class="n">{{ no }}</span>
    <span class="c">{{ cls }}</span>
    <span class="holes">
      <i v-for="i in 3" :key="i" :class="{ p: i <= holes }" />
      <span>{{ holes }} / 3 READ</span>
    </span>
  </button>
</template>

<style scoped>
.badge {
  position: relative;
  display: block;
  width: 190px;
  padding: 22px 14px 12px;
  text-align: left;
  color: var(--color-text);
  background: var(--color-surface);
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
  transform-origin: 50% -30px;
  cursor: pointer;
  transition: background-color 200ms;
}
.badge::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 6px;
  width: 34px;
  height: 6px;
  margin-left: -17px;
  background: var(--desk);
  border-radius: 3px;
}
.badge:hover,
.badge.swing {
  animation: swing 1.4s ease-in-out;
}
@keyframes swing {
  20% {
    transform: rotate(5deg);
  }
  45% {
    transform: rotate(-3.5deg);
  }
  70% {
    transform: rotate(1.5deg);
  }
  100% {
    transform: rotate(0);
  }
}
.k {
  display: block;
  font: 500 9px/1 var(--font-mono);
  letter-spacing: 0.16em;
  color: var(--color-text-muted);
}
.n {
  display: block;
  margin-top: 4px;
  font: 600 26px/30px var(--font-mono);
  letter-spacing: 0.04em;
}
.c {
  display: inline-block;
  margin-top: 4px;
  padding: 0 6px;
  font: 600 10px/16px var(--font-mono);
  letter-spacing: 0.12em;
  box-shadow: inset 0 0 0 1px var(--edge-k);
}
.holes {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  align-items: center;
  font: 400 10px/1 var(--font-mono);
  color: var(--color-text-muted);
}
.holes i {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px var(--edge-lo);
}
.holes i.p {
  background: var(--desk);
  box-shadow: inset 0 1px 2px #000;
}
.rel {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.rel .k,
.rel .holes {
  color: inherit;
}
.rel .c {
  background: var(--color-title);
  color: var(--color-title-text);
  box-shadow: none;
}
@media (prefers-reduced-motion: reduce) {
  .badge:hover,
  .badge.swing {
    animation: none;
  }
}
</style>
