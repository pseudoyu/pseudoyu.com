<script setup lang="ts">
import { useNow } from '~/logics/now'
import { clock, coordOf, FEED, replay, sky, weatherOf } from '~/logics/sky'

// Round the window: Asakusa from overhead, the Machine's feed of it. The ground and every ink are poi.css's sky tokens,
// read off --sun (the sun's elevation), which index.html sets before paint and this keeps in step: a paper map by day,
// a dark one with dim lit streets by night. The map itself (SkyMap) comes in its own chunk once the page is idle; the
// HUD in the corner reads the feed's centre, the time and sun the page shows, and the weather
if (typeof document !== 'undefined')
  watchEffect(() => document.documentElement.style.setProperty('--sun', sky.value.elevation.toFixed(1)))

const SkyMap = defineAsyncComponent(() => import('./SkyMap.vue'))
const idle = ref(false)
// the map and the site's small motions (logics/motion.ts) come in once the first page has painted and gone idle
const router = useRouter()
onMounted(() => (window.requestIdleCallback ?? setTimeout)(() => {
  idle.value = true
  import('~/logics/motion').then(m => m.start(router))
}))

// The weather over Asakusa, live (/api/now, never in the prerendered page): rain is interference on the feed, snow a
// rare small drift, and the HUD says which. The sky alone asks every ten minutes; everything stops while the tab is hidden
const el = ref<HTMLElement>()
const { now } = useNow(el, { slow: true })
const tab = useDocumentVisibility()
const weather = computed(() => weatherOf(now.value?.weather?.code, now.value?.weather?.cloud))
const temp = computed(() => {
  const t = now.value?.weather?.temp
  return t == null
    ? ''
    : `${Math.round(t)}°C`
})
// each line, and what a phone's one line drops
const hud = computed(() => {
  const e = sky.value.elevation
  return [
    [
      coordOf(FEED.lat, FEED.lon),
      '',
    ],
    [
      `${clock.value} JST`,
      replay.value ? '' : ' · LIVE',
    ],
    // a pinned or picked look: its own line, so the HUD keeps to the margin (phones keep the clock alone)
    ...(replay.value
      ? [
          ['', replay.value],
        ]
      : []),
    [`SUN ${e < 0
      ? '−'
      : '+'}${Math.abs(e).toFixed(1)}°`, ` · ${sky.value.phase.toUpperCase()}`],
    // held from the first paint, so the weather's coming moves no line
    ['', [temp.value, weather.value.word].filter(Boolean).join(' · ') || '\u00A0'],
  ]
})
</script>

<template>
  <div ref="el" class="sky" :class="[weather.kind, { away: tab === 'hidden' }]" aria-hidden="true">
    <SkyMap v-if="idle" />
    <i v-if="weather.kind" :class="weather.kind === 'rain' ? 'fall' : 'drift'" />
    <i class="cn tl" /><i class="cn tr" /><i class="cn bl" /><i class="cn br" />
    <p v-if="idle" class="hud">
      <span class="id">OVERHEAD · ASAKUSA</span>
      <span v-for="([l, more], i) in hud" :key="i" :class="{ more: !l }">{{ l }}<i>{{ more }}</i></span>
    </p>
  </div>
</template>

<style scoped>
/* fixed behind everything, still at rest: the inks move only when the sun does */
.sky {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  background: var(--sky-bottom);
}
.fall,
.drift {
  position: absolute;
  inset: 0;
}
/* rain: interference on the feed, fine scan lines and one soft band rolling down every 9 s */
.fall {
  background: repeating-linear-gradient(
    to bottom,
    color-mix(in oklab, var(--sky-mark) 9%, transparent) 0 1px,
    transparent 1px 3px
  );
}
.fall::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 24vh;
  background: linear-gradient(transparent, color-mix(in oklab, var(--sky-hot) 7%, transparent), transparent);
  transform: translateY(-24vh);
  animation: roll 9s linear infinite;
}
@keyframes roll {
  to {
    transform: translateY(100vh);
  }
}
/* snow: every 48 s a few flakes drift down a third of the feed and fade; the rest of the time nothing shows */
.drift {
  top: -200px;
  background: var(--sky-hot);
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
    opacity: 0.8;
  }
  22% {
    opacity: 0.8;
  }
  27%,
  100% {
    opacity: 0;
    transform: translate(18px, 34vh);
  }
}
.away .fall::after,
.away .drift {
  animation-play-state: paused;
}
@media (prefers-reduced-motion: reduce) {
  .fall::after {
    display: none;
  }
  .drift {
    display: none;
  }
}
/* the feed's frame: four thin corners, under the top bar */
.cn {
  position: absolute;
  width: 14px;
  height: 14px;
  border: 0 solid var(--sky-mark);
}
.tl {
  top: 48px;
  left: 8px;
  border-width: 1px 0 0 1px;
}
.tr {
  top: 48px;
  right: 8px;
  border-width: 1px 1px 0 0;
}
.bl {
  bottom: 8px;
  left: 8px;
  border-width: 0 0 1px 1px;
}
.br {
  bottom: 8px;
  right: 8px;
  border-width: 0 1px 1px 0;
}
/* the HUD: in the right margin, over the river, where it holds one (1440 and up); on one line in the strip under the
   window on phones */
.hud {
  position: absolute;
  right: 14px;
  bottom: 16px;
  margin: 0;
  display: none;
  flex-direction: column;
  gap: 3px;
  font: 500 10px/12px var(--font-mono);
  letter-spacing: 0.04em;
  color: var(--sky-mark);
  white-space: nowrap;
  /* a hard 1px edge of the ground, so it reads over the streets */
  text-shadow:
    1px 0 var(--sky-bottom),
    -1px 0 var(--sky-bottom),
    0 1px var(--sky-bottom),
    0 -1px var(--sky-bottom);
}
.hud .id {
  color: var(--sky-hot);
}
.hud i {
  font-style: normal;
}
@media (min-width: 1432px) {
  .hud {
    display: flex;
  }
}
@media (max-width: 720px) {
  .hud {
    display: flex;
    flex-direction: row;
    right: auto;
    left: 12px;
    bottom: calc(12px + env(safe-area-inset-bottom));
  }
  .hud :is(.id, .more, i) {
    display: none;
  }
  .hud span + span:not(:nth-child(2))::before {
    content: ' · ';
  }
  .bl,
  .br {
    bottom: calc(6px + env(safe-area-inset-bottom));
  }
}
@media print {
  .sky > * {
    display: none;
  }
}
</style>
