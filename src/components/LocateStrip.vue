<script setup lang="ts">
import type { Located } from '../../api/_lib/memory-core'
import { recordNo } from '~/logics/machine'

// LOCATE's photos in the CRT (src/logics/locate.ts): each a camera frame, the picture in the glass's ink, the subject in
// a corner box and everything else seen in a plain white one. The subject's box and name are white too, and turn yellow
// only on the frame under the pointer or the keys: yellow is for the one thing in focus. A frame opens the record at that photo. Two to the glass,
// three from 1100 px; a finger or the wheel slides the rest in
const props = defineProps<{ frames: Located['photos'], name: string }>()

// the frame is 4:3; the photo is cropped to it around the subject, and the boxes follow the crop
const FRAME = 4 / 3
function view(f: Located['photos'][number]) {
  const a = f.w && f.h
    ? f.w / f.h
    : FRAME
  const [y0, x0, y1, x1] = (f.box ?? [0, 0, 1000, 1000]).map(v => v / 1000)
  // how much of the photo's width (or height) the frame shows, and where that window starts
  const wide = a > FRAME
  const span = wide
    ? FRAME / a
    : a / FRAME
  const mid = wide
    ? (x0 + x1) / 2
    : (y0 + y1) / 2
  const from = Math.max(0, Math.min(1 - span, mid - span / 2))
  const place = (b: number[]) => {
    const [t, l, bt, r] = b.map(v => v / 1000)
    const [px0, px1, py0, py1] = wide
      ? [
          (l - from) / span,
          (r - from) / span,
          t,
          bt,
        ]
      : [
          l,
          r,
          (t - from) / span,
          (bt - from) / span,
        ]
    const c = (v: number) => Math.max(0, Math.min(1, v)) * 100
    return {
      l: c(px0),
      t: c(py0),
      w: c(px1) - c(px0),
      h: c(py1) - c(py0),
    }
  }
  const css = (r: ReturnType<typeof place>) => ({
    left: `${r.l}%`,
    top: `${r.t}%`,
    width: `${r.w}%`,
    height: `${r.h}%`,
  })
  const box = f.box
    ? place(f.box)
    : null
  return {
    pos: span < 1
      ? `${wide
        ? `${(from / (1 - span)) * 100}% 50%`
        : `50% ${(from / (1 - span)) * 100}%`}`
      : '50% 50%',
    box: box && css(box),
    // the name starts at the box's top-left corner and slides left or up just as far as it must to stay in the frame and
    // clear of the camera tag
    label: box && {
      'top': `min(${box.t}%, 100% - var(--tag) - 14px)`,
      '--x': `${box.l}%`,
    },
    others: f.others.map(o => css(place(o))),
  }
}
const views = computed(() => props.frames.map(view))
// the camera and the record on one line, the day under it: a frame is too narrow for both
function tag(f: Located['photos'][number]) {
  return f.no
    ? [
        `CAM ${String(f.no).padStart(4, '0')} · ${recordNo(f.no)}`,
        f.date
          ? `${f.date} JST`
          : '',
      ]
    : ['CAM 0000 · PHOTOS', '']
}
</script>

<template>
  <div class="strip" role="list" :aria-label="`Photos of ${name}`">
    <RouterLink
      v-for="(f, i) in frames" :key="f.id" :to="f.path" class="frame" :class="{ one: !tag(f)[1] }" role="listitem" :aria-label="`${tag(f).join(' ')}: ${f.caption}`"
      :title="tag(f)[1] || undefined" :style="{ '--i': i }" @click.stop
    >
      <img :src="`${f.src}?width=480`" alt="" loading="lazy" decoding="async" :style="{ objectPosition: views[i].pos }">
      <span class="tint" />
      <span v-for="(o, k) in views[i].others" :key="k" class="box" :style="o" />
      <template v-if="views[i].box">
        <span class="box y" :style="views[i].box!" />
        <span class="name" :style="views[i].label!"><i /><b>{{ name }}</b></span>
      </template>
      <span class="tag"><span>{{ tag(f)[0] }}</span><span v-if="tag(f)[1]">{{ tag(f)[1] }}</span></span>
      <span class="scan" />
    </RouterLink>
  </div>
