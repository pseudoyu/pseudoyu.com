<script setup lang="ts">
import { findsOf, openFile } from '~/logics/finds'
import { foundCount, TOTAL } from '~/logics/finds-list'

// The footer's tally of anomalies found; it opens the file. The server prints dots where the count goes
const mounted = useMounted()
const n = computed(() => mounted.value
  ? findsOf(foundCount(), TOTAL)
  : `${'·'.repeat(String(TOTAL).length)}/${TOTAL}`)
</script>

<template>
  <button class="a anom" title="Your file" @click="openFile">
    · Anomalies {{ n }}
  </button>
</template>

<style scoped>
.anom {
  padding: 0;
  background: none;
  border: 0;
  font: 400 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-muted);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.anom:hover {
  color: var(--color-text);
  text-decoration: underline;
}
@media (pointer: coarse) {
  .anom {
    min-height: var(--ctl-touch);
  }
}
</style>
