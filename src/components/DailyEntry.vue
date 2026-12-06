<script setup lang="ts">
import type { DailyPost } from '../../api/daily/_shared'
import { dailyDateParts, formatDailyDate, mediaUrl } from '../../api/daily/_shared'

// A line of the timeline and nothing to open: no link in or out, the photos and videos shown as stills (Yu 2026-12-06).
// The one way to move is along it: a reply's Re goes to the post it answers, further down the same timeline
const { post, full = false, lock } = defineProps<{
  post: DailyPost
  /** The post a link went to: its replies in full */
  full?: boolean
  /** Locked on, for a moment after a link landed here: the line saying what was found */
  lock?: { label: string, long: boolean }
}>()
// a reply to another post of the channel, as /api/daily gives it (dailyAt)
const replyTo = computed(() => post.reply?.url.startsWith('/daily?at=')
  ? post.reply.url
  : undefined)

const date = computed(() => dailyDateParts(post.datetime))
const columns = computed(() => [2, 4].includes(post.images.length)
  ? 2
  : 3)

// Telegram separates paragraphs with a blank line (two <br>); use the blog's paragraph gap instead. Its links and
// hashtags stay as words
const html = computed(() => post.html
  .replace(/(?:<br>\s*){2,}/g, '<span class="paragraph-break"></span>')
  .replace(/<a\b[^>]*>/g, '<span class="ln">')
  .replace(/<\/a>/g, '</span>'))

// A tall photo or a vertical video stays within 20rem, so one post doesn't take over the feed
function mediaBox(ratio = 1) {
  return { aspectRatio: ratio, width: `min(100%, ${20 * ratio}rem)` }
}
</script>

<template>
  <article :id="`intercept-${post.id}`" class="tr entry" :class="{ cmk: lock, locked: lock, long: lock?.long }">
    <span v-if="lock" class="tag lock-tag" role="status">{{ lock.label }}</span>
    <!-- Day and time in a column of their own, so every post starts at the same clear edge -->
    <div class="when" :title="formatDailyDate(post.datetime)" :data-lock="`#${post.id}`">
      <time :datetime="post.datetime">{{ date.day }}</time>
      <span>{{ date.time }} JST</span>
    </div>

    <div class="daily-body">
      <div v-if="post.forwardedFrom" class="aside">
        Forwarded from <span>{{ post.forwardedFrom.name }}</span>
      </div>

      <div v-if="post.reply" class="aside">
        <span class="lbl">Re</span>
        <RouterLink v-if="replyTo" :to="replyTo" replace class="line-clamp-1 re-to">
          {{ post.reply.text }}
        </RouterLink>
        <span v-else class="line-clamp-1">{{ post.reply.text }}</span>
      </div>

      <div v-if="post.html" class="daily-content" v-html="html" />

      <!-- a `photos` container as on PhotoSlide / PhotoGrid, without data-photo-index: nothing opens the preview -->
      <div v-if="post.images.length === 1" class="photos">
        <img
          :src="mediaUrl(post.id, 'photo-0')"
          :style="mediaBox(post.images[0].ratio)"
          alt=""
          loading="lazy"
        >
      </div>
      <div v-else-if="post.images.length" class="photos many" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
        <img
          v-for="(image, index) in post.images"
          :key="image.url"
          :src="mediaUrl(post.id, `photo-${index}`)"
          alt=""
          loading="lazy"
        >
      </div>

      <!-- a video is its first frame, labelled -->
      <div v-for="(video, index) in post.videos" :key="video.poster ?? video.url" :style="mediaBox(video.ratio)" class="media still">
        <img v-if="video.poster" :src="mediaUrl(post.id, `poster-${index}`)" alt="" loading="lazy">
        <span class="lbl">VIDEO</span>
      </div>

      <div v-if="post.link" class="card">
        <div class="tx">
          <div v-if="post.link.site" class="lbl">
            {{ post.link.site }}
          </div>
          <div v-if="post.link.title" class="ttl line-clamp-1">
            {{ post.link.title }}
          </div>
          <div v-if="post.link.description" class="sec line-clamp-2">
            {{ post.link.description }}
          </div>
        </div>
        <div v-if="post.link.image" class="thumb">
          <img :src="mediaUrl(post.id, 'link')" alt="" loading="lazy">
        </div>
      </div>
    </div>
    <DailyIntercepts :post="post.id" :full="full" class="intercepts" />
  </article>
</template>

<style scoped>
.entry {
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  padding-top: 14px;
  padding-bottom: 14px;
  font: var(--type-body);
  /* where a link to the post stops it: a quarter down the screen, well clear of the top bar; the browser's own anchor
     scrolling stops there too */
  scroll-margin-top: max(calc(var(--nav-h, 40px) + 24px), 25vh);
}
/* locked on: the theme's corner marks close in on the post and its date goes yellow, hold, then ease off. A link to a
   post that isn't there holds longer on the one it found instead */
