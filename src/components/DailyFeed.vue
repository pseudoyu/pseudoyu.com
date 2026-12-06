<script lang="ts">
import type { DailyPage } from '../../api/daily/_shared'
import type { DailyWindow } from '../logics/daily-window'
import { useHead } from '@unhead/vue'
import { shallowRef } from 'vue'
import { dailyDateParts } from '../../api/daily/_shared'
import { backupLine, backups } from '../logics/backup'
import { atOf, join, newer, older, resolve, windowOf } from '../logics/daily-window'
import { jst } from '../logics/jst'
import { reducedMotion } from '../logics/machine'
import { openIntercept } from '../logics/seen'

// Everything loaded during this visit. Coming back renders it at once, so the router can restore the scroll position
// however far down it was
const kept = shallowRef<DailyWindow>()

async function getPage(query = ''): Promise<DailyPage> {
  const response = await fetch(`/api/daily${query}`)
  if (!response.ok)
    throw new Error(`/api/daily answered ${response.status}`)
  return response.json()
}

const frame = () => new Promise(requestAnimationFrame)
// what the reader does that ends the hold on a post they were brought to
const HANDS = [
  'wheel',
  'touchstart',
  'keydown',
  'pointerdown',
] as const
</script>

<script setup lang="ts">
// One timeline, newest first, with nothing to filter or page by (Yu 2026-12-06: no links, no way in). A post's own
// address is its place in it (/daily?at=, dailyAt): the timeline then starts at that post and loads both ways
const route = useRoute()
const at = computed(() => atOf(route.query))
const timeline = computed(() => kept.value)
const posts = computed(() => timeline.value?.posts ?? [])
const error = ref(false)
/** Off while a link is being followed, so nothing loads above the post before it has landed */
const settled = ref(false)

// The newest posts come from Telegram at visit time, so the prerendered page only holds the loading state. A refresh
// puts new posts on top and keeps the older ones already loaded below
async function loadLatest() {
  error.value = false
  try {
    kept.value = join(kept.value, windowOf(await getPage()))
  }
  catch {
    error.value = true
  }
  settled.value = true
}

// ---- following a link to one post: the Machine finds it and locks on ----
/** The entry locked on: its corner marks, its date in yellow and a line saying what was found, for a moment */
const lock = shallowRef<{ id: number, label: string, long: boolean }>()
/** The post a link went to keeps its replies open in full, as its own page did */
const opened = ref<number>()
/** Said at the top when there was nothing to land on at all */
const notice = ref('')
let lockTimer: ReturnType<typeof setTimeout> | undefined
let release: (() => void) | undefined

async function land(to: number) {
  error.value = false
  notice.value = ''
  settled.value = false
  release?.()
  let hit = resolve(kept.value, to)
  if (!hit) {
    try {
      // the page that starts at the post, so it is the first one; its newer neighbours load above on the way up
      const asked = { before: to + 1 }
      kept.value = join(kept.value, windowOf(await getPage(`?before=${asked.before}`), asked))
      hit = resolve(kept.value, to)
      // a number from before the channel began: nothing to land on, so the newest, and say so
      if (!hit)
        await loadLatest()
    }
    catch {
      error.value = true
      return
    }
  }
  // the address moved on while it loaded
  if (to !== at.value)
    return
  if (!hit) {
    notice.value = `INTERCEPT #${to} NOT IN THE RECORDS`
    settled.value = true
    return
  }

  lock.value = undefined
  const before = hit.missing
    ? undefined
    : openIntercept(hit.id)
  const last = before && jst(before)
  opened.value = hit.id
  await nextTick()
  lock.value = {
    id: hit.id,
    label: hit.missing
      ? `INTERCEPT #${to} NOT IN THE RECORDS`
      : `INTERCEPT #${hit.id}${last
        ? ` · LAST SEEN ${last.slice(5, 10)} ${last.slice(11, 16)}`
        : ''}`,
    long: hit.missing,
  }
  clearTimeout(lockTimer)
  lockTimer = setTimeout(() => lock.value = undefined, hit.missing
    ? 6000
    : 2600)
  // after the router's own scroll for this navigation, which runs on the next tick
  await frame()
  const el = document.getElementById(`intercept-${hit.id}`)
  if (!el) {
    settled.value = true
    return
  }
  // to its place, its scroll-margin-top a quarter down
  const behavior = reducedMotion()
    ? 'auto'
    : 'smooth'
  hold(() => el.scrollIntoView({ block: 'start', behavior }))
}

/**
 * Puts what the reader is looking at in its place and keeps it there while the timeline settles around it: replies and
 * pictures above it arriving, fonts swapping. Ends after two seconds, or once the reader scrolls
 */
function hold(place: () => void) {
  release?.()
  place()
  const watcher = new ResizeObserver(place)
  watcher.observe(list.value!)
  const stop = () => {
    watcher.disconnect()
    clearTimeout(timer)
    HANDS.forEach(name => removeEventListener(name, stop))
    release = undefined
    settled.value = true
  }
  const timer = setTimeout(stop, 2000)
  HANDS.forEach(name => addEventListener(name, stop, { passive: true }))
  release = stop
}

onMounted(() => {
  const to = at.value
  if (to === undefined)
    return loadLatest()
  // Back to a post already landed on: the router puts the scroll back where the reader left it
  const back = history.state?.forward && resolve(kept.value, to)
  if (back) {
    opened.value = back.id
    settled.value = true
    return
  }
  land(to)
})
// a link followed on /daily itself (a reply's Re), or the plain address again; not the way out to another page
const here = route.path
watch(at, (to) => {
  if (route.path !== here)
    return
  if (to === undefined)
    loadLatest()
  else
    land(to)
})
onBeforeUnmount(() => {
  release?.()
  clearTimeout(lockTimer)
})

