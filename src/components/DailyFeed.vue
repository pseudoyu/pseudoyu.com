<script lang="ts">
import type { DailyPage, DailyPost } from '../../api/daily/_shared'
import { useHead } from '@unhead/vue'
import { reactive } from 'vue'
import { dailyDateParts } from '../../api/daily/_shared'
import { backupLine, backups } from '../logics/backup'
import { reducedMotion } from '../logics/machine'

interface Timeline {
  posts: DailyPost[]
  /** Cursor for the next older page; missing once the channel's first post is in */
  before?: number
}

// Everything loaded during this visit. Coming back renders it at once, so the router can restore the scroll position
// however far down it was
const timelines = reactive(new Map<string, Timeline>())

/** Newest first, one copy of each post; `incoming` wins over `kept` */
function merge(kept: DailyPost[], incoming: DailyPost[]): DailyPost[] {
  const byId = new Map([
    ...kept,
    ...incoming,
  ].map(post => [post.id, post]))
  return [
    ...byId.values(),
  ].sort((a, b) => b.id - a.id)
}
</script>

<script setup lang="ts">
// One timeline, newest first, with nothing to filter or page by (Yu 2026-12-06: no links, no way in)
const apiUrl = ref('/api/daily')

// The newest posts come from Telegram at visit time, so the prerendered page only holds the loading state
const { data, error, execute } = useFetch(apiUrl, {
  immediate: false,
  refetch: true,
  // Navigating mid-load aborts the old request, which VueUse would otherwise report as an error
  onFetchError: ctx => ctx.error?.name === 'AbortError'
    ? { error: null }
    : ctx,
}).json<DailyPage>()
onMounted(execute)

watch(data, (page) => {
  if (!page)
    return
  const current = timelines.get(apiUrl.value)
  // A refresh puts new posts on top and keeps the older ones already loaded below
  timelines.set(apiUrl.value, current
    ? {
        posts: merge(current.posts, page.posts),
        before: current.before,
      }
    : { posts: page.posts, before: page.before })
})

const timeline = computed(() => timelines.get(apiUrl.value))
const posts = computed(() => timeline.value?.posts ?? [])

// Like the blog's other lists there are no paging links: older posts load as the end comes near
const end = ref<HTMLElement>()
const nearEnd = useElementVisibility(end, { rootMargin: '0px 0px 800px 0px' })
const loadingOlder = ref(false)
const olderError = ref(false)

async function loadOlder() {
  const key = apiUrl.value
  const current = timelines.get(key)
  if (!current?.before || loadingOlder.value)
    return
  loadingOlder.value = true
  olderError.value = false
  try {
    const response = await fetch(`/api/daily?before=${current.before}`)
    if (!response.ok)
      throw new Error(`/api/daily answered ${response.status}`)
    const page: DailyPage = await response.json()
    const latest = timelines.get(key) ?? current
    // A cursor that does not move back would load the same page forever
    const before = page.before && page.before < current.before
      ? page.before
      : undefined
    timelines.set(key, {
      posts: merge(latest.posts, page.posts),
      before,
    })
  }
  catch {
    olderError.value = true
  }
  finally {
    loadingOlder.value = false
  }
}

// Keeps loading while the end stays in view, as on a tall screen
watchEffect(() => {
  if (nearEnd.value && timeline.value?.before && !loadingOlder.value && !olderError.value)
    loadOlder()
})

// The newest post this browser was shown before this visit: what came after it is new. Kept only here; the visit's
// starting point holds for the tab, so a reload does not forget what was new
const lastShown = useLocalStorage<number>('machine.daily-last', 0)
const since = ref(0)
watch(posts, (list) => {
  if (!list.length)
    return
  if (!since.value) {
    const kept = Number(sessionStorage.getItem('machine.daily-since'))
    since.value = kept || lastShown.value || -1
    sessionStorage.setItem('machine.daily-since', String(since.value))
  }
  lastShown.value = Math.max(lastShown.value, list[0].id)
})

