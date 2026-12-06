<script setup lang="ts">
import { findNotice, findsOf, openFile } from '~/logics/finds'
import { FINDS, TOTAL } from '~/logics/finds-list'

// One find, logged: the Machine's record card (Title Case field, CAPS value) drops out of the top line for 2.4 s,
// hanging under its right end, so it never pushes or covers the strip's own cells. A click opens the file
const name = computed(() => FINDS.find(f => f.id === findNotice.value?.id)?.name ?? '')
</script>

<template>
  <span class="find-live" aria-live="polite">
    <Transition name="find">
      <button v-if="findNotice" :key="findNotice.key" class="find" title="Open your file" @click="openFile">
        <b>{{ name }}</b>
        <span>Category: <i>ANOMALY</i> · <i>{{ findsOf(findNotice.n, TOTAL) }}</i></span>
      </button>
    </Transition>
  </span>
</template>

<style scoped>
.find-live {
  display: contents;
}
/* a black plate, cream type: a notice is no one the Machine knows, so no yellow */
.find {
  position: absolute;
  top: 100%;
  right: 8px;
  max-width: calc(100% - 16px);
  display: grid;
  justify-items: start;
  padding: 4px 10px;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  text-align: left;
  background: var(--bar-bg);
  color: var(--bar-text);
  border: 0;
  box-shadow:
    inset 0 0 0 1px var(--bar-line),
    3px 3px 0 rgba(0, 0, 0, 0.25);
  cursor: pointer;
}
.find > * {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.find b {
  font-weight: 600;
}
.find span {
  opacity: 0.72;
}
.find i {
  font-style: normal;
}
/* it opens downward from under the line, so it never crosses the strip's cells */
.find-enter-active {
  transition: clip-path 120ms var(--ease-mark);
}
.find-enter-from {
  clip-path: inset(0 0 100% 0);
}
@media (pointer: coarse) {
  .find {
    min-height: var(--ctl-touch);
    align-content: center;
  }
}
@media (prefers-reduced-motion: reduce) {
  .find-enter-active {
    transition: none;
  }
  .find-enter-from {
    clip-path: none;
  }
}
</style>
