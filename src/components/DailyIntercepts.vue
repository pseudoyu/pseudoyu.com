<script setup lang="ts">
import type { DailyComment, DailyCommentMedia, DailyDiscussion } from '../../api/daily/_shared'
import { gridCells } from '~/logics/designation-grid'
import { jst } from '~/logics/jst'
import { CHANNEL } from '../../api/daily/_shared'

const { post, full = false } = defineProps<{
  post: number
  /** The post a link went to: every reply, open; the others show the last two */
  full?: boolean
}>()

const root = ref<HTMLElement>()
const data = shallowRef<DailyDiscussion>()
const wide = useMediaQuery('(min-width: 1100px)')
const still = useMediaQuery('(prefers-reduced-motion: reduce)')
const open = ref(full)
const all = ref(full)
// a link that lands on a post already on the timeline opens its replies there
watch(() => full, (f) => {
  if (f)
    open.value = all.value = true
})

// asked once the entry comes close to the screen, so a page of twenty posts doesn't send twenty requests at once.
// Anything but a list of replies (no discussion, no key yet, Telegram down) shows nothing: the post's own link stays
const { stop } = useIntersectionObserver(root, async ([entry]) => {
  if (!entry?.isIntersecting)
    return
  stop()
  try {
    const response = await fetch(`/api/daily/comments?post=${post}`)
    if (response.ok)
      data.value = await response.json()
  }
  catch {}
}, { rootMargin: '300px 0px' })

const comments = computed(() => data.value?.comments ?? [])
const shown = computed(() => all.value
  ? comments.value
  : comments.value.slice(-2))
const total = computed(() => data.value?.total ?? 0)
const more = computed(() => total.value - comments.value.length)
const pad = (n: number) => String(n).padStart(2, '0')
const when = (time: string) => jst(time).slice(5, 16).replace('T', ' ')
const last = computed(() => comments.value.length
  ? jst(comments.value.at(-1)!.time).slice(11, 16)
  : '')
const telegram = computed(() => `https://t.me/${CHANNEL}/${post}?comment=1`)
// the timeline has no link in or out (Yu 2026-12-06), so there a reply's links read as words, as the post's do
function text(html: string) {
  return full
    ? html
    : html.replace(/<a\b[^>]*>/g, '<span class="ln">').replace(/<\/a>/g, '</span>')
}

/** Its place in the thread, for the INTERCEPT 03/15 line */
const place = (c: DailyComment) => comments.value.indexOf(c) + 1
/** The intercept it answers: the latest earlier one by that number, or the number alone when it is off the page */
function answers(c: DailyComment): string | undefined {
  if (!c.replyTo)
    return
  const before = comments.value.slice(0, place(c) - 1)
  const i = before.findLastIndex(b => b.designation === c.replyTo)
  return i >= 0
    ? pad(i + 1)
    : c.replyTo
}
const cells = (designation: string) => gridCells(designation)
// a file that would not load (the reply deleted since, Telegram down): its WebM falls back to the still, the still to the label
const broken = ref(new Set<string>())
const breaks = (url: string) => broken.value = new Set(broken.value).add(url)
const shows = (c: DailyComment) => c.media?.filter(m => !broken.value.has(m.src)) ?? []
const plays = (m: DailyCommentMedia) => m.video && !still.value && !broken.value.has(m.video)
const KIND_LABEL: Record<DailyComment['kind'], string> = {
  text: '',
  photo: '[PHOTO]',
  sticker: '[STICKER]',
  voice: '[VOICE]',
  video: '[VIDEO]',
  file: '[FILE]',
}
</script>

