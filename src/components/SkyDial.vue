<script setup lang="ts">
import { found } from '~/logics/finds'
import { say } from '~/logics/machine'
import { clock, crossing, replay, sky, skyMode } from '~/logics/sky'

// The one control for the look: every choice is a time in Tokyo, the look is the sun over Asakusa then. The cell
// shows that time and the phase; it opens the dial: Live, Paper, Screen, and a 24h strip of today's sun to drag
// (SkyStrip, which the desk's window bar has too). The dial is SkyPop, in its own chunk: fetched as the cell is pointed
// at or focused, so it is there by the click
const popFile = () => import('./SkyPop.vue')
const SkyPop = defineAsyncComponent(popFile)
const open = ref(false)
const cell = ref<HTMLButtonElement>()

const up = computed(() => sky.value.elevation > 0)
const PHASE = computed(() => sky.value.phase.toUpperCase())

// ---- open and close (SkyPop says when: Esc, a click elsewhere, focus leaving); focus goes back to the cell ----
function toggle() {
  open.value = !open.value
}
function close(back = true) {
  if (!open.value)
    return
  open.value = false
  if (back)
    cell.value?.focus()
}

// ---- the moments: each once a visit, none of them contact ----
onMounted(() => {
  // a visitor whose clock is not Tokyo's, whose day is Asakusa's night or the other way round: why the site looks so
  const h = new Date().getHours()
  if (skyMode.value === 'live' && new Date().getTimezoneOffset() !== -540
    && sky.value.dark === (h >= 7 && h < 19) && !sessionStorage.getItem('poi-sky-told')) {
    sessionStorage.setItem('poi-sky-told', '1')
    say(`ASAKUSA TIME · ${sky.value.jst} JST · ${PHASE.value}`, 10000)
  }
})
const told = new Set<string>()
watch(crossing, (c) => {
  if (c && !told.has(c.kind)) {
    told.add(c.kind)
    say(c.kind === 'SUNSET'
      ? 'SUNSET OVER ASAKUSA · NIGHT OPTICS'
      : 'SUNRISE OVER ASAKUSA · DAY OPTICS', 12000)
    found('night-crossing')
  }
})
</script>

<template>
  <span class="sky">
    <button
      ref="cell" class="cell sky-cell" :aria-expanded="open" aria-haspopup="dialog"
      :aria-label="`Asakusa time ${clock}${replay ? `, replaying ${sky.jst}` : ''}, ${sky.phase}: choose the look`" @click="toggle" @pointerenter="popFile" @focus="popFile"
    >
      <svg class="glyph" viewBox="0 0 12 12" aria-hidden="true">
        <template v-if="up">
          <circle cx="6" cy="6" r="2.5" />
          <path d="M6 0.5V2M6 10V11.5M0.5 6H2M10 6H11.5M2.1 2.1L3.2 3.2M8.8 8.8L9.9 9.9M2.1 9.9L3.2 8.8M8.8 3.2L9.9 2.1" />
        </template>
        <path v-else d="M8.6 9.2A4.5 4.5 0 0 1 4.4 1.6A4.5 4.5 0 1 0 10.6 7.6A4.5 4.5 0 0 1 8.6 9.2Z" />
      </svg>
      <span class="t"><b>{{ clock }}</b><span class="sky-tz"> JST</span><span class="sky-ph"> · <span class="sky-phase">{{ replay || PHASE }}</span></span></span>
    </button>
    <SkyPop v-if="open" :cell="cell" @close="close" />
  </span>
</template>

<style scoped>
.sky {
  position: relative;
  display: inline-flex;
  margin: 0 6px;
}
.glyph {
  width: 12px;
  height: 12px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
  stroke-linecap: square;
}
/* the phase (or the replay) holds the width of the longest (REPLAY 22:00), so the cells beside it stay put as the
   build's time gives way to the visitor's look, or the sun crosses */
.sky-phase {
  display: inline-block;
  min-width: calc(12 * (1ch + 0.06em));
  text-align: left;
}
.sky-cell[aria-expanded='true'] {
  color: var(--bar-text);
  border-color: var(--bar-text);
}
/* where the nav shares a tablet's strip, the clock alone; the phase is still in the label and the look it chose */
@media (max-width: 920px) {
  .sky-ph {
    display: none;
  }
  .sky {
    margin: 0;
  }
}
@media (max-width: 800px) {
  .sky-tz {
    display: none;
  }
}
@media (max-width: 720px) {
  .sky {
    margin: 0;
  }
  .sky-cell .t {
    display: none;
  }
  .sky-cell {
    width: 44px;
    justify-content: center;
  }
  .glyph {
    width: 14px;
    height: 14px;
  }
}
</style>

<style>
/* the live crossing: one 800ms crossfade of the whole page (sky.ts adds html.sky-x around the switch) */
html.sky-x::view-transition-old(root) {
  z-index: 9999;
  animation: sky-out 800ms ease both;
}
html.sky-x::view-transition-new(root) {
  z-index: 1;
  animation: none;
}
@keyframes sky-out {
  to {
    opacity: 0;
  }
}
</style>
