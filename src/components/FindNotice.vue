<script setup lang="ts">
import { findNotice, openFile } from '~/logics/finds'
import { FINDS, TOTAL } from '~/logics/finds-list'

// One find, logged: a tag drops out of the top line for 2.4 s, hanging under its right end, so it never pushes or
// covers the strip's own cells. A click opens the file
const name = computed(() => FINDS.find(f => f.id === findNotice.value?.id)?.name ?? '')
</script>

<template>
  <span class="find-live" aria-live="polite">
    <Transition name="find">
      <button v-if="findNotice" :key="findNotice.key" class="find" title="Open your file" @click="openFile">
        ANOMALY LOGGED · {{ findNotice.n }}/{{ TOTAL }} · {{ name }}
      </button>
    </Transition>
  </span>
</template>

<style scoped>
.find-live {
  display: contents;
}
.find {
  position: absolute;
  top: 100%;
  right: 8px;
  max-width: calc(100% - 16px);
  height: 24px;
  padding: 0 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 600 11px/24px var(--font-mono);
  letter-spacing: 0.06em;
  background: var(--color-sel);
  color: var(--color-on-sel);
  border: 0;
  box-shadow:
    inset 0 0 0 1px var(--mark-key),
    3px 3px 0 var(--edge-k);
  cursor: pointer;
}
/* sliding down it crosses the top line's cells: clicks go through to them until it hangs under the line */
.find-enter-active {
  transition: transform 120ms var(--ease-mark);
  pointer-events: none;
}
.find-enter-from {
  transform: translateY(-100%);
}
@media (pointer: coarse) {
  .find {
    height: var(--ctl-touch);
    line-height: var(--ctl-touch);
  }
}
@media (prefers-reduced-motion: reduce) {
  .find-enter-active {
    transition: none;
  }
}
</style>