</template>

<style scoped>
.strip {
  display: flex;
  gap: 8px;
  margin: 6px 0 8px;
  overflow: auto hidden;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}
.strip::-webkit-scrollbar {
  display: none;
}
.frame {
  position: relative;
  flex: none;
  width: calc((100% - 8px) / 2);
  aspect-ratio: 4 / 3;
  overflow: hidden;
  scroll-snap-align: start;
  border: 1px solid rgba(236, 228, 207, 0.35);
  color: inherit;
  text-decoration: none;
  text-shadow: none;
  /* the camera tag's height: two lines, one without a day */
  --tag: 30px;
  /* the subject's corners and name: white, as the irrelevant are; yellow in focus */
  --m: var(--color-term-text);
  --m-ink: var(--color-term);
}
.frame.one {
  --tag: 17px;
}
@media (min-width: 1100px) {
  .frame {
    width: calc((100% - 16px) / 3);
  }
}
.frame:hover,
.frame:focus-visible {
  --m: var(--mark);
  --m-ink: var(--color-on-sel);
  border-color: var(--mark);
  outline: none;
}
img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: grayscale(1) contrast(1.25) brightness(0.9);
}
.tint {
  position: absolute;
  inset: 0;
  background: var(--color-term);
  mix-blend-mode: multiply;
  opacity: 0.55;
}
.box {
  position: absolute;
  border: 1px solid rgba(236, 228, 207, 0.7);
}
.box.y {
  border: 0;
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / 10px 2px,
    linear-gradient(var(--m), var(--m)) 0 0 / 2px 10px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 10px 2px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 2px 10px,
    linear-gradient(var(--m), var(--m)) 0 100% / 10px 2px,
    linear-gradient(var(--m), var(--m)) 0 100% / 2px 10px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 10px 2px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 2px 10px;
  background-repeat: no-repeat;
}
.box.y,
.name {
  animation: lock 120ms steps(1) calc(var(--i) * 120ms) backwards;
}
/* a row the frame's width: the spacer gives up its width before the name does, so the name ends at the frame's edge,
   and is cut with an ellipsis only when it is wider than the frame */
.name {
  position: absolute;
  z-index: 1;
  left: 0;
  right: 0;
  display: flex;
  pointer-events: none;
}
.name i {
  flex: 0 1 var(--x);
  min-width: 0;
}
.name b {
  flex: none;
  max-width: 100%;
  padding: 1px 5px;
  font: 500 10px/12px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: var(--m);
  color: var(--m-ink);
}
.tag {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  box-sizing: border-box;
  height: var(--tag);
  padding: 2px 6px;
  font: 500 10px/13px var(--font-mono);
  letter-spacing: 0.06em;
  background: rgba(6, 13, 34, 0.7);
  color: var(--color-term-text);
}
.tag span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* a phone's frame is small: the camera and record only, the day in the title, the tag a fifth of the frame at most */
@media (max-width: 599px) {
  .frame,
  .frame.one {
    --tag: 14px;
  }
  .tag {
    padding: 1px 5px;
    font-size: 10px;
    line-height: 12px;
  }
  .tag span + span {
    display: none;
  }
}
/* the lock-on: one frame of scanline across the picture, then the box is on the subject */
.scan {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: repeating-linear-gradient(180deg, rgba(236, 228, 207, 0.5) 0 1px, transparent 1px 3px);
  animation: scan 120ms steps(1) calc(var(--i) * 120ms);
}
@keyframes scan {
  0% {
    opacity: 1;
  }
}
@keyframes lock {
  0% {
    transform: scale(1.4);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .scan,
  .box.y,
  .name {
    animation: none;
  }
}
</style>