.entry.locked::after {
  animation:
    lock-in 240ms steps(4, end),
    lock-off 2600ms ease-in both;
}
.entry.locked .when {
  animation: lock-date 2600ms ease-in both;
}
.entry.locked .when time {
  animation: lock-ink 2600ms ease-in both;
}
/* on the frame's top edge at the right, where the band and the day's foot above leave the line empty */
.lock-tag {
  position: absolute;
  top: -8px;
  right: 16px;
  z-index: 3;
  max-width: calc(100% - 32px);
  overflow: hidden;
  text-overflow: ellipsis;
  animation: lock-off 2600ms ease-in both;
}
.entry.long::after {
  animation-duration: 240ms, 6000ms;
}
.entry.long .when,
.entry.long .when time,
.long .lock-tag {
  animation-duration: 6000ms;
}
@keyframes lock-in {
  from {
    inset: -14px;
  }
}
@keyframes lock-off {
  0%,
  70% {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
@keyframes lock-date {
  0%,
  70% {
    background-color: var(--color-sel);
    box-shadow: 0 0 0 4px var(--color-sel);
    color: var(--color-on-sel);
  }
}
@keyframes lock-ink {
  0%,
  70% {
    color: var(--color-on-sel);
  }
}
/* reduced motion: the marks are just there, and go */
@media (prefers-reduced-motion: reduce) {
  .entry.locked::after {
    animation: lock-off 2600ms ease-in both;
  }
  .entry.long::after {
    animation-duration: 6000ms;
  }
}
.re-to {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: var(--edge-k);
  text-underline-offset: 3px;
}
.re-to:hover {
  color: var(--color-text);
}
.when {
  display: flex;
  flex-direction: column;
  font-family: var(--font-mono);
  color: var(--color-text-muted);
}
.when time {
  font: 500 20px/24px var(--font-mono);
  color: var(--color-text);
}
.when span {
  font: 400 12px/18px var(--font-mono);
}
.daily-body {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  justify-items: start;
}
.daily-body > * {
  max-width: 100%;
}
.aside {
  display: flex;
  gap: 8px;
  align-items: baseline;
  font: var(--type-data);
  color: var(--color-text-muted);
}
/* Posts often end with a bare URL that would otherwise push past a phone screen */
.daily-content {
  overflow-wrap: anywhere;
  color: var(--color-text);
}
/* what was a link reads as a word in the record's secondary ink */
.daily-content :deep(.ln) {
  color: var(--color-text-secondary);
}
/* A paragraph break gets the blog's paragraph spacing instead of a full empty line */
.daily-content :deep(.paragraph-break) {
  display: block;
  height: 12px;
}
.daily-content :deep(blockquote) {
  margin: 6px 0;
  padding-left: 12px;
  border-left: 2px solid var(--edge-k);
  color: var(--color-text-secondary);
}
.photos img,
.media {
  display: block;
  border: 1px solid var(--edge-k);
  background: var(--color-surface-2);
}
.photos.many {
  display: grid;
  gap: 4px;
  width: min(100%, 28rem);
}
.photos.many img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
}
.still {
  position: relative;
  overflow: hidden;
}
.still img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.still .lbl {
  position: absolute;
  left: 0;
  bottom: 0;
  padding: 0 4px;
  background: var(--color-bg);
}
.card {
  display: flex;
  width: min(100%, 36rem);
  background: var(--color-bg);
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
}
.card .tx {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  font: var(--type-data);
}
.card .ttl {
  font-weight: 600;
  color: var(--color-text);
}
.card .thumb {
  position: relative;
  width: 96px;
  flex: none;
  border-left: 1px solid var(--edge-k);
}
.card .thumb img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* the replies on Telegram: under the post, in its column; beside it from 1100 up. A post with none (or comments off)
   keeps the plain timeline: no empty column, no gap */
.intercepts {
  grid-column: 2;
}
/* out of the grid but still on the page: it asks for its replies when it comes into view, which a hidden one never does */
.intercepts:empty {
  position: absolute;
}
@media (min-width: 1100px) {
  .entry:has(> .intercepts:not(:empty)) {
    grid-template-columns: 56px minmax(0, 1fr) 300px;
  }
  .intercepts {
    grid-column: 3;
    grid-row: 1;
    margin-left: 12px;
  }
}
@media (max-width: 720px) {
  .entry {
    grid-template-columns: 40px minmax(0, 1fr);
    gap: 12px;
  }
}
</style>