// Each Tokyo day is one printed backup, the way the Machine kept itself through its nightly wipe: a band row starts
// each new month above it, as the years do on /posts and /notes, and its foot line counts the day. The last day of a
// page that has more to load is not finished yet, so its foot keeps its place unprinted and the footer below does not jump when it prints
const days = computed(() => {
  let previous: ReturnType<typeof dailyDateParts> | undefined
  const list = backups(posts.value)
  return list.map((b, i) => {
    const date = dailyDateParts(b.posts[0].datetime)
    const month = date.year !== previous?.year || date.month !== previous?.month
      ? `${date.month} ${date.year}`
      : undefined
    previous = dailyDateParts(b.posts[b.posts.length - 1].datetime)
    const fresh = since.value > 0
      ? b.posts.filter(p => p.id > since.value).length
      : 0
    return {
      day: b.day,
      month,
      rows: b.posts.map(post => ({ post })),
      foot: `${backupLine(b.day, b.posts.length)}${fresh
        ? ` · ${fresh} NEW SINCE LAST VISIT`
        : ''}`,
      pending: i === list.length - 1 && Boolean(timeline.value?.before),
    }
  })
})

// the newest day feeds out of the printer once a day, the first time it is shown; reduced motion shows it printed
const fed = useLocalStorage('machine.daily-fed', '')
const feeding = ref('')
watch(() => days.value[0]?.day, (d) => {
  if (!d || fed.value === d)
    return
  fed.value = d
  if (!reducedMotion())
    feeding.value = d
})

useHead({
  link: [
    {
      rel: 'alternate',
      type: 'application/rss+xml',
      title: 'Daily - pseudoyu',
      href: '/daily/feed.xml',
    },
  ],
})
</script>

<template>
  <section class="sect">
    <SectHead :no="1" title="Intercepts" glyph="daily" status="Live" />

    <div class="tbl daily">
      <div v-if="!timeline && error" class="tr state">
        <span class="sec">Couldn't load posts from Telegram.</span>
        <button class="btn" @click="execute()">
          Try again
        </button>
      </div>
      <div v-else-if="!timeline" class="tr state wait">
        <span class="lbl">INTERCEPTING…</span>
      </div>
      <div v-else-if="!posts.length" class="tr state">
        <span class="sec">NO SIGNAL</span>
      </div>
      <template v-else>
        <template v-for="d in days" :key="d.day">
          <div v-if="d.month" class="tr band">
            <span>{{ d.month }}</span>
          </div>
          <div class="bk" :class="{ feed: feeding === d.day }" @animationend="feeding = ''">
            <DailyEntry v-for="row in d.rows" :key="row.post.id" :post="row.post" />
            <div class="bk-foot" :class="{ pending: d.pending }">
              {{ d.foot }}
            </div>
          </div>
        </template>
        <div ref="end" class="tr state">
          <template v-if="olderError">
            <span class="sec">Couldn't load older posts.</span>
            <button class="btn" @click="olderError = false">
              Try again
            </button>
          </template>
          <span v-else-if="timeline.before" class="lbl">INTERCEPTING…</span>
          <span v-else class="lbl">The first post</span>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
/* the head's title a set width (Plex's own, in em), so the rule after it stays put when Plex replaces the stand-in font */
.sect :deep(.ch-head h2) {
  min-width: 4.8em;
}
.tr.band {
  grid-template-columns: minmax(0, 1fr);
}
.tr.state {
  grid-template-columns: minmax(0, 1fr) auto;
  min-height: 44px;
}
/* the posts arrive after the page shows, so while they load the footer waits below the fold instead of jumping down */
.tr.state.wait {
  align-items: start;
  min-height: 100vh;
}
/* a day's backup: continuous paper with its sprocket holes down both edges, torn at the perforation under its foot */
.bk {
  --ring: var(--edge-lo);
  --holes: radial-gradient(circle, var(--color-bg) 0 2.5px, var(--ring) 3px 3.5px, transparent 4px);
  padding: 0 16px;
  background:
    var(--holes) left 1px top 4px / 14px 18px repeat-y,
    var(--holes) right 1px top 4px / 14px 18px repeat-y;
}
html.dark .bk {
  --ring: var(--edge-k);
}
.bk-foot {
  padding: 4px 12px 7px 84px;
  border-bottom: 1px dashed var(--ring);
  font: var(--type-label);
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
}
.bk-foot.pending {
  visibility: hidden;
}
/* the newest day comes out of the printer once a day: in the printer's steps, top line first */
.bk.feed {
  clip-path: inset(0);
  animation: feed 400ms steps(8, end) both;
}
@keyframes feed {
  from {
    clip-path: inset(0 0 100% 0);
    transform: translateY(-16px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .bk.feed {
    animation: none;
  }
}
@media (max-width: 720px) {
  .bk {
    padding: 0 10px;
    background-size: 10px 18px;
  }
  .bk-foot {
    padding-left: 64px;
  }
}
</style>
