<script setup lang="ts">
import { useNow } from '~/logics/now'
import { sky } from '~/logics/sky'

// Round the window: the sky over Asakusa at the chosen time, and its skyline in thin line, the tower, the temple and
// the river, original drawings. The colours are poi.css's sky tokens, read off --sun (the sun's elevation), which
// index.html sets before paint and this keeps in step
if (typeof document !== 'undefined')
  watchEffect(() => document.documentElement.style.setProperty('--sun', sky.value.elevation.toFixed(1)))

// the site's small motions (logics/motion.ts) come in once the first page has painted and gone idle
const router = useRouter()
onMounted(() => (window.requestIdleCallback ?? setTimeout)(() => import('~/logics/motion').then(m => m.start(router))))

// The weather over Asakusa, live (/api/now, never in the prerendered page): clouds dim the glow, rain falls in thin
// streaks over the sky only (the window stays dry), snow is a rare small drift. Rain and snow are read off the WMO
// code heyanpo passes, the dimming off its cloud cover (the code's rough share when that is missing). The sky alone
// asks every ten minutes; everything stops while the tab is hidden
const el = ref<HTMLElement>()
const { now } = useNow(el, { slow: true })
const tab = useDocumentVisibility()
const weather = computed(() => {
  const w = now.value?.weather
  if (w?.code == null)
    return { kind: '', cloud: 0 }
  const c = w.code
  const snow = (c >= 71 && c <= 77) || c === 85 || c === 86
  const rain = !snow && ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95)
  return {
    kind: snow
      ? 'snow'
      : rain ? 'rain' : '',
    cloud: w.cloud != null
      ? Math.min(100, Math.max(0, w.cloud)) / 100
      : [0, 0.2, 0.5][c] ?? 0.9,
  }
})
</script>

<template>
  <div
    ref="el" class="sky" :class="[weather.kind, { away: tab === 'hidden' }]" :style="{ '--cloud': weather.cloud }"
    aria-hidden="true"
  >
    <i class="glow" />
    <svg class="sky-line" width="100%" height="280">
      <g transform="translate(0.5 0.5)">
        <path d="M8 262 V232 H40 V262 M14 238 H34 M14 246 H34" />
        <path d="M56 262 V256 H100 V262" />
        <path d="M65 256 V248 M91 256 V248 M52 245 Q58 248 64 248 H92 Q98 248 104 245 M52 245 L65 239 H91 L104 245" />
        <path d="M67 239 V226 M89 239 V226 M55 223 Q60 226 66 226 H90 Q96 226 101 223 M55 223 L67 217 H89 L101 223" />
        <path d="M68 217 V206 M88 217 V206 M58 203 Q62 206 68 206 H88 Q94 206 98 203 M58 203 L69 197 H87 L98 203" />
        <path d="M69 197 V188 M87 197 V188 M60 185 Q64 188 70 188 H86 Q92 188 96 185 M60 185 L70 179 H86 L96 185" />
        <path d="M70 179 V172 M86 172 V179 M62 169 Q66 172 71 172 H85 Q90 172 94 169 M62 169 L78 160 L94 169" />
        <path stroke-width="0.9" d="M78 160 V126 M75 154 H81 M75 148 H81 M75.5 142 H80.5 M76 136 H80 M76 130 H80" />
        <path d="M110 262 V254 H302 V262" />
        <path d="M126 254 V230 M286 254 V230" />
        <path stroke-width="0.9" d="M148 254 V232 M170 254 V232 M192 254 V232 M220 254 V232 M242 254 V232 M264 254 V232" />
        <path d="M108 224 Q118 231 132 230 H280 Q294 231 304 224 M108 224 Q122 220 136 214 H276 Q290 220 304 224" />
        <path d="M136 214 V209 M276 214 V209" />
        <path d="M116 206 Q126 211 140 210 H272 Q286 211 296 206 M116 206 Q158 198 178 176 H234 Q254 198 296 206" />
        <path d="M178 176 L173 170 M234 176 L239 170 M196 176 V172 H216 V176" />
        <path d="M318 262 V242 H352 V262 M358 262 V248 H384 V262" />
        <svg x="100%" overflow="visible">
          <path d="M-178 262 V244 H-144 V262 M-136 262 V226 H-100 V262" />
          <path stroke-width="0.9" d="M-130 232 H-106 M-130 240 H-106 M-130 248 H-106 M-130 256 H-106" />
          <path d="M-84 262 Q-74 190 -70 120 M-44 262 Q-54 190 -58 120" />
          <path stroke-width="0.9" d="M-81 240 H-47 M-78 214 H-50 M-76 188 H-52 M-73 162 H-55 M-71 138 H-57" />
          <path stroke-width="0.9" d="M-81 240 L-50 214 L-76 188 L-55 162 L-71 138" />
          <rect x="-77" y="108" width="26" height="12" rx="3" />
          <path stroke-width="0.9" d="M-74 114 H-54" />
          <path d="M-70 108 L-68 76 M-58 108 L-60 76" />
          <rect x="-72" y="70" width="16" height="6" rx="3" />
          <path d="M-64 70 V20" />
          <path stroke-width="0.9" d="M-66 60 H-62 M-66 50 H-62 M-65.5 40 H-62.5 M-65 32 H-63" />
          <path d="M-36 262 V240 H-8 V262" />
          <path d="M-340 254 H-196 M-336 262 Q-314 250 -292 262 M-292 262 Q-268 248 -244 262 M-244 262 Q-222 250 -200 262" />
          <path stroke-width="0.9" d="M-332 254 V250 H-204 V254" />
        </svg>
        <line x1="0" x2="100%" y1="262" y2="262" />
        <line class="ripple" x1="0" x2="100%" y1="268" y2="268" stroke-dasharray="22 12 6 12" />
        <line class="ripple" x1="9" x2="100%" y1="274" y2="274" stroke-dasharray="8 26" />
      </g>
    </svg>
    <i v-if="weather.kind" :class="weather.kind === 'rain' ? 'fall' : 'drift'" />
  </div>
