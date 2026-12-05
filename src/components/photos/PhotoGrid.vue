<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import raw from '../../../photos/data'
import { galleryView } from '../../logics'
import { framed } from '../../logics/boxes'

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
// each print's own shape, once it has loaded: its boxes are placed on the whole image, so a cropped frame moves them
const ratio = reactive<Record<string, number>>({})
function measure(e: Event, name: string) {
  const img = e.target as HTMLImageElement
  if (img.naturalHeight)
    ratio[name] = img.naturalWidth / img.naturalHeight
}
// a print already loaded before the page came alive fired its load unheard
const root = ref<HTMLElement>()
onMounted(() => root.value?.querySelectorAll<HTMLImageElement>('img[data-name]').forEach((img) => {
  if (img.complete && img.naturalHeight)
    ratio[img.dataset.name!] = img.naturalWidth / img.naturalHeight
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
        <span class="shot">
          <img
            :src="photo.url"
            :alt="photo.text || photo.name"
            :data-photo-index="idx"
            :data-name="photo.name"
            loading="lazy"
            :class="galleryView === 'cover' ? 'crop' : 'whole'"
            @load="measure($event, photo.name)"
          >
          <!-- in its view (M) the Machine boxes who it sees in each print, hand-placed, an asset in yellow; a label near the
               top goes inside, one on the right hangs from the box's right edge -->
          <span
            v-for="(b, k) in boxesOf(photo)" :key="k" class="bx mv-only" :class="{ y: b.label?.startsWith('ASSET'), in: b.in || b.y < 6, r: b.x > 55 }" aria-hidden="true"
            :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"
          ><b>{{ b.label ?? 'IRRELEVANT' }}</b></span>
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
img {
  display: block;
  width: 100%;
  border: 1px solid var(--edge-k);
  background: var(--color-surface-2);
  cursor: zoom-in;
}
img.crop {
  aspect-ratio: 1;
  object-fit: cover;
}
img.whole {
  height: auto;
}
figcaption {
  margin-top: 6px;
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
