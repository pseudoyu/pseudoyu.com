<script setup lang="ts">
import type { DailyPost } from '../../api/daily/_shared'
import { CHANNEL, dailyDateParts, formatDailyDate, mediaUrl } from '../../api/daily/_shared'

const { post, photoIndex = 0, seen } = defineProps<{
  post: DailyPost
  /** Where this post's photos start in the page, so ←/→ in the image preview (App.vue) walks through them */
  photoIndex?: number
  /** Tokyo's MM-DD this visitor last opened it, kept only in their browser */
  seen?: string
}>()

const date = computed(() => dailyDateParts(post.datetime))
const columns = computed(() => [2, 4].includes(post.images.length)
  ? 2
  : 3)

// Telegram separates paragraphs with a blank line (two <br>); use the blog's paragraph gap instead
const html = computed(() => post.html.replace(/(?:<br>\s*){2,}/g, '<span class="paragraph-break"></span>'))

// A tall photo or a vertical video stays within 20rem, so one post doesn't take over the feed
function mediaBox(ratio = 1) {
  return { aspectRatio: ratio, width: `min(100%, ${20 * ratio}rem)` }
}
</script>

<template>
  <article class="tr entry">
    <!-- Day and time in a column of their own, so every post starts at the same clear edge -->
    <RouterLink
      :to="`/daily/${post.id}`"
      :title="formatDailyDate(post.datetime)"
      :aria-label="formatDailyDate(post.datetime)"
      class="when"
      :data-lock="`#${post.id}`"
    >
      <time :datetime="post.datetime">{{ date.day }}</time>
      <span>{{ date.time }} JST</span>
      <span v-if="seen" class="seen" :title="`You opened it on ${seen}`"><b>Seen</b>{{ seen }}</span>
    </RouterLink>

    <div class="daily-body">
      <div v-if="post.forwardedFrom" class="aside">
        Forwarded from
        <a v-if="post.forwardedFrom.url" class="a" :href="post.forwardedFrom.url" target="_blank" rel="noopener">{{ post.forwardedFrom.name }}</a>
        <span v-else>{{ post.forwardedFrom.name }}</span>
      </div>

      <component
        :is="post.reply.url.startsWith('/') ? 'RouterLink' : 'a'"
        v-if="post.reply"
        v-bind="post.reply.url.startsWith('/') ? { to: post.reply.url } : { href: post.reply.url, target: '_blank', rel: 'noopener' }"
        class="aside reply"
      >
        <span class="lbl">Re</span>
        <span class="line-clamp-1">{{ post.reply.text }}</span>
      </component>

      <div v-if="post.html" class="daily-content" v-html="html" />

      <!-- Same photo idiom as PhotoSlide / PhotoGrid: a `photos` container and data-photo-index for ←/→ -->
      <div v-if="post.images.length === 1" class="photos">
        <img
          :src="mediaUrl(post.id, 'photo-0')"
          :style="mediaBox(post.images[0].ratio)"
          :data-photo-index="photoIndex"
          alt=""
          loading="lazy"
        >
      </div>
      <div v-else-if="post.images.length" class="photos many" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
        <img
          v-for="(image, index) in post.images"
          :key="image.url"
          :src="mediaUrl(post.id, `photo-${index}`)"
          :data-photo-index="photoIndex + index"
          alt=""
          loading="lazy"
        >
      </div>

      <template v-for="(video, index) in post.videos" :key="video.poster ?? video.url">
        <video
          v-if="video.url"
          :src="mediaUrl(post.id, `video-${index}`)"
          :poster="video.poster && mediaUrl(post.id, `poster-${index}`)"
          :style="mediaBox(video.ratio)"
          class="media"
          controls
          playsinline
          preload="none"
        />
        <a
          v-else
          :href="`https://t.me/${CHANNEL}/${post.id}`"
          target="_blank"
          rel="noopener"
          :style="mediaBox(video.ratio)"
          class="media vlink"
        >
          <img v-if="video.poster" :src="mediaUrl(post.id, `poster-${index}`)" alt="">
          <span class="btn">Watch on Telegram</span>
        </a>
      </template>

      <a v-if="post.link" class="card" :href="post.link.url" target="_blank" rel="noopener">
        <div class="tx">
          <div v-if="post.link.site" class="lbl">{{ post.link.site }}</div>
          <div v-if="post.link.title" class="ttl line-clamp-1">{{ post.link.title }}</div>
          <div v-if="post.link.description" class="sec line-clamp-2">{{ post.link.description }}</div>
        </div>
        <div v-if="post.link.image" class="thumb">
          <img :src="mediaUrl(post.id, 'link')" alt="" loading="lazy">
        </div>
      </a>
    </div>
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
.when .seen {
  display: grid;
  margin-top: 6px;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.when .seen b {
  font-weight: 500;
}
.when:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.when:hover time {
  color: inherit;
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
.reply:hover {
  color: var(--color-text);
}
/* Posts often end with a bare URL that would otherwise push past a phone screen */
.daily-content {
  overflow-wrap: anywhere;
  color: var(--color-text);
}
.daily-content :deep(a) {
  color: inherit;
  text-decoration: underline var(--color-text-muted);
  transition:
    background-color 120ms,
    color 120ms;
}
.daily-content :deep(a:hover) {
  background: var(--color-sel);
  color: var(--color-on-sel);
  text-underline-offset: 3px;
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
.vlink {
  position: relative;
  display: grid;
  place-items: center;
}
.vlink img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.vlink .btn {
  position: relative;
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
.card:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.card:hover :is(.lbl, .sec, .ttl) {
  color: inherit;
}
@media (max-width: 720px) {
  .entry {
    grid-template-columns: 40px minmax(0, 1fr);
    gap: 12px;
  }
}
@media (max-width: 720px), (pointer: coarse) {
  .when {
    min-width: 44px;
    min-height: 44px;
  }
}
/* a link in the text gets a finger's height without moving the lines, on a touch screen of any width */
@media (pointer: coarse) {
  .daily-content :deep(a) {
    padding: 13px 0;
    background-clip: content-box;
  }
}
</style>
