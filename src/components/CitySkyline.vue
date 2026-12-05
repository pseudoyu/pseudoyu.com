<script setup lang="ts">
import { corners } from '~/logics/machine'
import { SKYLINES, TARGET } from '~/logics/skylines'

// A city, drawn: its skyline in thin lines on a ruled ground, a target frame round its landmark, the code and
// coordinates over it. While a .glyph-host around it is under the pointer the line work is traced again
// (machine.css .scene). City level only, never anything finer. Decorative: the text beside it names the place
const props = defineProps<{ city: 'suqian' | 'hangzhou' | 'hku' | 'beijing' | 'tokyo' }>()

const PLACES: Record<typeof props.city, { code: string, lat: number, lon: number }> = {
  suqian: { code: 'SUQ', lat: 33.96, lon: 118.28 },
  hangzhou: { code: 'HGH', lat: 30.27, lon: 120.15 },
  hku: { code: 'HKG', lat: 22.32, lon: 114.17 },
  beijing: { code: 'BJS', lat: 39.9, lon: 116.4 },
  tokyo: { code: 'TYO', lat: 35.68, lon: 139.76 },
}
const GROUND = Array.from({ length: 21 }, (_, i) => `M${i * 24} 112 v${i % 5
  ? 3
  : 5}`).join(' ')

const place = computed(() => PLACES[props.city])
const coords = computed(() => {
  const { lat, lon } = place.value
  return `${Math.abs(lat).toFixed(2)}${lat >= 0
    ? 'N'
    : 'S'} ${Math.abs(lon).toFixed(2)}${lon >= 0
    ? 'E'
    : 'W'}`
})
// each drawing's ids are its own, so two on one page never share a pattern
const id = `sky-${props.city}-`
const art = computed(() => SKYLINES[props.city].replace(/(id="|url\(#|href="#)P/g, `$1${id}`))
const lock = computed(() => corners(...TARGET[props.city], 7))
</script>

<template>
  <figure class="scene" aria-hidden="true">
    <figcaption><span>{{ place.code }}</span><span>{{ coords }}</span></figcaption>
    <svg viewBox="0 -2 480 122" focusable="false" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
      <g class="sky-art"><g v-html="art" /><path stroke-width="0.9" :d="GROUND" /></g>
      <use class="sky-ink" :href="`#${id}t`" />
      <path class="sky-lock" stroke-linecap="square" :d="lock" />
    </svg>
  </figure>
</template>
