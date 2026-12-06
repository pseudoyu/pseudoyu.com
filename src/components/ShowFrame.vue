<script setup lang="ts">
import { reducedMotion } from '~/logics/machine'
import { showFile } from '~/logics/show'

// A moment drawn here in the site's own look: the boot card, the 404's irrelevant still, Samaritan's flash, the CRT's
// camera grid, the cats' card on /house. A file Yu lists in the manifest goes over the drawing once it has loaded.
// `ms` makes it a flash that takes itself away (skipped under reduced motion); `n` is the camera the grid lands on
const props = defineProps<{ moment: 'boot' | 'irrelevant' | 'samaritan' | 'grid' | 'cats', ms?: number, n?: number }>()

const src = props.moment === 'cats'
  ? undefined
  : showFile(props.moment)
const loaded = ref(false)
const shown = ref(!props.ms || !reducedMotion())
onMounted(() => {
  if (props.ms && shown.value)
    setTimeout(() => shown.value = false, props.ms)
})

// the admin's three cats sitting, heyanpo's own pixel pictures of them (its src/pixel/cats.ts, a pixel a centimetre),
// each at its own size so they stand to scale
const CATS = [
  {
    k: 'nienie',
    en: 'NIENIE',
    zh: '捏捏',
    w: 48,
    h: 40,
  },
  {
    k: 'fanfan',
    en: 'FANFAN',
    zh: '饭饭',
    w: 48,
    h: 38,
  },
  {
    k: 'tuantuan',
    en: 'TUANTUAN',
    zh: '团团',
    w: 54,
    h: 42,
  },
]
</script>

<template>
  <figure v-if="moment === 'cats'" class="sf cats">
    <ul class="trio">
      <li v-for="c in CATS" :key="c.k">
        <div class="sunken cpic">
          <img :src="`/assets/house/cat-${c.k}.png`" :alt="`${c.en} ${c.zh}, sitting`" :width="c.w" :height="c.h" :style="{ width: `${c.w * 1.5}px` }" loading="lazy" decoding="async">
          <span class="tag">ASSET</span>
        </div>
        <span class="nm"><b>{{ c.en }}</b> {{ c.zh }}</span>
      </li>
    </ul>
    <figcaption><b>ASSETS: THE ADMIN'S CATS · 3</b><span>Keep the house · status: asleep, mostly</span></figcaption>
  </figure>

  <div v-else-if="shown" class="sf" :class="moment" aria-hidden="true">
    <template v-if="moment === 'boot'">
      <span class="corner"><i /><i /><i /><i /></span>
      <span class="t"><b>EVERY VISIT IS A RECORD.</b><span>PSEUDOYU · MODEL 4</span></span>
    </template>

    <!-- the labels are type over the drawing, so they keep their size however small the drawing scales -->
    <div v-else-if="moment === 'irrelevant'" class="art">
      <svg viewBox="0 0 640 200">
        <path d="M0 150 H640 M0 175 H640 M320 150 L120 200 M320 150 L520 200 M320 150 V200" />
        <g class="who">
          <circle cx="250" cy="62" r="14" /><path d="M226 150 Q228 92 250 88 Q272 92 274 150 Z" />
          <circle cx="410" cy="72" r="12" /><path d="M390 150 Q392 102 410 98 Q428 102 430 150 Z" />
        </g>
        <g class="box">
          <path d="M214 38 h12 M214 38 v12 M286 38 h-12 M286 38 v12 M214 152 h12 M214 152 v-12 M286 152 h-12 M286 152 v-12" />
        </g>
        <g class="box">
          <path d="M380 52 h10 M380 52 v10 M440 52 h-10 M440 52 v10 M380 152 h10 M380 152 v-10 M440 152 h-10 M440 152 v-10" />
        </g>
      </svg>
      <span class="hud">CAM 404 · NOT IN THE RECORDS</span>
      <span class="tag">IRRELEVANT</span>
    </div>

    <template v-else-if="moment === 'samaritan'">
      <span class="t"><b>SAMARITAN</b><span>ASSESSING VISITOR</span><i /></span>
    </template>

    <template v-else-if="moment === 'grid'">
      <span v-for="i in 6" :key="i" class="cell" :class="{ on: i === n }"><span>CAM 0{{ i }}</span></span>
    </template>

    <img v-if="src" v-show="loaded" :src="src" alt="" decoding="async" @load="loaded = true">
  </div>
</template>

<style scoped>
.sf {
  position: absolute;
  inset: 0;
  overflow: hidden;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.04em;
}
.sf > img,
.pic > img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* the CRT's first boot: a white corner box closing on one line, before the boot text */
.boot {
  z-index: 2;
  display: grid;
  place-items: center;
  background: #050505;
  color: #ecebe4;
}
/* the box where it closes (22% 14% of the glass); each corner starts out at 8% 4% and moves in by transform, so
   nothing is laid out again on the way (an animated inset counts as layout shift). In the box's own units: 10% of
   the glass is 10/72 of the box's width, 14% is 14/56 of its height */
