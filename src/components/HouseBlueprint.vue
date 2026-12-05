<script setup lang="ts">
import { plan } from '~/logics/heyanpo-plan'
import { camOf } from '~/logics/house'

// /house plays the plan as a simulation: once one runs, the footer says so
defineProps<{ play?: boolean }>()
// heyanpo's pixel plan in a sheet of the terminal's navy. Click a room: the admin walks there, and the HUD names the
// camera that covers it
const room = defineModel<string>({ default: 'genkan' })
// the room the admin is in on its way, which the footer and the camera follow
const at = defineModel<string>('at', { default: 'genkan' })
const name = computed(() => plan.rooms.find(r => r.id === at.value)?.name)
const sim = ref('')
</script>

<template>
  <div class="bp">
    <div class="hd">
      <span>HEYANPO · 2LDK</span><span>SHEET 1/1</span>
    </div>
    <div class="well">
      <HousePlan :room="room" :play="play" @select="room = $event" @at="at = $event" @sim="sim = $event" />
    </div>
    <div class="ft" :aria-live="sim ? 'off' : 'polite'">
      <span>{{ sim || `ADMIN · ${name}` }}</span><span>CAM {{ String(camOf(at).n).padStart(2, '0') }}</span>
    </div>
  </div>
</template>

<style scoped>
/* the plan on the terminal's navy, its grid in the terminal's edge colour: the same sheet in every look */
.bp {
  padding: 10px 12px 12px;
  color: var(--color-term-text);
  background-color: var(--color-term);
  background-image:
    linear-gradient(color-mix(in srgb, var(--color-term-edge) 55%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--color-term-edge) 55%, transparent) 1px, transparent 1px);
  background-size: 13px 13px;
  background-position: -1px -1px;
  border: 1px solid var(--edge-k);
}
.hd,
.ft {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-term-dim);
}
.hd {
  margin-bottom: 8px;
}
.ft {
  margin-top: 8px;
}
.ft span:first-child {
  color: var(--color-term-text);
}
/* the picture sits sunk in the sheet; at night it is graded like a camera, not a lit page */
.well {
  border: 1px solid var(--color-term-edge);
  box-shadow: 0 0 0 1px var(--edge-k);
}
/* from 921 to 1100 the page's head gives the sheet a 420px column (machine.css), short of the 1.5x plan: the sheet
   fills it, the plan a little under 1.5x, instead of running past the window */
@media (min-width: 921px) and (max-width: 1100px) {
  .well {
    max-width: 394px;
  }
}
html.dark .well :deep(.pic) {
  filter: brightness(0.62) contrast(1.08) saturate(0.7);
}
</style>
