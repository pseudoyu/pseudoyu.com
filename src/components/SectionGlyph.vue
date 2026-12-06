<script setup lang="ts">
import { glyph } from '~/logics/glyphs'
import { corners } from '~/logics/machine'

// One small line drawing per section inside a scan frame of four corner marks. Two layers:
// a faint base and a second pass in the accent, traced while the glyph or a .glyph-host around it is under the
// pointer, when the frame closes in too (machine.css). Decorative.
const props = withDefaults(defineProps<{
  name: string
  /** height in px */
  size?: number
}>(), { size: 56 })

const art = computed(() => glyph(props.name))
const lock = corners(2, -4, 60, 56, 6)
</script>

<template>
  <svg
    class="sect-glyph" :height="size" :width="Math.round(size * 62 / 58)" viewBox="1 -5 62 58"
    aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"
  >
    <g class="g-art" v-html="art" />
    <g class="g-ink" v-html="art" />
    <path class="g-lock" stroke-linecap="square" stroke-linejoin="miter" :d="lock" />
  </svg>
</template>
