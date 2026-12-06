<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import raw from '../../../photos/data'
import { galleryView } from '../../logics'
import { framed } from '../../logics/boxes'
import { jst } from '../../logics/jst'

const props = defineProps<{
  limit?: number
}>()

const photos = computed(() => {
  if (props.limit)
    return raw.slice(0, props.limit)
  return raw
})

function setView(v: 'cover' | 'contain') {
  galleryView.value = v
}
// each print's own shape, from its size on file (photos/sizes.json), else once it has loaded: its boxes are placed on the
// whole image, so a cropped frame moves them
const known = raw.filter(p => p.width && p.height)
const ratio = reactive<Record<string, number>>(Object.fromEntries(known.map(p => [p.name, p.width! / p.height!])))
const size = reactive<Record<string, string>>(Object.fromEntries(known.map(p => [p.name, `${p.width}×${p.height}`])))
function measure(e: Event, name: string) {
  const img = e.target as HTMLImageElement
  if (img.naturalHeight) {
    ratio[name] = img.naturalWidth / img.naturalHeight
    size[name] = `${img.naturalWidth}×${img.naturalHeight}`
  }
}
// a print already loaded before the page came alive fired its load unheard
const root = ref<HTMLElement>()
onMounted(() => root.value?.querySelectorAll<HTMLImageElement>('img[data-name]').forEach((img) => {
  if (img.complete && img.naturalHeight) {
    ratio[img.dataset.name!] = img.naturalWidth / img.naturalHeight
    size[img.dataset.name!] = `${img.naturalWidth}×${img.naturalHeight}`
  }
}))
function boxesOf(photo: typeof raw[number]) {
  const r = ratio[photo.name]
  return r
    ? framed(photo.boxes, r, galleryView.value === 'cover'
        ? 1
        : r)
    : []
}
function label(name: string) {
  return name.replace(/\.[^.]+$/, '')
}

// A print as a camera feed: under the pointer (on a finger, the one across the middle of the screen as it scrolls) it
// goes grey, with the boxes its view puts on it, its camera (its place on the wall), the frame the camera numbered it
// (the X-T's DSCF counter in its name; the prints keep no date) and the clock it is being watched at
const feed = ref(-1)
const clock = ref('')
const pad = (n: number, w = 2) => String(n).padStart(w, '0')
function frameOf(name: string) {
  const n = name.match(/^DSCF(\d+)/)?.[1]
  return n
    ? `FRAME ${n}`
    : ''
}
const coarse = useMediaQuery('(hover: none)')
let tick: ReturnType<typeof setInterval> | undefined
watch(feed, (i) => {
  clearInterval(tick)
  if (i < 0)
    return
  const now = () => clock.value = jst(Date.now()).slice(11, 19)
  now()
  tick = setInterval(now, 1000)
})
function hover(e: PointerEvent, i: number) {
  if (e.pointerType === 'mouse')
    feed.value = i
}
// a print takes the keyboard too: Tab puts its feed up as the pointer does, Enter or Space opens it (App.vue opens any
// print clicked)
function press(e: KeyboardEvent) {
  e.preventDefault()
  ;(e.target as HTMLElement).click()
}
let io: IntersectionObserver | undefined
function observe(on: boolean) {
  io?.disconnect()
  io = undefined
  if (!on || !root.value)
    return
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const i = Number((e.target as HTMLElement).dataset.photoIndex)
      if (e.isIntersecting)
        feed.value = i
      else if (feed.value === i)
        feed.value = -1
    }
  }, { rootMargin: '-45% 0px -45% 0px' })
  root.value.querySelectorAll('img[data-photo-index]').forEach(img => io!.observe(img))
}
watch(coarse, observe)
onMounted(() => observe(coarse.value))
onUnmounted(() => {
  clearInterval(tick)
  io?.disconnect()
})
</script>

