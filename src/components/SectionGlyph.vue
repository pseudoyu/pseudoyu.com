<script setup lang="ts">
import { corners } from '~/logics/machine'

// One small line drawing per section inside a scan frame of four corner marks, in the hand of Yu's portfolio
// (yu-portfolio components/section-glyph.tsx; numbers, projects, talks and writing are its drawings). Two layers:
// a faint base and a second pass in the accent, traced while the glyph or a .glyph-host around it is under the
// pointer, when the frame closes in too (machine.css). Decorative.
const props = withDefaults(defineProps<{
  name: string
  /** height in px */
  size?: number
}>(), { size: 56 })

const T = 'stroke-width="0.9"'
const GLYPHS: Record<string, string> = {
  // pen nib over feed arcs
  posts: `<path d="M30 2 Q39 11 37.5 20 Q36 28 30 32 Q24 28 22.5 20 Q21 11 30 2 Z"/><path ${T} d="M30 12 V26"/><circle cx="30" cy="11" r="1.8" ${T}/><path ${T} d="M30 32 Q27 40 12 43"/><path ${T} d="M49 37 A6 6 0 0 1 55 43 M49 31 A12 12 0 0 1 61 43"/><circle cx="49.5" cy="42.5" r="2"/>`,
  // a spiral pad, ruled
  notes: `<rect x="18" y="8" width="28" height="38" rx="1"/><path ${T} d="M23 8 V3 M29 8 V3 M35 8 V3 M41 8 V3"/><path ${T} d="M23 18 H41 M23 24 H41 M23 30 H41 M23 36 H35"/>`,
  // a lattice mast taking in signals
  daily: `<path d="M24 46 L32 16 L40 46 M20 46 H44"/><path ${T} d="M26.5 38 H37.5 M28.5 30 H35.5 M30.2 23 H33.8 M26.5 38 L35.5 30 M37.5 38 L28.5 30"/><circle cx="32" cy="13" r="2.4"/><path ${T} d="M24 9 Q32 1 40 9 M19 5 Q32 -7 45 5"/>`,
  // a rangefinder: body, lens, finder
  photos: `<rect x="12" y="16" width="40" height="26" rx="2"/><path d="M20 16 L23 11 H33 L36 16"/><circle cx="32" cy="29" r="8"/><circle cx="32" cy="29" r="4" ${T}/><rect x="42" y="20" width="6" height="4" ${T}/><path ${T} d="M12 22 H22 M42 22 H52"/>`,
  // drafting compass
  projects: `<path d="M32 10 L21 40 M32 10 L43 40"/><circle cx="32" cy="8" r="3"/><path d="M32 5 V1"/><path ${T} d="M21 40 Q32 46 43 40 M21 40 L19 44 M43 40 L45 44 M26 24 Q32 27 38 24"/>`,
  // a strip of film with a play mark
  media: `<rect x="10" y="10" width="44" height="32"/><path ${T} d="M10 16 H54 M10 36 H54 M15 10 V16 M21 10 V16 M27 10 V16 M33 10 V16 M39 10 V16 M45 10 V16 M15 36 V42 M21 36 V42 M27 36 V42 M33 36 V42 M39 36 V42 M45 36 V42"/><path d="M28 20.5 L38 26 L28 31.5 Z"/>`,
  // microphone and sound
  talks: `<rect x="27" y="8" width="10" height="17" rx="5"/><path d="M22 20 Q22 31 32 31 Q42 31 42 20 M32 31 V38 M25 38 H39"/><path ${T} d="M46 12 Q52 19 46 26 M50 8 Q59 19 50 30 M18 12 Q12 19 18 26"/>`,
  // headphones
  podcasts: `<path d="M16 32 V27 Q16 9 32 9 Q48 9 48 27 V32"/><rect x="11" y="30" width="9" height="15" rx="2"/><rect x="44" y="30" width="9" height="15" rx="2"/><path ${T} d="M22 25 Q32 16 42 25 M14 34 V41 M50 34 V41"/>`,
  // the receiver off its hook, ringing
  chat: `<path d="M14 14 Q12 9 17 7 L22 6 L25 14 L20 16 Q22 27 30 34 L34 30 L41 35 L39 40 Q36 44 31 42 Q17 34 14 14 Z"/><path ${T} d="M38 8 Q45 11 46 19 M41 2 Q52 7 53 20 M31 14 Q35 15 36 19"/>`,
  // the house, in elevation, dimensioned
  house: `<path d="M12 44 V24 L32 8 L52 24 V44 Z M42 16 V9 H47 V20"/><rect x="28" y="32" width="8" height="12"/><rect x="17" y="28" width="7" height="7" ${T}/><rect x="40" y="28" width="7" height="7" ${T}/><path ${T} d="M12 50 H52 M12 48 V52 M52 48 V52 M32 49 V51"/>`,
  // an ID card
  about: `<rect x="10" y="12" width="44" height="30" rx="2"/><rect x="15" y="18" width="12" height="16" ${T}/><circle cx="21" cy="23.5" r="2.6" ${T}/><path ${T} d="M16.5 34 Q21 27 25.5 34 M31 20 H48 M31 26 H46 M31 32 H42 M10 46 H54"/>`,
  // nodes on a network
  friends: `<circle cx="20" cy="18" r="6"/><circle cx="45" cy="30" r="6"/><circle cx="22" cy="42" r="3.5"/><path d="M25.4 20.6 L39.6 27.4"/><path ${T} d="M21 24 L21.8 38.5 M25 41 L39.8 33 M48 25 L54 12 M52 36 L58 42"/><circle cx="55" cy="10" r="1.8" ${T}/>`,
  // a heart with a seal on it
  sponsors: `<path d="M32 44 Q12 31 13 19 Q14 9 24 9 Q30 9 32 15 Q34 9 40 9 Q50 9 51 19 Q52 31 32 44 Z"/><path ${T} d="M32 22 L34 26.5 L39 27 L35.2 30.2 L36.4 35 L32 32.4 L27.6 35 L28.8 30.2 L25 27 L30 26.5 Z"/>`,
  // rising bars and a trend arrow
  numbers: `<path d="M8 46 V34 H16 V46 M20 46 V26 H28 V46 M32 46 V18 H40 V46 M44 46 V10 H52 V46"/><path ${T} d="M6 30 L24 20 L38 13 L58 4 M58 4 L51.5 4.8 M58 4 L55.5 10"/>`,
}
const ALIAS: Record<string, string> = { blog: 'posts', record: 'posts', home: 'numbers' }

const art = computed(() => GLYPHS[ALIAS[props.name] || props.name] || GLYPHS.numbers)
const lock = corners(2, -4, 60, 56, 6)
</script>

<template>
  <svg
    class="glyph" :height="size" :width="Math.round(size * 62 / 58)" viewBox="1 -5 62 58"
    aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"
  >
    <g class="g-art" v-html="art" />
    <g class="g-ink" v-html="art" />
    <path class="g-lock" stroke-linecap="square" stroke-linejoin="miter" :d="lock" />
  </svg>
</template>
