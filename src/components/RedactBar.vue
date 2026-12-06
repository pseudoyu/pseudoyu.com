<script setup lang="ts">
import { reducedMotion } from '~/logics/machine'

// A line of the admin's file blacked out, bar for bar the length of what it hides. Pressed and held (pointer, or
// Space / Enter held on the keyboard) for 0.8 s it is declassified; with a word, typing that word anywhere on the
// page does it too. The bars hold the room the text needs, so nothing moves when it shows
const props = defineProps<{
  lines: string[]
  /** what the bar is, for a screen reader while it is closed */
  label: string
  word?: string
}>()
const emit = defineEmits<{ open: [] }>()

const HOLD = 800
const open = ref(false)
const held = ref(false)
const text = ref<HTMLElement>()
let t: ReturnType<typeof setTimeout> | undefined

function reveal() {
  if (open.value)
    return
  clearTimeout(t)
  held.value = false
  open.value = true
  emit('open')
}
function down(e?: PointerEvent) {
  if (open.value || (e && e.button !== 0))
    return
  held.value = true
  t = setTimeout(() => {
    reveal()
    nextTick(() => text.value?.focus())
  }, HOLD)
}
function up() {
  clearTimeout(t)
  held.value = false
}
function key(e: KeyboardEvent) {
  if (e.key !== ' ' && e.key !== 'Enter')
    return
  e.preventDefault()
  if (e.type === 'keydown' && !e.repeat)
    down()
  else if (e.type === 'keyup')
    up()
}

// the word, typed with nothing to type into focused
let buf = ''
useEventListener('keydown', (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null
  if (!props.word || open.value || e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey)
    return
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))
    return
  buf = (buf + e.key.toLowerCase()).slice(-16)
  if (buf.endsWith(props.word))
    reveal()
})
onUnmounted(() => clearTimeout(t))
const still = computed(() => typeof window !== 'undefined' && reducedMotion())
</script>

<template>
  <span class="rdw" :class="{ open, held, still }">
    <span ref="text" class="tx" :aria-hidden="!open" tabindex="-1"><span v-for="l in lines" :key="l" class="ln"><span>{{ l }}</span></span></span>
    <button
      v-if="!open"
      type="button"
      class="hold"
      :aria-label="`${label}: classified. Press and hold to declassify`"
      @pointerdown="down"
      @pointerup="up"
      @pointercancel="up"
      @pointerleave="up"
      @keydown="key"
      @keyup="key"
      @contextmenu.prevent
    />
  </span>
</template>

<style scoped>
.rdw {
  position: relative;
  display: inline-grid;
  max-width: 100%;
  vertical-align: top;
}
.tx {
  display: grid;
  gap: 2px;
  outline-offset: 4px;
}
.ln span {
  font: 600 12px/18px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text);
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
/* closed: each line is a bar of ink its own length, the letters under it gone. Held, the bars take the focus colour
   from the left, in the time the hold takes */
.rdw:not(.open) .ln span {
  color: transparent;
  user-select: none;
  background: linear-gradient(var(--mark), var(--mark)) 0 0 / 0 100% no-repeat var(--redact-ink, var(--color-text));
  box-shadow: inset 0 0 0 1px var(--redact-edge, transparent);
}
.held:not(.still) .ln span {
  background-size: 100% 100%;
  transition: background-size 800ms linear;
}
.held.still .ln span {
  outline: 2px solid var(--mark);
}
.hold {
  position: absolute;
  inset: -4px -6px;
  cursor: pointer;
  background: transparent;
  border: 0;
  padding: 0;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
@media (pointer: coarse) {
  .hold {
    inset: auto -6px;
    top: 50%;
    min-height: 44px;
    height: calc(100% + 8px);
    transform: translateY(-50%);
  }
}
</style>

<style>
/* at night the ink is still ink: black bars with a hairline edge, not light blocks */
html.dark .rdw {
  --redact-ink: #000;
  --redact-edge: var(--edge-k);
}
</style>