<template>
  <section ref="root" class="sect">
    <SectHead v-if="!limit" :no="1" title="Prints" glyph="photos" :status="`${photos.length} prints`" />
    <div class="head" :class="{ solo: !limit }">
      <span v-if="limit" class="lbl">{{ photos.length }} prints</span>
      <span class="seg" role="group" aria-label="View">
        <button :class="{ on: galleryView === 'cover' }" :aria-pressed="galleryView === 'cover'" @click="setView('cover')">Crop</button>
        <button :class="{ on: galleryView === 'contain' }" :aria-pressed="galleryView === 'contain'" @click="setView('contain')">Whole</button>
      </span>
    </div>
    <div class="photos grid">
      <figure v-for="photo, idx in photos" :key="idx">
        <span class="shot" :class="{ feed: feed === idx }" @pointerenter="hover($event, idx)" @pointerleave="feed === idx && (feed = -1)">
          <img
            :src="photo.url"
            :alt="photo.text || photo.name"
            :data-photo-index="idx"
            :data-name="photo.name"
            :width="photo.width"
            :height="photo.height"
            loading="lazy"
            :class="galleryView === 'cover' ? 'crop' : 'whole'"
            tabindex="0"
            role="button"
            aria-haspopup="dialog"
            @load="measure($event, photo.name)"
            @focus="feed = idx"
            @blur="feed === idx && (feed = -1)"
            @keydown.enter="press"
            @keydown.space="press"
          >
          <!-- in its view (M) the Machine boxes who it sees in each print, hand-placed, an asset in yellow; a label near the
               top goes inside, one on the right hangs from the box's right edge -->
          <span
            v-for="(b, k) in boxesOf(photo)" :key="k" class="bx" :class="{ 'mv-only': feed !== idx, 'y': b.label?.startsWith('ASSET'), 'in': b.in || b.y < 6, 'r': b.x > 55 }" aria-hidden="true"
            :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"
          ><b>{{ b.label ?? 'IRRELEVANT' }}</b></span>
          <span v-if="feed === idx" class="hud" aria-hidden="true">
            <b>CAM {{ pad(idx + 1) }}/{{ pad(photos.length) }}</b><i>{{ frameOf(photo.name) }}</i>
            <span class="tc">{{ clock }} JST</span><span class="px">{{ size[photo.name] }}</span>
          </span>
        </span>
        <figcaption class="lbl">
          {{ label(photo.name) }}
        </figcaption>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}
.head.solo {
  justify-content: flex-end;
  margin-top: -4px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px 16px;
  align-items: start;
}
figure {
  margin: 0;
}
.shot {
  position: relative;
  display: block;
}
.shot .bx.in b {
  bottom: auto;
  top: -1px;
}
.shot .bx.r b {
  left: auto;
  right: -1px;
}
/* its width and height on the tag give it its shape before it arrives; the column gives it its size */
img {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--edge-k);
  background: var(--color-surface-2);
  cursor: zoom-in;
}
img.crop {
  aspect-ratio: 1;
  object-fit: cover;
}
figcaption {
  margin-top: 6px;
}
/* the feed: the print in grey under the picture's lines, its camera and frame on top, the clock and its size below;
   type over the picture keeps a dark plate, so it reads on any print */
.shot.feed img {
  filter: grayscale(1) contrast(1.15) brightness(0.9);
}
img {
  transition: filter 120ms;
}
.shot.feed::after {
  content: '';
  position: absolute;
  inset: 1px;
  pointer-events: none;
  background: repeating-linear-gradient(180deg, transparent 0 2px, rgba(0, 0, 0, 0.22) 2px 3px);
}
.hud {
  position: absolute;
  inset: 1px;
  z-index: 4;
  pointer-events: none;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
  color: #f4f4f2;
}
.hud > * {
  position: absolute;
  padding: 0 4px;
  background: rgba(10, 10, 10, 0.72);
  white-space: nowrap;
}
.hud b {
  left: 6px;
  top: 6px;
  font-weight: 600;
}
.hud i {
  right: 6px;
  top: 6px;
  font-style: normal;
}
.hud i:empty {
  display: none;
}
.hud .tc {
  left: 6px;
  bottom: 6px;
}
.hud .px {
  right: 6px;
  bottom: 6px;
}
@media (prefers-reduced-motion: reduce) {
  img {
    transition: none;
  }
}
@media (max-width: 1100px) {
  .grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 720px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .head .seg {
    display: inline-flex;
  }
  .head .seg > * {
    flex: none;
    padding: 0 14px;
  }
}
</style>
