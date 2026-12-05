<script setup lang="ts">
import { channels, railCur as cur, railItems as found, railSide, reducedMotion } from '~/logics/machine'

// The channel rail (the portfolio's): a numbered list of the page's sections, the one across the middle of the screen
// marked. Its sections are the heads marked data-ch and an article's h2 (its h3 too when there are fewer than three);
// a page can hand it its own list instead (channels). Where it sits goes by the page and the width, one place at a
// time: 1440 and up on the desk left of the window (App's, the one that looks for the sections); on a record, 1100 up
// beside the text, so the reading column has its outline next to it instead of empty window, and narrower as a
// folded Contents under its head (WrapperPost's)
const props = withDefaults(defineProps<{ place?: 'desk' | 'side' | 'fold' }>(), { place: 'desk' })

const route = useRoute()
const wide = useMediaQuery('(min-width: 1440px)')
const mid = useMediaQuery('(min-width: 1100px)')
const fold = ref<HTMLDetailsElement>()

function label(el: HTMLElement) {
  return el.dataset.ch || (el.textContent || '').replace(/^#\s*|\s*#$/g, '').trim()
}
function scan() {
  const main = document.querySelector('main')
  if (!main)
    return
  const pick = (deep: boolean) => Array.from(main.querySelectorAll<HTMLElement>(deep
    ? '[data-ch], article .prose :is(h2, h3)[id]'
    : '[data-ch], article .prose h2[id]'))
  let els = pick(false)
  if (els.length < 3)
    els = pick(true)
  // a head keeps its own number (an article's h2 its place among them); the rows under a head go unnumbered
  let h2 = 0
  found.value = els.filter(el => el.id).map(el => ({
    id: el.id,
    label: label(el),
    no: el.dataset.no || (el.tagName === 'H2'
      ? String(++h2).padStart(2, '0')
      : ''),
  }))
  update()
}
function update() {
  let c = found.value[0]?.id || ''
  for (const ch of found.value) {
    const el = document.getElementById(ch.id)
    if (el && el.getBoundingClientRect().top < window.innerHeight / 2)
      c = ch.id
  }
  cur.value = c
}
function go(id: string) {
  fold.value?.removeAttribute('open')
  document.getElementById(id)?.scrollIntoView({
    behavior: reducedMotion()
      ? 'auto'
      : 'smooth',
  })
  history.replaceState(history.state, '', `#${id}`)
}

let timers: ReturnType<typeof setTimeout>[] = []
if (props.place === 'desk') {
  const { y } = useWindowScroll()
  watch(y, update)
  watch(() => route.path, () => {
    timers.forEach(clearTimeout)
    found.value = []
    // markdown renders at once; lists that wait on data a little later
    timers = [0, 400, 1500].map(ms => setTimeout(scan, ms))
  }, { immediate: true })
}
onUnmounted(() => timers.forEach(clearTimeout))
if (props.place === 'side') {
  railSide.value++
  onUnmounted(() => railSide.value--)
}

const shown = computed(() => (props.place === 'desk'
  ? wide.value && railSide.value === 0
  : props.place === 'side'
    ? mid.value
    : !mid.value) && (channels.value
  ? channels.value.length >= 3
  : found.value.length >= 3))
const pad = (i: number) => String(i + 1).padStart(2, '0')
</script>

<template>
  <details v-if="shown && place === 'fold'" ref="fold" class="rail-fold" print:hidden>
    <summary class="btn">
      Contents <span>{{ found.length }}</span>
    </summary>
    <ol>
      <li v-for="c in found" :key="c.id" :class="{ sub: !c.no }">
        <a :href="`#${c.id}`" :aria-current="c.id === cur ? 'location' : undefined" @click.prevent="go(c.id)"><b>{{ c.no || '–' }}</b>{{ c.label }}</a>
      </li>
    </ol>
  </details>
  <nav v-else-if="shown" class="rail" :class="place" aria-label="On this page" print:hidden>
    <p>{{ place === 'side' ? 'Contents' : 'Channels' }}</p>
    <template v-if="channels">
      <RouterLink v-for="(c, i) in channels" :key="c.to" :to="c.to" :aria-current="c.on ? 'location' : undefined" :title="c.label">
        <b>{{ pad(i) }}</b><span>{{ c.label }}</span>
      </RouterLink>
    </template>
    <template v-else>
      <a
        v-for="c in found" :key="c.id" :href="`#${c.id}`" :title="c.label" :class="{ sub: !c.no }"
        :aria-current="c.id === cur ? 'location' : undefined" @click.prevent="go(c.id)"
      ><b>{{ c.no || '–' }}</b><span>{{ c.label }}</span></a>
    </template>
  </nav>
</template>