</template>

<style scoped>
/* fixed behind everything, still at rest: the colours move only when the sky does */
.sky {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  background: linear-gradient(var(--sky-top), var(--sky-bottom));
}
.glow,
.fall,
.drift {
  position: absolute;
  inset: 0;
}
/* the horizon's glow, dimmed by the cloud cover */
.glow {
  background: linear-gradient(to top, var(--sky-glow), transparent 34%);
  opacity: calc(1 - var(--cloud, 0) * 0.7);
}
/* rain: short slanted streaks, one tile falling on the compositor (a tile's height and its slant per 0.6 s) */
.fall {
  top: -131px;
  right: -28px;
  background: color-mix(in oklab, var(--sky-line) 85%, transparent);
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='97' height='131'%3E%3Cpath d='M12 8l-3 14M58 40l-3 14M83 92l-3 14M35 99l-3 14M71 3l-2 9M21 63l-2 9M90 30l-2 9M47 120l-2 9' stroke='%23000'/%3E%3C/svg%3E")
    0 0 / 97px 131px;
  animation: fall 0.6s linear infinite;
}
@keyframes fall {
  to {
    transform: translate(-28px, 131px);
  }
}
/* snow: every 48 s a few flakes drift down a third of the sky and fade; the rest of the time nothing shows */
.drift {
  top: -200px;
  background: color-mix(in oklab, #fff 80%, var(--sky-line));
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='233' height='200'%3E%3Cg%3E%3Ccircle cx='31' cy='40' r='1.5'/%3E%3Ccircle cx='140' cy='12' r='1.2'/%3E%3Ccircle cx='190' cy='130' r='1.6'/%3E%3Ccircle cx='88' cy='170' r='1.1'/%3E%3C/g%3E%3C/svg%3E")
    0 0 / 233px 200px;
  opacity: 0;
  animation: drift 48s linear infinite;
}
@keyframes drift {
  0% {
    opacity: 0;
    transform: translate(0, 0);
  }
  3% {
    opacity: 1;
  }
  22% {
    opacity: 1;
  }
  27%,
  100% {
    opacity: 0;
    transform: translate(18px, 34vh);
  }
}
.away :is(.fall, .drift) {
  animation-play-state: paused;
}
@media (prefers-reduced-motion: reduce) {
  .fall {
    animation: none;
  }
  .drift {
    display: none;
  }
}
.sky-line {
  position: absolute;
  left: 0;
  bottom: 0;
  fill: none;
  stroke: var(--sky-line);
  stroke-width: 1;
}
.ripple {
  stroke-width: 0.9;
}
/* phones: the city at half size, so the 96px under the window holds all of it but the mast */
@media (max-width: 720px) {
  .sky-line {
    width: 200%;
    transform: scale(0.5);
    transform-origin: 0 100%;
  }
  .sky-line * {
    vector-effect: non-scaling-stroke;
  }
}
@media print {
  .sky-line,
  .fall,
  .drift {
    display: none;
  }
}
</style>
