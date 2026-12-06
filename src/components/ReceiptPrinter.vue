<script setup lang="ts">
import { dailyText, jst, reducedMotion, useDaily } from '~/logics/machine'
import { sfx } from '~/logics/sound'
import { dailyAt } from '../../api/daily/_shared'

// Daily as a receipt printer: FEED prints the next intercept, TEAR rips the strip off and starts a new one
const props = withDefaults(defineProps<{ n?: number }>(), { n: 2 })
const daily = useDaily()

// an intercept by its place in the feed, or a clue slip's text
const printed = ref<(number | string)[]>([])
let at = 0
let feeds = 0
const strip = ref<HTMLElement>()
const roll = ref<HTMLElement>()
const height = ref(0)
const animate = ref(false)
const torn = ref(false)

const items = computed(() => printed.value.flatMap((i) => {
  if (typeof i === 'string') {
    return [
      { id: 'clue', at: '', t: i, clue: true },
    ]
  }
  const p = daily.value[i % daily.value.length]
  if (!p)
    return []
  return [
    {
      id: String(p.id),
      at: jst(p.datetime),
      t: dailyText(p).slice(0, 64),
      clue: false,
    },
  ]
}))

function size() {
  nextTick(() => {
    if (roll.value)
      height.value = roll.value.scrollHeight + 7
  })
}
function fresh(n: number) {
  printed.value = Array.from({ length: n }, () => at++)
  size()
}
// the strip holds five; past that the oldest goes, so FEED never pushes the desk down
function feed() {
  if (!daily.value.length || torn.value)
    return
  sfx('feed')
  animate.value = true
  // one FEED in five prints a clue to an anomaly not yet found instead
  if (++feeds % 5 === 0) {
    import('~/logics/finds-list').then(({ clueSlip }) => {
      printed.value = [...printed.value, clueSlip() || at++].slice(-5)
      size()
    })
    return
  }
  printed.value = [...printed.value, at++].slice(-5)
  size()
}
function tear() {
  if (torn.value)
    return
  sfx('tear')
  torn.value = true
  setTimeout(() => {
    torn.value = false
    animate.value = false
    height.value = 0
    requestAnimationFrame(() => {
      animate.value = !reducedMotion()
      fresh(1)
    })
  }, reducedMotion()
    ? 0
    : 720)
}
// the first strip is already printed when you arrive
watch(() => daily.value.length, (n) => {
  if (n && !printed.value.length)
    fresh(props.n)
}, { immediate: true })
</script>

<template>
  <div class="printer">
    <div class="body">
      <div class="row">
        <span class="name">PSEUDOYU <i>DAILY</i></span>
        <span class="led" :class="{ on: daily.length }" :title="daily.length ? 'Receiving' : 'No signal'" />
      </div>
      <div class="row">
        <span class="note">INTERCEPTS</span>
        <span class="btns">
          <button title="Print the next one" @click="feed">FEED</button>
          <button title="Tear it off" @click="tear">TEAR</button>
        </span>
      </div>
      <span class="slot" />
    </div>
    <div ref="strip" class="strip" :class="{ torn, animate }" :style="{ height: `${height}px` }">
      <div ref="roll" class="roll">
        <div class="h">
          @PSEUDOYULIFE
        </div>
        <hr>
        <template v-for="(it, i) in items" :key="`${it.id}-${i}`">
          <p v-if="it.clue" class="it clue">
            {{ it.t }}
          </p>
          <RouterLink v-else :to="dailyAt(it.id)" class="it">
            <time>{{ it.at.slice(0, 10) }} {{ it.at.slice(11, 16) }} · #{{ it.id }}</time>{{ it.t }}
          </RouterLink>
        </template>
      </div>
    </div>
    <p v-if="!daily.length" class="idle">
      waiting for the channel…
    </p>
  </div>
</template>

<style scoped>
/* the CRT's case and keys: the hardware's plastic, a 2px bevel lit from the top-left, a sunken slot the paper comes out of */
.printer {
  --case-hi: var(--plastic-hi);
  --case-lo: var(--color-plastic-edge);
  --case-ink: var(--color-text-secondary);
  width: 230px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.body {
  position: relative;
  z-index: 2;
  width: 230px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
  background: linear-gradient(170deg, var(--plastic-a), var(--plastic-b) 70%, var(--plastic-c));
  border: 1px solid var(--edge-k);
  box-shadow:
    inset 2px 2px var(--case-hi),
    inset -2px -2px var(--case-lo);
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.name {
  font: 600 11px/14px var(--font-mono);
  letter-spacing: 0.2em;
  color: var(--case-ink);
  text-shadow: 0 1px var(--case-hi);
  white-space: nowrap;
}
.name i {
  font-style: normal;
  font-weight: 400;
  letter-spacing: 0.08em;
}
.note {
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.12em;
  color: var(--color-text-muted);
}
.led {
  width: 8px;
  height: 8px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
}
.led.on {
  background: var(--color-text);
}
.btns {
  display: flex;
  gap: 6px;
}
.btns button {
  height: 24px;
  padding: 0 8px;
  font: 600 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text);
  background: linear-gradient(var(--face-a), var(--face-b));
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
  cursor: pointer;
}
.btns button:hover {
  background: linear-gradient(var(--face-hover-a), var(--face-hover-b));
}
.btns button:active {
  background: var(--face-press);
  box-shadow: var(--press);
}
.slot {
  height: 8px;
  margin: 2px 8px 0;
  background: var(--color-title);
  border: 1px solid;
  border-color: var(--well-edge);
}
.strip {
  position: relative;
  z-index: 1;
  width: 190px;
  overflow: hidden;
}
.strip.animate {
  transition: height 900ms steps(18);
}
.roll {
  position: relative;
  margin-bottom: 7px;
  padding: 12px 12px 12px;
  background: var(--color-surface);
  box-shadow:
    inset 1px 0 var(--edge-k),
    inset -1px 0 var(--edge-k);
  font: 400 11px/16px var(--font-mono);
  color: var(--color-text);
}
/* the torn edge */
.roll::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  height: 7px;
  background:
    linear-gradient(135deg, var(--color-surface) 50%, transparent 50%) 0 0 / 12px 12px repeat-x,
    linear-gradient(225deg, var(--color-surface) 50%, transparent 50%) 0 0 / 12px 12px repeat-x;
}
.h {
  text-align: center;
  letter-spacing: 0.14em;
  font-weight: 600;
}
hr {
  border: 0;
  border-top: 1px dashed var(--edge-lo);
  margin: 8px 0;
}
html.dark hr {
  border-top-color: var(--edge-k);
}
.it {
  display: block;
  margin-bottom: 8px;
  color: inherit;
  text-decoration: none;
}
.it:last-child {
  margin-bottom: 0;
}
.clue {
  padding: 6px 4px;
  border: 1px dashed var(--edge-lo);
  text-align: center;
  font-weight: 600;
  letter-spacing: 0.04em;
}
a.it:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.it time {
  display: block;
  color: var(--color-text-muted);
}
.it:hover time {
  color: inherit;
}
.torn {
  animation: tear 700ms cubic-bezier(0.5, 0, 0.9, 0.5) forwards;
}
@keyframes tear {
  to {
    transform: translate(30px, 160px) rotate(14deg);
    opacity: 0;
  }
}
.idle {
  margin-top: 10px;
  font: 400 11px/16px var(--font-mono);
  color: var(--color-text-muted);
}
@media (max-width: 720px), (pointer: coarse) {
  .btns button {
    height: 44px;
    padding: 0 14px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .strip.animate {
    transition: none;
  }
  .torn {
    animation: none;
  }
}
</style>
