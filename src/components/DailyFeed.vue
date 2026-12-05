<script lang="ts">
import type { DailyPage, DailyPost } from '../../api/daily/_shared'
import { useHead } from '@unhead/vue'
import { reactive } from 'vue'
import { CHANNEL, dailyDateParts } from '../../api/daily/_shared'

interface Timeline {
  posts: DailyPost[]
  /** Cursor for the next older page; missing once the channel's first post is in */
  before?: number
}

// Everything loaded during this visit, by the API URL the timeline started from. Going Back
// renders it at once, so the router can restore the scroll position however far down it was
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
const route = useRoute()
const mounted = useMounted()

const tag = computed(() => typeof route.query.tag === 'string'
  ? route.query.tag
  : '')
const paged = computed(() => Boolean(route.query.before || route.query.after))

const apiUrl = computed(() => {
  const params = new URLSearchParams()
  for (const name of ['tag', 'before', 'after']) {
    const value = route.query[name]
    // Telegram's hashtag search ignores case, so one spelling keeps one cache entry
    if (typeof value === 'string' && value) {
      params.set(name, name === 'tag'
        ? value.toLowerCase()
        : value)
    }
  }
  const query = params.toString()
  return `/api/daily${query
    ? `?${query}`
    : ''}`
})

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
watch(apiUrl, () => olderError.value = false)

async function loadOlder() {
  const key = apiUrl.value
  const current = timelines.get(key)
  if (!current?.before || loadingOlder.value)
    return
  loadingOlder.value = true
  olderError.value = false
  try {
    const params = new URLSearchParams(key.split('?')[1])
    params.delete('after')
    params.set('before', String(current.before))
    const response = await fetch(`/api/daily?${params}`)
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

// A band row starts each new month, as the years do on /posts and /notes
const rows = computed(() => {
  let photos = 0
  return posts.value.map((post, index) => {
    const date = dailyDateParts(post.datetime)
    const previous = index
      ? dailyDateParts(posts.value[index - 1].datetime)
      : undefined
    const newYear = date.year !== previous?.year
    const row = {
      post,
      year: newYear ? date.year : undefined,
      month: newYear || date.month !== previous?.month
        ? `${date.month} ${date.year}`
        : undefined,
      // Photos are numbered across the whole page so the image preview steps from one post into the next
      photoIndex: photos,
    }
    photos += post.images.length
    return row
  })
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
    <SectHead :no="1" :title="tag && mounted ? `Tagged #${tag}` : 'Intercepts'" glyph="daily" status="Live" />
    <div class="acts daily-acts">
      <!-- The prerendered page has no query, so these only appear once the app runs -->
      <span v-if="tag && mounted" class="tag">#{{ tag }}</span>
      <RouterLink v-if="tag && mounted" class="btn" to="/daily">
        Show all
      </RouterLink>
      <RouterLink v-if="paged && mounted" class="btn" :to="tag ? { path: '/daily', query: { tag } } : '/daily'">
        Show latest
      </RouterLink>
      <span class="follow">
        <span class="lbl" aria-hidden="true">Follow</span>
        <span class="seg" role="group" aria-label="Follow">
          <a :href="`https://t.me/${CHANNEL}`" target="_blank" rel="noopener">Telegram</a>
          <a href="/daily/feed.xml" target="_blank">RSS</a>
        </span>
      </span>
    </div>

    <div class="tbl daily">
      <div v-if="!timeline && error" class="tr state">
        <span class="sec">Couldn't load posts from Telegram.</span>
        <button class="btn" @click="execute()">
          Try again
        </button>
      </div>
      <div v-else-if="!timeline" class="tr state">
        <span class="lbl">Loading…</span>
      </div>
      <div v-else-if="!posts.length" class="tr state">
        <span class="sec">Nothing here yet.</span>
        <RouterLink v-if="paged || tag" class="btn" to="/daily">
          Back to latest
        </RouterLink>
      </div>
      <template v-else>
        <template v-for="row in rows" :key="row.post.id">
          <div v-if="row.month" class="tr band">
            <span>{{ row.month }}</span>
          </div>
          <DailyEntry :post="row.post" :photo-index="row.photoIndex" />
        </template>
        <div ref="end" class="tr state">
          <template v-if="olderError">
            <span class="sec">Couldn't load older posts.</span>
            <button class="btn" @click="olderError = false">
              Try again
            </button>
          </template>
          <span v-else-if="timeline.before" class="lbl">Loading…</span>
          <span v-else class="lbl">The first post</span>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.daily-acts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
/* the two ways to follow as one control, at the row's end */
.follow {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.tr.band {
  grid-template-columns: minmax(0, 1fr);
}
.tr.state {
  grid-template-columns: minmax(0, 1fr) auto;
  min-height: 44px;
}
</style>
