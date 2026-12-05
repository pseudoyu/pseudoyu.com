<script setup lang="ts">
import { isDark } from '~/logics'
import { machineView, notice, paletteOpen, samaritanOn, SECTIONS, useVisitor } from '~/logics/machine'

// The desk's own black strip: where you are, who you are to it, and the two looks
const route = useRoute()
const { no, cls } = useVisitor()

function on(to: string) {
  return route.path === to || route.path.startsWith(`${to}/`) || (to === '/posts' && /^\/(?:zh|notes)\//.test(route.path))
}

// how far into a record: shown on posts only
const isPost = computed(() => /^\/(?:posts|notes)\/.+|^\/zh\/\d{4}\//.test(route.path))
const { y } = useWindowScroll()
const { height } = useWindowSize()
const progress = computed(() => {
  // read the scroll first: the page is still short on the first run, and this must keep tracking it
  const top = y.value
  if (typeof document === 'undefined' || !isPost.value)
    return 0
  const total = document.documentElement.scrollHeight - height.value
  return total > 0
    ? Math.min(100, Math.round(top / total * 100))
    : 0
})
function setDark(v: boolean) {
  isDark.value = v
}
function openPalette() {
  paletteOpen.value = true
}
</script>

<template>
  <header class="sl" print:hidden>
    <RouterLink class="brand" to="/" title="pseudoyu.com" data-lock="">
      <i class="mark" aria-hidden="true" />
      <span v-if="samaritanOn">SAMARITAN</span>
      <span v-else-if="machineView">ITS VIEW · WATCHING PSEUDOYU</span>
      <span v-else>PSEUDOYU</span>
    </RouterLink>
    <nav class="secs" aria-label="Sections">
      <RouterLink v-for="[name, to] in SECTIONS" :key="to" :to="to" class="nav" :class="{ on: on(to) }">
        {{ name }}
      </RouterLink>
    </nav>
    <span class="grow" />
    <component
      :is="notice.to ? 'RouterLink' : 'span'"
      v-if="notice"
      :key="notice.key"
      class="notice"
      :to="notice.to"
    >
      {{ notice.text }}
    </component>
    <span v-if="isPost" class="cell read">READ <b>{{ progress }}%</b></span>
    <span class="cell vis">VISITOR <b>{{ no }}</b> · {{ cls }}</span>
    <button class="cell" title="Search and commands (⌘K)" @click="openPalette">
      <span class="lt-sm:hidden">⌘K</span> <b>&gt;#</b>
    </button>
    <span class="looks" role="group" aria-label="Look">
      <button :class="{ on: !isDark }" :aria-pressed="!isDark" @click="setDark(false)">Paper</button>
      <button :class="{ on: isDark }" :aria-pressed="isDark" @click="setDark(true)">Screen</button>
    </span>
  </header>
</template>

<style scoped>
.sl {
  position: sticky;
  top: 0;
  z-index: 40;
  height: 28px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  background: var(--bar-bg);
  color: var(--bar-text);
  box-shadow: inset 0 -1px var(--bar-line);
  font: 400 13px/18px var(--font-body);
  white-space: nowrap;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-right: 12px;
  font: 600 12px/18px var(--font-mono);
  letter-spacing: 0.16em;
  color: var(--bar-brand);
  text-decoration: none;
}
.secs {
  display: flex;
}
.nav {
  height: 22px;
  padding: 0 9px;
  display: inline-flex;
  align-items: center;
  color: var(--bar-dim);
  text-decoration: none;
}
.nav:hover,
.nav.on {
  color: var(--bar-text);
}
.nav.on {
  box-shadow: inset 0 -2px var(--bar-brand);
}
.cell,
.notice {
  height: 20px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--bar-dim);
  border: 1px solid;
  border-color: var(--bar-well);
  background: none;
}
.cell b {
  font-weight: 500;
  color: var(--bar-text);
}
button.cell {
  cursor: pointer;
}
button.cell:hover {
  color: var(--bar-text);
}
.notice {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  display: block;
  line-height: 18px;
  background: var(--color-sel);
  color: var(--color-on-sel);
  border-color: var(--color-sel);
  font-weight: 600;
  text-decoration: none;
}
a.notice {
  animation: ring 1.2s infinite;
}
@keyframes ring {
  0%,
  60%,
  100% {
    transform: none;
  }
  65% {
    transform: rotate(-3deg);
  }
  70% {
    transform: rotate(3deg);
  }
  75% {
    transform: rotate(-2deg);
  }
}
.looks {
  display: inline-flex;
  margin-left: 6px;
}
.looks button {
  height: 20px;
  padding: 0 8px;
  margin-left: -1px;
  display: inline-flex;
  align-items: center;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--bar-dim);
  border: 1px solid var(--bar-line);
  background: none;
  cursor: pointer;
}
.looks button:hover {
  color: var(--bar-text);
}
.looks button.on {
  background: var(--color-sel);
  color: var(--color-on-sel);
  border-color: var(--color-sel);
  font-weight: 600;
}
html.sam .looks button.on {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
@media (max-width: 1100px) {
  .secs {
    display: none;
  }
}
/* the status line keeps the brand, the notice, ># and the look switch on a phone */
@media (max-width: 1023px) {
  .vis {
    display: none;
  }
}
@media (max-width: 767px) {
  .read {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  a.notice {
    animation: none;
  }
}
</style>
