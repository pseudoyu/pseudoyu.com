<script setup lang="ts">
import { computed } from 'vue'
import raw from '../../../photos/data'
import { galleryView } from '../../logics'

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
function label(name: string) {
  return name.replace(/\.[^.]+$/, '')
}
</script>

<template>
  <section class="sect">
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
            loading="lazy"
            :class="galleryView === 'cover' ? 'crop' : 'whole'"
          >
          <!-- in its view (M) each print is acquired: a box inside the frame, numbered in the order they hang -->
          <span class="bx mv-only" aria-hidden="true"><b>PRINT {{ String(idx + 1).padStart(3, '0') }}</b></span>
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
.shot .bx {
  inset: 10%;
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
