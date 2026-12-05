<script setup lang="ts">
import { plan, roomArea } from '~/logics/heyanpo-plan'

// /house: heyanpo's plan drawn here on blue paper (a few kB), the full 3D house one click away in its own tab.
// heyanpo refuses to be framed on purpose, so there is no iframe.
const focus = ref('bedB')
const room = computed(() => plan.rooms.find(r => r.id === focus.value)!)
const kinds: Record<string, string> = {
  room: 'Room',
  wet: 'Wet area',
  store: 'Storage',
  hall: 'Hallway',
  out: 'Outside',
}
const notes: Record<string, string> = { bedB: 'Where the work happens. Its light is on when you arrive.' }
</script>

<template>
  <div class="pr head">
    <span class="p">&gt;#</span><span class="c">open house/</span><span class="w">heyanpo, the 2LDK pseudoyu lives in</span>
  </div>
  <div class="house not-prose">
    <div class="obj plan">
      <HouseBlueprint labels="all" @select="focus = $event" />
    </div>
    <div class="side">
      <h2>へやんぽ</h2>
      <p>The flat pseudoyu lives in, built as a small 3D house you can walk into. Day, night and the weather follow the real ones. Look down on it, read the plan, or take a walk.</p>
      <div class="acts">
        <a class="btn primary" href="https://heyanpo.com" target="_blank" rel="noopener">Walk in ↗</a>
        <span class="hint">opens heyanpo.com in a new tab</span>
      </div>
      <div class="tbl room" aria-live="polite">
        <div class="tr head">
          <span>Room</span><span>{{ room.name }}</span>
        </div>
        <div class="tr">
          <span class="lbl">Area</span><span>about {{ roomArea(room.d).toFixed(1) }} m²</span>
        </div>
        <div class="tr">
          <span class="lbl">Type</span><span>{{ kinds[room.kind] }}</span>
        </div>
        <div v-if="notes[room.id]" class="tr">
          <span class="lbl">Note</span><span>{{ notes[room.id] }}</span>
        </div>
      </div>
      <p class="hint">
        Click a room on the plan to switch its light.
      </p>
      <a class="feed ph" href="https://heyanpo.com" target="_blank" rel="noopener" data-lock="heyanpo.com">
        <img src="/house/heyanpo.webp" alt="heyanpo, the 3D house" width="1200" height="630" loading="lazy" class="no-preview">
        <span class="hud">CAM 06 · HEYANPO.COM</span>
      </a>
    </div>
  </div>
</template>

<style scoped>
.head {
  margin-bottom: 28px;
}
.house {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 56px;
  align-items: start;
}
.plan {
  max-width: 520px;
}
h2 {
  font: 600 32px/40px var(--font-body);
  color: var(--color-text);
}
p {
  margin-top: 12px;
  font: 400 15px/26px var(--font-body);
  color: var(--color-text-secondary);
}
.acts {
  margin-top: 20px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.hint {
  font: 400 12px/20px var(--font-body);
  color: var(--color-text-muted);
}
.room {
  margin-top: 24px;
}
.room .tr {
  grid-template-columns: 72px 1fr;
}
.feed {
  display: block;
  margin-top: 16px;
  aspect-ratio: 1200 / 630;
  border-bottom: 0 !important;
}
.hud {
  position: absolute;
  z-index: 4;
  left: 8px;
  top: 8px;
  padding: 0 6px;
  font: 500 11px/18px var(--font-mono);
  letter-spacing: 0.06em;
  background: var(--color-title);
  color: var(--color-title-text);
}
@media (max-width: 900px) {
  .house {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}
</style>
