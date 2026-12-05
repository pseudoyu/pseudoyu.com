<script setup lang="ts">
import { plan, roomArea } from '~/logics/heyanpo-plan'
import { camOf } from '~/logics/house'

// /house: heyanpo's pixel plan, the admin walking it, and the camera on the room picked (stills rendered from heyanpo's
// 3D). The full 3D house is one click away in its own tab; heyanpo refuses to be framed on purpose, so no iframe
const kinds: Record<string, string> = {
  room: 'Room',
  wet: 'Wet area',
  store: 'Storage',
  hall: 'Hallway',
  out: 'Outside',
}
const rooms = plan.rooms.map(r => ({
  ...r,
  area: roomArea(r.d),
}))
const inside = rooms.filter(r => r.kind !== 'out')
const total = inside.reduce((a, r) => a + r.area, 0)
const room = ref('genkan')
const cur = computed(() => rooms.find(r => r.id === room.value)!)
const cam = computed(() => camOf(room.value))
// /house?room=<id> (a room clicked on the home's desk) opens on that room; after mount, so the page the server rendered
// hydrates as it is
const route = useRoute()
function fromQuery() {
  const q = route.query.room
  if (typeof q === 'string' && rooms.some(r => r.id === q))
    room.value = q
}
onMounted(fromQuery)
watch(() => route.query.room, fromQuery)
</script>

