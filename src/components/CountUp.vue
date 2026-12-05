<script setup lang="ts">
import { reducedMotion } from '~/logics/machine'

// A number that counts up from 0 the first time it is on screen (the portfolio's count-up). The server renders the
// final value, so without script, or with reduced motion, it just reads; prefix and suffix stay put
const props = withDefaults(defineProps<{
  value: number
  prefix?: string
  suffix?: string
  /** ms */
  duration?: number
}>(), { prefix: '', suffix: '', duration: 750 })

const el = ref<HTMLElement>()
const shown = ref(props.value)
const state = ref<'run' | 'lock'>()
let done = false

const { stop } = useIntersectionObserver(el, ([entry]) => {
  if (!entry?.isIntersecting || done)
    return
  done = true
  stop()
  if (reducedMotion())
    return
  const t0 = performance.now()
  state.value = 'run'
  const tick = (t: number) => {
    const k = Math.min(1, (t - t0) / props.duration)
    shown.value = Math.round(props.value * (1 - (1 - k) ** 3))
    if (k < 1)
      return requestAnimationFrame(tick)
    state.value = 'lock'
    setTimeout(() => state.value = undefined, 420)
  }
  shown.value = 0
  requestAnimationFrame(tick)
}, { threshold: 0.4 })
</script>

<template>
  <span ref="el" :data-count="state">{{ prefix }}{{ shown.toLocaleString('en-US') }}{{ suffix }}</span>
</template>
