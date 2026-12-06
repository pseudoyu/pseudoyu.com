<script setup lang="ts">
import { found } from '~/logics/finds'
import { plan, roomArea } from '~/logics/heyanpo-plan'
import { camOf, ROOM_NAMES } from '~/logics/house'

// /house: heyanpo's pixel plan, the admin walking it, and beside it the camera on the room the admin is in (stills
// rendered from heyanpo's 3D) over the rooms to send it to. The full 3D house is one click away in its own tab; heyanpo
// refuses to be framed on purpose, so no iframe
const kinds: Record<string, string> = {
  room: 'Room',
  wet: 'Wet area',
  store: 'Storage',
  hall: 'Hallway',
  out: 'Outside',
}
const rooms = plan.rooms.map(r => ({
  ...r,
  label: ROOM_NAMES[r.id] ?? r.name,
  area: roomArea(r.d),
}))
const inside = rooms.filter(r => r.kind !== 'out')
const total = inside.reduce((a, r) => a + r.area, 0)
// the room picked, and the room the admin is in on its way there. The camera cuts to a picked room at once, while the
// admin still walks there at its own pace; between picks (a simulation's turn) it follows the admin. Rooms that share a
// camera still read apart: the HUD names the room, and every cut flickers
const room = ref('genkan')
const here = ref('genkan')
const view = ref('genkan')
let walking = false
watch(room, (r) => {
  view.value = r
  walking = r !== here.value
})
watch(here, (h) => {
  if (!walking)
    view.value = h
  else if (h === room.value)
    walking = false
})
const cam = computed(() => camOf(view.value))
const viewName = computed(() => (ROOM_NAMES[view.value] ?? view.value).toUpperCase())
// the admin walked into every room in one visit: a find
const walked = new Set<string>()
watch(here, (h) => {
  walked.add(h)
  if (inside.every(r => walked.has(r.id)))
    found('every-room')
})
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
// and the address follows the pick, replaced so Back still leaves the page
const router = useRouter()
watch(room, (r) => {
  if (route.query.room !== r) {
    router.replace({
      query: { ...route.query, room: r },
      hash: route.hash,
    })
  }
})
</script>

<template>
  <section class="sect not-prose">
    <div class="top">
      <div class="left">
        <div class="crumb">
          <RouterLink to="/">
            ~
          </RouterLink><span aria-hidden="true">/</span><span>house</span>
        </div>
        <h1>House</h1>
        <span class="lbl jp">へやんぽ</span>
        <p class="lead">
          The flat pseudoyu lives in, as heyanpo draws it in pixels. Send the admin to a room; its camera follows.
        </p>
        <a class="feed" href="https://heyanpo.com" target="_blank" rel="noopener" data-lock="open the full 3D home">
          <img :src="cam.src" :alt="`Camera ${cam.n}, ${viewName.toLowerCase()}, rendered from heyanpo's 3D model`" width="512" height="384" class="no-preview">
          <span class="lines" />
          <span :key="view" class="cut" />
          <span v-for="b in cam.boxes" :key="b.t" class="box" :class="{ y: b.asset, r: b.x + b.w > 85 }" :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"><b>{{ b.t }}</b></span>
          <span class="hud"><span>CAM {{ String(cam.n).padStart(2, '0') }} · {{ viewName }}</span><span>STILL</span></span>
        </a>
        <div class="go" role="group" aria-label="Send the admin to">
          <button
            v-for="r in rooms" :key="r.id" class="btn" :class="{ down: r.id === room }" :aria-pressed="r.id === room"
            @click="room = r.id"
          >
            {{ r.label }}
          </button>
        </div>
        <div class="acts">
          <a class="a" href="https://heyanpo.com" target="_blank" rel="noopener">Open the full 3D home</a>
          <span class="note">heyanpo.com, in a new tab</span>
        </div>
        <ShowFrame moment="cats" />
      </div>
      <div class="right">
        <div class="obj plan">
          <HouseBlueprint v-model="room" v-model:at="here" play />
        </div>
        <div class="capline">
          <!-- a finger taps: the hint says so on a touch screen, by CSS so the page the server rendered is the same -->
          <span class="fine">Click</span><span class="tap">Tap</span> a room · the admin walks there · <span class="fine">click</span><span class="tap">tap</span> the admin to play a turn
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
        <!-- a row sends the admin there too, as the room buttons do; the yellow row stays the room it is in on the way -->
        <button
          v-for="r in rooms" :key="r.id" type="button" class="tr" :class="{ sel: r.id === here }" :aria-pressed="r.id === room"
          @click="room = r.id"
        >
          <span>{{ r.label }}</span><span class="k">{{ kinds[r.kind] }}</span><span class="n">{{ r.area.toFixed(1) }} m²</span>
        </button>
      </div>
      <div class="side">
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
    </div>
  </section>