<template>
  <section class="sect not-prose">
    <div class="top">
      <div>
        <div class="crumb">
          <RouterLink to="/">
            Home
          </RouterLink><span>/</span><span>House</span>
        </div>
        <h1>へやんぽ</h1>
        <p class="lead">
          The flat pseudoyu lives in, built as a small 3D house you can walk into. Here it is as heyanpo draws it in pixels: pick a room and the admin walks there, and its camera comes up below.
        </p>
        <div class="acts">
          <a class="btn primary" href="https://heyanpo.com" target="_blank" rel="noopener">Open the full 3D home ↗</a>
          <span class="note">heyanpo.com, in a new tab</span>
        </div>
        <dl class="facts">
          <dt>Layout</dt><dd>2LDK</dd>
          <dt>Spaces</dt><dd>{{ inside.length }}, and a balcony</dd>
          <dt>Floor</dt><dd>about {{ total.toFixed(0) }} m²</dd>
          <dt>Cameras</dt><dd>6, stills from the 3D model</dd>
          <dt>Drawn from</dt><dd><a class="a" href="https://heyanpo.com" target="_blank" rel="noopener">heyanpo.com</a></dd>
        </dl>
        <div class="analysis mv-only">
          <span><b>{{ inside.length }}</b>spaces tracked</span>
          <span><b>6</b>cameras</span>
          <span><b>ADMIN</b>moves only when you ask</span>
        </div>
      </div>
      <div>
        <div class="obj plan">
          <HouseBlueprint v-model="room" />
        </div>
        <div class="capline">
          Click a room · the admin walks there
        </div>
      </div>
    </div>
  </section>

  <section class="sect not-prose">
    <div class="lbl">
      Rooms
    </div>
    <h2>What is where</h2>
    <div class="cols">
      <div class="tbl rooms">
        <div class="tr head">
          <span>Room</span><span>Type</span><span class="n">Area</span>
        </div>
        <button
          v-for="r in rooms" :key="r.id" class="tr" :class="{ sel: r.id === room }" :aria-pressed="r.id === room"
          :data-lock="r.name" @click="room = r.id"
        >
          <span>{{ r.name }}</span><span class="k">{{ kinds[r.kind] }}</span><span class="n">{{ r.area.toFixed(1) }} m²</span>
        </button>
      </div>
      <div class="side">
        <div class="group" aria-live="polite">
          <h3>{{ cur.name }}</h3>
          <dl class="facts">
            <dt>Type</dt><dd>{{ kinds[cur.kind] }}</dd>
            <dt>Area</dt><dd>about {{ cur.area.toFixed(1) }} m²</dd>
            <dt>Camera</dt><dd>CAM {{ String(cam.n).padStart(2, '0') }} · {{ cam.room }}</dd>
          </dl>
        </div>
        <a class="feed" href="https://heyanpo.com" target="_blank" rel="noopener" data-lock="open the full 3D home">
          <img :src="cam.src" :alt="`Camera ${cam.n}, ${cam.room.toLowerCase()}, rendered from heyanpo's 3D model`" width="512" height="384" class="no-preview">
          <span class="lines" />
          <span v-for="b in cam.boxes" :key="b.t" class="box" :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"><b>{{ b.t }}</b></span>
          <span class="hud"><span>CAM {{ String(cam.n).padStart(2, '0') }} · {{ cam.room }}</span><span>STILL</span></span>
        </a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.acts .note {
  font: var(--type-data);
  color: var(--color-text-muted);
}
.analysis {
  margin-top: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 28px;
  font: 400 11px/18px var(--font-mono);
  color: var(--color-text-muted);
}
.analysis b {
  display: block;
  font: 600 15px/22px var(--font-mono);
  color: var(--color-text);
}
/* the plan at exactly 1.5x (3 device pixels a pixel on a retina screen), 1x on a phone */
.plan {
  width: fit-content;
  margin-left: auto;
}
.plan :deep(.well) {
  width: 444.5px;
}
.capline {
  margin-top: 10px;
}
.cols {
  margin-top: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 40px;
  align-items: start;
}
.rooms .tr {
  width: 100%;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 72px;
  text-align: left;
  font: inherit;
  color: var(--color-text);
  background: none;
  border: 0;
  cursor: pointer;
}
.rooms .tr.head {
  background: linear-gradient(var(--face-a), var(--face-b));
  cursor: default;
}
.rooms .tr:not(.head):hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.rooms .tr:focus-visible {
  outline: 2px solid var(--mark);
  outline-offset: -2px;
}
.rooms .tr.sel {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.rooms .k {
  color: var(--color-text-muted);
}
.rooms .tr:is(:hover, .sel) .k {
  color: inherit;
}
.rooms .n {
  text-align: right;
  font: 400 12px/20px var(--font-mono);
}
.rooms .tr.head .n {
  font: inherit;
}
.side .facts {
  margin-top: 0;
}
/* the camera: the CRT's grade in every look, grey picture under the terminal's navy, scanlines on top */
.feed {
  position: relative;
  display: block;
  margin-top: 24px;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--color-term);
  border: 1px solid var(--edge-k);
  box-shadow: inset 0 0 0 1px var(--color-term-edge);
}
.feed img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  filter: grayscale(1) contrast(1.35) brightness(0.8);
}
.feed::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  background: var(--color-term);
  mix-blend-mode: multiply;
  opacity: 0.9;
  pointer-events: none;
}
.lines,
.box,
.hud {
  z-index: 2;
}
.lines {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(180deg, transparent 0 2px, rgba(0, 0, 0, 0.28) 2px 3px);
  pointer-events: none;
}
.box {
  position: absolute;
  border: 1px solid color-mix(in srgb, var(--color-term-text) 80%, transparent);
  pointer-events: none;
}
.box b {
  position: absolute;
  left: -1px;
  bottom: calc(100% + 2px);
  padding: 0 4px;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  background: var(--color-term-text);
  color: var(--color-term);
}
.hud {
  position: absolute;
  left: 10px;
  right: 10px;
  top: 8px;
  display: flex;
  justify-content: space-between;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-term-text);
}
.feed:hover .hud span:last-child::after {
  content: ' · OPEN 3D ↗';
  color: var(--mark);
}
@media (max-width: 1100px) {
  .cols {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
}
@media (max-width: 720px) {
  .plan {
    margin: 0 auto;
  }
  .plan :deep(.well) {
    width: 297px;
  }
  .acts .btn {
    height: 44px;
  }
  .rooms .tr:not(.head) {
    min-height: 48px;
  }
}
</style>
