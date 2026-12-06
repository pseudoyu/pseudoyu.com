<script setup lang="ts">
import type { Sim } from '~/logics/branches'

// SIMULATE's If-Then-Else on the glass (branches.ts): the branches come up one by one, then all but the taken one dim.
// CSS only and once; reduced motion shows the end
const { data } = defineProps<{ data: Sim }>()
function key(i: number) {
  return i === 0
    ? 'IF'
    : i === data.branches.length - 1
      ? 'ELSE'
      : 'ELSE IF'
}
const pad = (n: number) => `R-${String(n).padStart(3, '0')}`
</script>

<template>
  <div class="sim">
    <p class="root">
      IF-THEN-ELSE · {{ data.day }} · {{ data.runs.toLocaleString('en-US') }} RUN{{ data.runs === 1 ? '' : 'S' }}
    </p>
    <ol>
      <li v-for="(b, i) in data.branches" :key="b.no" :class="{ taken: b.taken }" :style="{ '--i': i }">
        <b class="k">{{ key(i) }}</b>
        <span class="r">{{ pad(b.no) }} · P {{ b.p.toFixed(2) }}</span>
        <span class="v">{{ b.taken ? '◄ TAKEN' : 'DROPPED' }}</span>
        <span class="t">{{ b.title }}</span>
        <span class="then">THEN {{ b.then }}{{ b.today ? ` · THIS DAY ${b.today}` : '' }}</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.sim {
  margin: 4px 0 6px;
}
.root {
  margin: 0;
  color: var(--color-term-dim);
}
ol {
  margin: 0;
  padding: 0 0 0 6px;
  list-style: none;
}
/* each branch hangs off the trunk: a line down the left, a tick into the branch */
li {
  position: relative;
  display: grid;
  grid-template-columns: 8ch minmax(0, 1fr) auto;
  column-gap: 8px;
  padding: 4px 0 4px 14px;
  animation: sim-in 160ms calc(var(--i) * 160ms) both;
}
li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-left: 1px solid var(--color-term-dim);
}
li:last-child::before {
  bottom: auto;
  height: 14px;
}
li::after {
  content: '';
  position: absolute;
  left: 0;
  top: 14px;
  width: 9px;
  border-top: 1px solid var(--color-term-dim);
}
.k {
  font-weight: 600;
}
.v {
  text-align: right;
  color: var(--color-term-dim);
}
.t,
.then {
  grid-column: 2 / -1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.then {
  color: var(--color-term-dim);
}
/* the one taken keeps its light; the rest fade once all are drawn */
.taken .v,
.taken .then {
  color: var(--color-term-text);
}
.taken .r {
  color: var(--color-term-accent);
}
li:not(.taken) {
  animation:
    sim-in 160ms calc(var(--i) * 160ms) both,
    sim-drop 240ms 760ms forwards;
}
@keyframes sim-in {
  from {
    opacity: 0;
    clip-path: inset(0 100% 0 0);
  }
  to {
    opacity: 1;
    clip-path: inset(0);
  }
}
@keyframes sim-drop {
  to {
    opacity: 0.45;
  }
}
@media (prefers-reduced-motion: reduce) {
  li {
    animation: none;
  }
  li:not(.taken) {
    animation: none;
    opacity: 0.45;
  }
}
</style>
