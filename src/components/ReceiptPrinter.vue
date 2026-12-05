<script setup lang="ts">
import { cst, dailyText, reducedMotion, useDaily } from '~/logics/machine'

// Daily as a receipt printer: FEED prints the next intercept, TEAR rips the strip off and starts a new one
const props = withDefaults(defineProps<{ n?: number }>(), { n: 2 })
const daily = useDaily()

const printed = ref<number[]>([])
let at = 0
const strip = ref<HTMLElement>()
const roll = ref<HTMLElement>()
const height = ref(0)
const animate = ref(false)
const torn = ref(false)

const items = computed(() => printed.value.map(i => daily.value[i % daily.value.length]).filter(Boolean).map(p => ({
  id: p.id,
  at: cst(p.datetime),
  t: dailyText(p).slice(0, 64),
})))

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
function feed() {
  if (!daily.value.length)
    return
  animate.value = true
  printed.value = [...printed.value, at++]
  size()
}
function tear() {
  if (torn.value)
    return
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
      <span class="nm">INTERCEPT · DAILY</span>
      <span class="btns">
        <button title="Print the next one" @click="feed">FEED</button>
        <button title="Tear it off" @click="tear">TEAR</button>
      </span>
      <span class="led" :class="{ on: daily.length }" />
      <span class="slot" />
    </div>
    <div ref="strip" class="strip" :class="{ torn, animate }" :style="{ height: `${height}px` }">
      <div ref="roll" class="roll">
        <div class="h">
          @PSEUDOYULIFE
        </div>
        <hr>
        <RouterLink v-for="(it, i) in items" :key="`${it.id}-${i}`" :to="`/daily/${it.id}`" class="it">
          <time>{{ it.at.slice(0, 10) }} {{ it.at.slice(11, 16) }} · #{{ it.id }}</time>{{ it.t }}
        </RouterLink>
      </div>
    </div>
    <p v-if="!daily.length" class="idle">
      waiting for the channel…
    </p>
  </div>
</template>

<style scoped>
.printer {
  width: 230px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.body {
  position: relative;
  z-index: 2;
  width: 230px;
  height: 64px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 10px 12px;
  background: linear-gradient(#2e2c27, #141311);
  border: 1px solid #000;
  box-shadow: inset 1px 1px #4a463d;
}
.nm {
  font: 600 10px/1 var(--font-mono);
  letter-spacing: 0.18em;
  color: #8b8b88;
}
.btns {
  display: flex;
  gap: 6px;
}
.btns button {
  height: 18px;
  padding: 0 6px;
  font: 600 9px/1 var(--font-mono);
  letter-spacing: 0.12em;
  color: #c9c9c6;
  background: linear-gradient(#3c3a34, #24221e);
  border: 1px solid #000;
  box-shadow: inset 1px 1px #57534a;
  cursor: pointer;
}
.btns button:hover {
  color: #f2e02a;
}
.btns button:active {
  box-shadow: inset 1px 1px #000;
  transform: translateY(1px);
}
.led {
  margin-top: 2px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #3b4a3e;
}
.led.on {
  background: #5ec98b;
  box-shadow: 0 0 6px #5ec98b;
}
.slot {
  position: absolute;
  left: 22px;
  right: 22px;
  bottom: 10px;
  height: 4px;
  background: #000;
  box-shadow: 0 1px #4a463d;
}
.strip {
  position: relative;
  z-index: 1;
  width: 186px;
  margin-top: -6px;
  overflow: hidden;
}
.strip.animate {
  transition: height 900ms steps(18);
}
.roll {
  position: relative;
  margin-bottom: 7px;
  padding: 14px 12px 12px;
  background: #fbfaf5;
  font: 400 11px/16px var(--font-mono);
  color: #2a2823;
}
.roll::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  height: 7px;
  background:
    linear-gradient(135deg, #fbfaf5 50%, transparent 50%) 0 0 / 12px 12px repeat-x,
    linear-gradient(225deg, #fbfaf5 50%, transparent 50%) 0 0 / 12px 12px repeat-x;
}
.h {
  text-align: center;
  letter-spacing: 0.14em;
  font-weight: 600;
}
hr {
  border: 0;
  border-top: 1px dashed #8c8471;
  margin: 8px 0;
}
.it {
  display: block;
  margin-bottom: 8px;
  color: inherit;
  text-decoration: none;
}
.it:hover {
  background: #f2e02a;
}
.it time {
  display: block;
  color: #6b6555;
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
@media (prefers-reduced-motion: reduce) {
  .strip.animate {
    transition: none;
  }
  .torn {
    animation: none;
  }
}
</style>