<template>
  <div ref="root" class="ix" :class="{ roomy: wide, full }">
    <template v-if="comments.length">
      <button v-if="!wide" type="button" class="raised toggle" :aria-expanded="open" @click="open = !open">
        <span>{{ open ? '▾' : '▸' }} {{ pad(total) }} INTERCEPTS</span>
        <span class="muted">LAST {{ last }} JST</span>
      </button>
      <aside v-if="wide || open" class="sunken irail" :aria-label="`Replies on Telegram: ${total}`">
        <div v-if="wide" class="irail-hd">
          INTERCEPTS <span>{{ pad(total) }} · TELEGRAM</span>
        </div>
        <button v-if="!all && comments.length > shown.length" type="button" class="earlier" @click="all = true">
          ▴ {{ pad(comments.length - shown.length) }} EARLIER
        </button>
        <div class="list">
          <div v-for="c in shown" :key="`${c.time}${c.designation}`" class="ic">
            <span class="idb" :class="{ y: c.admin }" aria-hidden="true">
              <span class="face">
                <template v-if="c.admin">&gt;#</template>
                <svg v-else viewBox="0 0 5 5" width="24" height="24" shape-rendering="crispEdges">
                  <rect v-for="[x, y] in cells(c.designation)" :key="`${x}${y}`" :x="x" :y="y" width="1" height="1" fill="currentColor" />
                </svg>
              </span>
            </span>
            <div class="tx">
              <div class="slug">
                INTERCEPT {{ pad(place(c)) }}/{{ pad(total) }} · {{ when(c.time) }} JST<template v-if="c.kind !== 'text'">
                  · {{ c.kind.toUpperCase() }}
                </template>
              </div>
              <div class="des">
                <span v-if="c.admin" class="tag">ADMIN</span>
                <template v-else>
                  {{ c.designation }}<span class="tag ink" title="Person of interest">POI</span>
                </template>
                <span v-if="answers(c)" class="re">↳ {{ answers(c) }}</span>
              </div>
              <div v-for="m in shows(c)" :key="m.src" class="md" :class="c.kind" :style="m.ratio ? { '--r': m.ratio } : undefined">
                <video v-if="plays(m)" :src="m.video" :poster="m.src" autoplay muted loop playsinline disablepictureinpicture aria-hidden="true" @error="breaks(m.video!)" />
                <img v-else :src="m.src" :alt="c.kind === 'sticker' ? 'Sticker' : 'Photo'" loading="lazy" decoding="async" @error="breaks(m.src)">
              </div>
              <!-- cleaned by /api/daily's allowlist, every name replaced by a number, on the server -->
              <p v-if="c.html" class="txt" v-html="text(c.html)" />
              <p v-if="!shows(c).length && (!c.html || c.media)" class="txt kind">
                {{ KIND_LABEL[c.kind] }}<template v-if="c.media">
                  · UNAVAILABLE
                </template>
              </p>
            </div>
          </div>
        </div>
        <div class="tg">
          <span>{{ more > 0 ? `+${pad(more)} ON TELEGRAM` : 'NAMES WITHHELD' }}</span>
          <a v-if="full" class="btn sm" :href="telegram" target="_blank" rel="noopener">REPLY ON TELEGRAM ↗</a>
        </div>
      </aside>
    </template>
  </div>
</template>

<style scoped>
.ix {
  min-width: 0;
}
.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 0 10px;
  font: 600 11px/16px var(--font-mono);
  letter-spacing: 0.08em;
  text-align: left;
  color: var(--color-text);
  cursor: pointer;
}
.toggle .muted {
  margin-left: auto;
  font-weight: 500;
}
.irail {
  padding: 10px 14px 12px;
}
.ix:not(.roomy) .irail {
  border-top: 0;
  padding-top: 2px;
}
/* the post a link went to: the thread scrolls in its column and stays beside the post */
.ix.roomy.full .irail {
  position: sticky;
  top: calc(var(--nav-h, 40px) + 16px);
  max-height: calc(100vh - var(--nav-h, 40px) - 32px);
  overflow-y: auto;
}
.irail-hd {
  display: flex;
  justify-content: space-between;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--groove-a);
  font: 600 11px/16px var(--font-mono);
  letter-spacing: 0.08em;
}
.irail-hd span {
  font-weight: 500;
  color: var(--color-text-muted);
}
.earlier {
  display: block;
  width: 100%;
  padding: 8px 0 2px;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.06em;
  text-align: left;
  color: var(--color-link);
  cursor: pointer;
}
.ic {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: 10px;
  padding: 10px 0;
}
.ic + .ic {
  border-top: 1px solid var(--color-fill);
}
.ic .idb .face {
  color: var(--color-text);
}
.ic .idb.y .face {
  color: var(--color-title-text);
}
.slug {
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.02em;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.des {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 2px 0;
  font: 600 12px/18px var(--font-mono);
  letter-spacing: 0.04em;
}
.tag.ink {
  background: var(--color-text);
  color: var(--color-bg);
  box-shadow: none;
}
.re {
  font: 500 10px/14px var(--font-mono);
  color: var(--color-text-muted);
}
.txt {
  font-size: 14px;
  line-height: 22px;
  overflow-wrap: anywhere;
}
.txt :deep(a) {
  color: var(--color-link);
  text-decoration: underline;
}
.txt :deep(.ln) {
  color: var(--color-text-secondary);
}
.md {
  --r: 1;
  margin: 6px 0 4px;
  aspect-ratio: var(--r);
}
/* a photo fills the column up to 280px wide and 320px tall, its space held before it loads */
.md.photo {
  width: min(100%, 280px, calc(320px * var(--r)));
  background: var(--color-fill);
  border: 1px solid var(--groove-a);
}
/* a sticker sits in a 120px square, transparent, as in Telegram */
.md.sticker {
  width: min(120px, calc(120px * var(--r)));
}
.md img,
.md video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.txt.kind {
  font: 500 11px/18px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
.tg > span {
  white-space: nowrap;
}
.tg {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--groove-a);
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
</style>
