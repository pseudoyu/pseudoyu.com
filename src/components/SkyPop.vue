<script setup lang="ts">
import type { SkyMode } from '~/logics/sky'
import { sky, skyMode } from '~/logics/sky'

// The dial SkyDial opens: Live, Paper, Screen, a 24h strip of today's sun to drag (SkyStrip), and the time they make.
// Its own chunk, fetched when the cell is pointed at, focused or opened, not with the page. It closes on Esc, a click
// elsewhere or focus leaving it; SkyDial puts focus back on the cell
const props = defineProps<{ cell?: HTMLElement }>()
const emit = defineEmits<{ close: [back: boolean] }>()
const pop = ref<HTMLElement>()
const PHASE = computed(() => sky.value.phase.toUpperCase())

function set(m: SkyMode) {
  skyMode.value = m
}
onMounted(() => pop.value?.querySelector<HTMLElement>('.seg .on, .strip')?.focus())
onClickOutside(pop, () => emit('close', false), {
  ignore: [
    toRef(props, 'cell'),
  ],
})
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    emit('close', true)
  }
}
function onFocusOut(e: FocusEvent) {
  const to = e.relatedTarget as Node | null
  if (to && !pop.value?.contains(to) && to !== props.cell)
    emit('close', false)
}
</script>

<template>
  <div ref="pop" class="win sky-pop" role="dialog" aria-label="The look: Asakusa's sky" @keydown="onKey" @focusout="onFocusOut">
    <div class="wbar">
      <span>Sky</span><span class="meta">Asakusa · 35.71N 139.80E</span>
    </div>
    <div class="body">
      <div class="seg" role="group" aria-label="Look">
        <button :class="{ on: skyMode === 'live' }" :aria-pressed="skyMode === 'live'" @click="set('live')">
          Live
        </button>
        <button :class="{ on: skyMode === 'paper' }" :aria-pressed="skyMode === 'paper'" @click="set('paper')">
          Paper
        </button>
        <button :class="{ on: skyMode === 'screen' }" :aria-pressed="skyMode === 'screen'" @click="set('screen')">
          Screen
        </button>
      </div>
      <SkyStrip />
      <div class="ft">
        <span>{{ sky.jst }} JST · {{ PHASE }} · {{ sky.elevation.toFixed(1) }}°</span>
        <button v-if="skyMode !== 'live'" class="btn sm" @click="set('live')">
          Back to live
        </button>
        <span v-else class="live">LIVE</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sky-pop {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  z-index: 60;
  width: 320px;
  margin: 0;
  color: var(--color-text);
  text-transform: none;
  letter-spacing: normal;
  box-shadow:
    var(--raise),
    3px 3px 0 var(--edge-k);
}
.body {
  padding: 12px 15px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ft {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 24px;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
}
.ft .live {
  color: var(--color-text-muted);
}
@media (max-width: 720px) {
  .sky-pop {
    position: fixed;
    top: 50px;
    left: 50%;
    right: auto;
    transform: translateX(-50%);
  }
  .seg > * {
    height: 44px;
  }
  .ft .btn {
    height: 44px;
  }
}
</style>
