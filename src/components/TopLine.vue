<script setup lang="ts">
import { iconFor, machineView, notice, paletteOpen, samaritanOn, SECTIONS, useVisitor } from '~/logics/machine'

// The desk's own black strip (the theme's .bar): where you are, who you are to it, and the look (Asakusa's sky)
defineProps<{ read?: number }>()
const route = useRoute()
const { no, cls } = useVisitor()

function on(to: string) {
  return route.path === to || route.path.startsWith(`${to}/`) || (to === '/posts' && /^\/(?:zh|notes)\//.test(route.path))
}

function openPalette() {
  paletteOpen.value = true
}

// the phone's Menu closes once a link in it is followed
const menu = ref<HTMLDetailsElement>()
watch(() => route.path, () => menu.value?.removeAttribute('open'))
const MORE = [
  ['About', '/about'],
  ['Friends', '/friends'],
  ['Sponsors', '/sponsors-list'],
] as const
</script>

<template>
  <header class="bar" print:hidden>
    <RouterLink class="brand" to="/" title="pseudoyu.com" data-lock="">
      <i aria-hidden="true" />
      <span v-if="samaritanOn">SAMARITAN</span>
      <span v-else-if="machineView">ITS VIEW<span class="watch"> · WATCHING PSEUDOYU</span></span>
      <span v-else>PSEUDOYU</span>
    </RouterLink>
    <nav class="navs" aria-label="Sections">
      <RouterLink v-for="[name, to] in SECTIONS" :key="to" :to="to" class="nav" :class="{ on: on(to) }">
        {{ name }}
      </RouterLink>
    </nav>
    <span class="grow" />
    <component
      :is="notice.to ? 'RouterLink' : 'span'"
      v-if="notice"
      :key="notice.key"
      class="cell notice"
      :to="notice.to"
    >
      {{ notice.text }}
    </component>
    <span v-if="read !== undefined" class="cell read">Read <b>{{ read }}%</b></span>
    <span class="cell wide">Visitor <b>{{ no }}</b> · {{ cls }}</span>
    <button class="cell" title="Search and commands (⌘K)" @click="openPalette">
      <span class="k">⌘K</span> <b>&gt;#</b>
    </button>
    <SkyDial />
    <details ref="menu" class="menu">
      <summary>Menu</summary>
      <nav class="menu-items" aria-label="Sections">
        <RouterLink v-for="[name, to] in [...SECTIONS, ...MORE]" :key="to" :to="to" class="nav" :class="{ on: on(to) }">
          <img class="ico" :src="iconFor(to)" alt="" width="16" height="16">{{ name }}
        </RouterLink>
      </nav>
    </details>
  </header>
</template>

<style scoped>
.bar .cell.notice {
  min-width: 0;
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
  line-height: 18px;
  background: var(--color-sel);
  color: var(--color-on-sel);
  border-color: var(--color-sel);
  font-weight: 600;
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
@media (max-width: 1100px) and (min-width: 721px) {
  .bar .cell.read {
    display: none;
  }
}
@media (max-width: 720px) {
  .k,
  .watch {
    display: none;
  }
  .bar .cell.notice {
    max-width: 120px;
    height: 28px;
    line-height: 26px;
  }
}
@media (prefers-reduced-motion: reduce) {
  a.notice {
    animation: none;
  }
}
</style>