.boot .corner {
  position: absolute;
  inset: 22% 14%;
  container-type: size;
}
.boot .corner i {
  position: absolute;
  width: 14px;
  height: 14px;
  border: 0 solid currentColor;
  animation: close 1.2s steps(6) both;
}
.boot .corner i:nth-child(1) {
  top: 0;
  left: 0;
  border-width: 1px 0 0 1px;
  --x: -13.89cqw;
  --y: -25cqh;
}
.boot .corner i:nth-child(2) {
  top: 0;
  right: 0;
  border-width: 1px 1px 0 0;
  --x: 13.89cqw;
  --y: -25cqh;
}
.boot .corner i:nth-child(3) {
  bottom: 0;
  left: 0;
  border-width: 0 0 1px 1px;
  --x: -13.89cqw;
  --y: 25cqh;
}
.boot .corner i:nth-child(4) {
  right: 0;
  bottom: 0;
  border-width: 0 1px 1px 0;
  --x: 13.89cqw;
  --y: 25cqh;
}
.boot .t {
  display: grid;
  gap: 6px;
  text-align: center;
}
.boot .t b {
  font: 600 16px/20px var(--font-mono);
}
.boot .t span {
  color: #8b8b88;
}
@keyframes close {
  from {
    transform: translate(var(--x), var(--y));
  }
}

/* the 404: a still from a camera that has nothing on file, at a fifth, in the right of the panel where no text runs;
   on phones a band of its own under the list */
.irrelevant {
  left: auto;
  width: 38%;
  pointer-events: none;
  color: var(--color-text);
}
@media (max-width: 720px) {
  .irrelevant {
    position: relative;
    inset: auto;
    width: auto;
    height: 120px;
    margin-top: 12px;
  }
}
.irrelevant {
  container-type: size;
}
/* the drawing's own 640:200, as large as the panel allows, centred in it */
.irrelevant .art {
  position: absolute;
  inset: 0;
  width: min(100cqw, 100cqh * 3.2);
  aspect-ratio: 3.2;
  margin: auto;
}
/* the drawing is faint; its labels are type, in the muted ink, so they still read (4.5:1 and up in both looks) */
.irrelevant svg {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0.2;
}
.irrelevant path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
}
.irrelevant .who > * {
  fill: currentColor;
  stroke: none;
  opacity: 0.5;
}
.irrelevant .box path {
  stroke-width: 2;
}
.irrelevant .hud,
.irrelevant .tag {
  position: absolute;
  font: 600 10px/14px var(--font-mono);
  white-space: nowrap;
  color: var(--color-text-muted);
}
.irrelevant .hud {
  left: 1.9%;
  top: 2%;
}
/* under the left one's box, centred on it (x 250, y 156 of the drawing): a line label, so the number's solid tag
   stays the page's one */
.irrelevant .tag {
  left: 39.06%;
  top: 78%;
  padding: 0 4px;
  transform: translateX(-50%);
  border: 1px solid var(--color-text-muted);
  background: var(--color-bg);
}

/* Samaritan takes the screen: white, black type, a bar filling */
.samaritan {
  position: fixed;
  z-index: 2000;
  display: grid;
  place-items: center;
  background: repeating-linear-gradient(180deg, #fff 0 23px, #e4e4e0 23px 24px);
  color: #000;
}
.samaritan .t {
  display: grid;
  gap: 8px;
  justify-items: center;
}
.samaritan b {
  font: 600 32px/40px var(--font-mono);
  letter-spacing: 0.2em;
}
.samaritan i {
  width: 240px;
  height: 4px;
  background:
    linear-gradient(#000, #000) left / 0 100% no-repeat,
    #d0d0cc;
  animation: fill 0.3s linear forwards;
}
@keyframes fill {
  to {
    background-size: 100% 100%;
  }
}

/* the CRT between cameras: all six at once, the next one boxed */
.grid {
  z-index: 3;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  padding: 3px;
  background: #050505;
}
.grid .cell {
  position: relative;
  background: linear-gradient(160deg, #2b3238, #121518 70%);
}
.grid .cell span {
  position: absolute;
  left: 6px;
  top: 4px;
  font-size: 10px;
  color: #b5b5b1;
}
.grid .cell.on {
  outline: 2px solid var(--color-sel);
  outline-offset: -2px;
}

/* the cats' card on /house: three sunken frames side by side, each cat at 1.5x its own pixels so they keep to scale */
.cats {
  position: static;
  overflow: visible;
  margin: 0;
  display: grid;
  gap: 8px;
}
.trio {
  display: flex;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.trio li {
  display: grid;
  flex: 1 1 0;
  min-width: 0;
  gap: 4px;
  margin: 0;
  padding: 0;
}
.cats .cpic {
  position: relative;
  display: grid;
  place-items: center;
  height: 84px;
  overflow: hidden;
}
.cats .cpic img {
  max-width: 100%;
  height: auto;
  image-rendering: pixelated;
}
.cats .tag {
  position: absolute;
  left: 0;
  bottom: 0;
  padding: 0 4px;
  font-size: 10px;
  line-height: 14px;
  background: var(--color-title);
  color: var(--color-title-dim);
}
.cats .nm {
  font-size: 10px;
  line-height: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--color-text-muted);
}
.cats .nm b,
.cats figcaption b {
  font-weight: 600;
  color: var(--color-text);
}
.cats figcaption {
  display: grid;
  gap: 2px;
  color: var(--color-text-muted);
}
</style>