function retry() {
  if (at.value === undefined)
    loadLatest()
  else
    land(at.value)
}

// Like the blog's other lists there are no paging links: older posts load as the end comes near
const end = ref<HTMLElement>()
const nearEnd = useElementVisibility(end, { rootMargin: '0px 0px 800px 0px' })
const loadingOlder = ref(false)
const olderError = ref(false)

async function loadOlder() {
  const current = kept.value
  if (current?.before === undefined || loadingOlder.value)
    return
  loadingOlder.value = true
  olderError.value = false
  try {
    const asked = { before: current.before }
    const page = windowOf(await getPage(`?before=${asked.before}`), asked)
    if (kept.value === current)
      kept.value = older(current, page)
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

// A timeline that starts at a linked post has newer ones above it: they load as the top comes near, and go in without
// moving what is on screen
const start = ref<HTMLElement>()
const list = ref<HTMLElement>()
const nearStart = useElementVisibility(start, { rootMargin: '800px 0px 0px 0px' })
const loadingNewer = ref(false)
const newerError = ref(false)

async function loadNewer() {
  const current = kept.value
  if (current?.after === undefined || loadingNewer.value)
    return
  loadingNewer.value = true
  newerError.value = false
  try {
    const asked = { after: current.after }
    const page = windowOf(await getPage(`?after=${asked.after}`), asked)
    if (kept.value !== current)
      return
    // the first entry still on screen stays where it is, also while the new posts' replies come in above it (a browser
    // without scroll anchoring would let it slide down, one with it anchors on the band that moves away)
    const anchor = [
      ...list.value?.querySelectorAll<HTMLElement>('.entry') ?? [],
    ].find(e => e.getBoundingClientRect().bottom > 0)
    const top = anchor?.getBoundingClientRect().top ?? 0
    kept.value = newer(current, page)
    await nextTick()
    if (anchor) {
      hold(() => {
        const moved = anchor.getBoundingClientRect().top - top
        if (Math.abs(moved) >= 1)
          window.scrollBy(0, moved)
      })
    }
    // the top has moved far up: let the visibility catch up before the watch below asks again
    await frame()
    await frame()
  }
  catch {
    newerError.value = true
  }
  finally {
    loadingNewer.value = false
  }
}

watchEffect(() => {
  if (settled.value && nearStart.value && timeline.value?.after !== undefined && !loadingNewer.value && !newerError.value)
    loadNewer()
})

// The newest post this browser was shown before this visit: what came after it is new. Kept only here; the visit's
// starting point holds for the tab, so a reload does not forget what was new
const lastShown = useLocalStorage<number>('machine.daily-last', 0)
const since = ref(0)
watch(posts, (list) => {
  if (!list.length)
    return
  if (!since.value) {
    const saved = Number(sessionStorage.getItem('machine.daily-since'))
    since.value = saved || lastShown.value || -1
    sessionStorage.setItem('machine.daily-since', String(since.value))
  }
  lastShown.value = Math.max(lastShown.value, list[0].id)
})

// Each Tokyo day is one printed backup, the way the Machine kept itself through its nightly wipe: a band row starts
// each new month above it, as the years do on /posts and /notes, and its foot line counts the day. A day at either end
// with more to load is not finished yet, so its foot keeps its place unprinted and nothing jumps when it prints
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
      pending: (i === list.length - 1 && Boolean(timeline.value?.before))
        || (i === 0 && timeline.value?.after !== undefined),
    }
  })
})

// the newest day feeds out of the printer once a day, the first time it is shown; reduced motion shows it printed.
// A timeline that starts further back has not reached the newest day yet
const fed = useLocalStorage('machine.daily-fed', '')
const feeding = ref('')
watch(() => days.value[0]?.day, (d) => {
  if (!d || fed.value === d || timeline.value?.after !== undefined)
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

    <div ref="list" class="tbl daily">
      <div v-if="!timeline && error" class="tr state">
        <span class="sec">Couldn't load posts from Telegram.</span>
        <button class="btn" @click="retry()">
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
        <div v-if="notice" class="tr state" role="status">
          <span class="lbl">{{ notice }}</span>
        </div>
        <div v-if="error" class="tr state">
          <span class="sec">Couldn't load that post from Telegram.</span>
          <button class="btn" @click="retry()">
            Try again
          </button>
        </div>
        <div v-if="timeline.after !== undefined" ref="start" class="tr state">
          <template v-if="newerError">
            <span class="sec">Couldn't load newer posts.</span>
            <button class="btn" @click="newerError = false">
              Try again
            </button>
          </template>
          <span v-else class="lbl">INTERCEPTING…</span>
        </div>
        <template v-for="d in days" :key="d.day">
          <div v-if="d.month" class="tr band">
            <span>{{ d.month }}</span>
          </div>
          <div class="bk" :class="{ feed: feeding === d.day }" @animationend.self="feeding = ''">
            <DailyEntry
              v-for="row in d.rows" :key="row.post.id" :post="row.post"
              :full="opened === row.post.id"
              :lock="lock?.id === row.post.id ? lock : undefined"
            />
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
  /* on a phone the line wraps in two even halves, not with "ENTRY" alone under it */
  text-wrap: balance;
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