</template>

<style scoped>
.left {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.left .lead {
  margin: 0;
}
.acts .note {
  font: var(--type-data);
  color: var(--color-text-muted);
}
/* the flat's own name, under the English one */
.left .jp {
  margin-top: -12px;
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
.capline .tap {
  display: none;
}
@media (pointer: coarse) {
  .capline .tap {
    display: inline;
  }
  .capline .fine {
    display: none;
  }
}
/* the rooms to send it to: the theme's buttons, the one it is sent to pressed in with the yellow square */
.go {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(124px, 1fr));
  gap: 6px;
}
.go .btn {
  justify-content: flex-start;
}
.go .btn.down {
  font-weight: 600;
}
.go .btn.down::before {
  content: '';
  width: 6px;
  height: 6px;
  background: var(--color-sel);
  box-shadow: 0 0 0 1px var(--mark-key);
  flex: none;
}
.cols {
  margin-top: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 40px;
  align-items: start;
}
.rooms .tr {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 72px;
}
.rooms .tr.head {
  background: linear-gradient(var(--face-a), var(--face-b));
}
button.tr {
  width: 100%;
  border: 0;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.rooms .tr.sel,
button.tr:hover,
button.tr:focus-visible {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.rooms .k {
  color: var(--color-text-muted);
}
.rooms .tr.sel .k,
button.tr:hover .k,
button.tr:focus-visible .k {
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
.cut,
.box,
.hud {
  z-index: 2;
}
/* a cut between rooms: the frame rolls and blanks for a moment, in steps like the CRT's channels */
.cut {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: repeating-linear-gradient(180deg, var(--color-term-text) 0 1px, transparent 1px 4px), var(--color-term);
  animation: cut 220ms steps(4, end);
}
@keyframes cut {
  from {
    opacity: 0.85;
    transform: translateY(-6%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .cut {
    animation: none;
  }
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
/* a cat: the plan's yellow corners and tag */
.box.y {
  border: 0;
  background:
    linear-gradient(var(--mark), var(--mark)) 0 0 / 8px 2px,
    linear-gradient(var(--mark), var(--mark)) 0 0 / 2px 8px,
    linear-gradient(var(--mark), var(--mark)) 100% 0 / 8px 2px,
    linear-gradient(var(--mark), var(--mark)) 100% 0 / 2px 8px,
    linear-gradient(var(--mark), var(--mark)) 0 100% / 8px 2px,
    linear-gradient(var(--mark), var(--mark)) 0 100% / 2px 8px,
    linear-gradient(var(--mark), var(--mark)) 100% 100% / 8px 2px,
    linear-gradient(var(--mark), var(--mark)) 100% 100% / 2px 8px;
  background-repeat: no-repeat;
}
/* a box at the picture's right edge hangs its tag leftward, inside the picture */
.box.r b {
  left: auto;
  right: -1px;
}
.box.y b {
  /* under her: above, it would sit on the sofa's tag */
  top: calc(100% + 2px);
  bottom: auto;
  background: var(--mark);
  color: #0a0a0a;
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
.feed:is(:hover, :focus-visible) .hud span:last-child::after {
  content: ' · OPEN 3D ↗';
  color: var(--mark);
}
/* one column: the plan right under the title, so the admin stays in sight while the camera and the rooms follow */
@media (max-width: 920px) {
  .left {
    display: contents;
  }
  .right {
    order: 1;
  }
  /* alone on its row, the plan and its caption sit in the middle, not against the right edge */
  .plan {
    margin: 0 auto;
  }
  .capline {
    text-align: center;
  }
  .feed {
    order: 2;
  }
  .go {
    order: 3;
  }
  .left .acts {
    order: 4;
  }
  .left .cats {
    order: 5;
  }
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
}
/* a finger needs 44px */
@media (max-width: 720px), (pointer: coarse) {
  .go .btn {
    height: 44px;
  }
  button.tr {
    min-height: 44px;
  }
  .acts .a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
}
</style>
