<script lang="ts">
import type { Read } from '~/logics/reads'
import { found } from '~/logics/finds'
import { countWords, verdict } from '~/logics/reads'

// a record's progress outlives its component (a look switch remounts the page), until the record is closed
const kept = new Map<string, { seen: Set<number>, active: number, done: { min: number, line: string } | null }>()
</script>

<script setup lang="ts">
// The end of a record: once the reader has really gone through it (nine of its ten tenths seen on the way down, and
// not faster than 2,000 words a minute) it is stamped complete, with the time actually spent reading. The second line
// compares with this browser's own earlier reads, kept here and never sent
const props = defineProps<{ article?: HTMLElement, path: string }>()

const reads = useLocalStorage<Read[]>('machine.reads', [])
const words = ref(0)
const k = kept.get(props.path) ?? {
  seen: new Set<number>(),
  active: 0,
  done: null,
}
kept.set(props.path, k)
const seen = ref(k.seen)
const active = ref(k.active)
const done = ref(k.done)
watch(active, v => k.active = v)
const root = ref<HTMLElement>()
const atEnd = useElementVisibility(root)

// reading time: the page visible and the reader moving at least every 45 s
let last = Date.now()
const touch = () => last = Date.now()
useEventListener([
  'scroll',
  'pointermove',
  'keydown',
  'touchstart',
], touch, { passive: true })
useIntervalFn(() => {
  if (!done.value && document.visibilityState === 'visible' && Date.now() - last < 45e3)
    active.value += 1000
}, 1000)

// which tenths of the article have been in view
function look() {
  const a = props.article
  if (!a || done.value)
    return
  const r = a.getBoundingClientRect()
  if (r.height <= 0)
    return
  const from = Math.max(0, -r.top / r.height)
  const to = Math.min(1, (innerHeight - r.top) / r.height)
  for (let k = Math.floor(from * 10); k < Math.ceil(to * 10); k++)
    seen.value.add(k)
}
useEventListener('scroll', look, { passive: true })

watch(() => props.article, (a) => {
  words.value = a
    ? countWords(a.textContent || '')
    : 0
  look()
}, { immediate: true })

const share = computed(() => Math.min(100, seen.value.size * 10))
watch([atEnd, active], () => {
  look()
  if (done.value || !atEnd.value || !words.value || seen.value.size < 9)
    return
  if (active.value < Math.max(10e3, words.value / 2000 * 6e4))
    return
  const cur: Read = {
    p: props.path,
    w: words.value,
    ms: active.value,
    at: Date.now(),
  }
  done.value = {
    min: Math.max(1, Math.round(active.value / 6e4)),
    line: verdict(reads.value, cur),
  }
  k.done = done.value
  reads.value = [...reads.value, cur].slice(-60)
  found('record-complete')
})
</script>

<template>
  <div ref="root" class="rcd" :class="{ on: done }" aria-live="polite">
    <template v-if="done">
      <b>RECORD COMPLETE · {{ words.toLocaleString('en') }} WORDS IN {{ done.min }} MIN</b>
      <span>{{ done.line }}</span>
    </template>
    <template v-else-if="words">
      <b>RECORD OPEN · {{ words.toLocaleString('en') }} WORDS · {{ share }}% SEEN</b>
      <span>READ IT THROUGH TO CLOSE IT</span>
    </template>
  </div>
</template>

<style scoped>
.rcd {
  min-height: 40px;
  margin-bottom: 24px;
  display: grid;
  align-content: start;
  gap: 2px;
  font: var(--type-label);
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}
.rcd b {
  font-weight: 500;
}
.rcd.on b {
  justify-self: start;
  padding: 0 6px;
  font-weight: 600;
  color: var(--color-title-text);
  background: var(--color-title);
}
.rcd.on span {
  color: var(--color-text);
}
</style>
