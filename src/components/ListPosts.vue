<script setup lang="ts">
import type { Post } from '~/types'
import { useRouter } from 'vue-router/auto'
import { englishOnly } from '~/logics'
import { isRead, machineRecords, machineView, pFinish, recordNo } from '~/logics/machine'

const props = defineProps<{
  type?: string
  posts?: Post[]
  extra?: Post[]
}>()

const router = useRouter()
const routes: Post[] = router.getRoutes()
  // should also include /zh to support history posts
  .filter(i => (i.path.startsWith('/posts') || i.path.startsWith('/zh')) && i.meta.frontmatter.date && !i.meta.frontmatter.draft)
  .filter(i => !i.path.endsWith('.html') && (i.meta.frontmatter.type || 'blog').split('+').includes(props.type))
  .map(i => ({
    path: i.meta.frontmatter.redirect || i.path,
    title: i.meta.frontmatter.title,
    date: i.meta.frontmatter.date,
    lang: i.meta.frontmatter.lang,
    duration: i.meta.frontmatter.duration,
    recording: i.meta.frontmatter.recording,
    upcoming: i.meta.frontmatter.upcoming,
    redirect: i.meta.frontmatter.redirect,
    place: i.meta.frontmatter.place,
  }))

const posts = computed(() =>
  [
    ...(props.posts || routes),
    ...props.extra || [],
  ]
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .filter(i => !englishOnly.value || !i.lang || i.lang === 'en'),
)

const getYear = (a: Date | string | number) => new Date(a).getFullYear()
const isFuture = (a?: Date | string | number) => a && new Date(a) > new Date()

// R-numbers come from the whole archive, so a record keeps its number on every list
const records = machineRecords(router.getRoutes())
const byPath = new Map(records.map(r => [r.path, r]))
const numbers = new Map(records.map(r => [r.path, r.no]))
const mounted = useMounted()
// podcasts and other outside lists have no record numbers: their column goes
const numbered = computed(() => posts.value.some(p => numbers.has(p.path)))
// its view adds the chance this visitor reads each record to the end
const odds = computed(() => mounted.value && machineView.value && numbered.value)
function pf(path: string) {
  const r = byPath.get(path)
  return r
    ? pFinish(r, records).toFixed(2)
    : ''
}

function getGroupName(p: Post) {
  if (isFuture(p.date))
    return 'Upcoming'
  return getYear(p.date)
}
// one sunken table, a band per year with twelve month bars for how much was written
const groups = computed(() => {
  const out: { name: string | number, posts: Post[], months: number[] }[] = []
  for (const p of posts.value) {
    const name = getGroupName(p)
    let g = out[out.length - 1]
    if (!g || g.name !== name) {
      g = {
        name,
        posts: [],
        months: Array.from({ length: 12 }).fill(0),
      }
      out.push(g)
    }
    g.posts.push(p)
    g.months[new Date(p.date).getMonth()]++
  }
  return out
})
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]
function md(d: string) {
  const date = new Date(d)
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
</script>

<template>
  <section class="sect list-posts">
    <SectHead
      :no="1" title="By year" :glyph="type === 'note' ? 'notes' : posts.some(p => p.path.includes('://')) ? 'podcasts' : 'posts'"
      :status="`${posts.length} ${posts.length === 1 ? 'record' : 'records'}`"
    />
    <div class="tbl" :class="{ nonum: !numbered, odds }">
      <div class="tr head">
        <span v-if="numbered">No.</span><span>Date</span><span>Title</span><span class="u">Length</span><span v-if="odds" class="pf">P(finish)</span>
      </div>
      <div v-if="!posts.length" class="tr">
        <span class="muted">No records.</span>
      </div>
      <template v-for="g in groups" :key="g.name">
        <div :id="`y-${String(g.name).toLowerCase()}`" class="tr band" :data-ch="String(g.name)">
          <span>{{ g.name }} · {{ g.posts.length }} {{ g.posts.length === 1 ? 'record' : 'records' }}</span>
          <span class="mo" aria-hidden="true">
            <i
              v-for="(c, m) in g.months" :key="m" :class="{ z: !c }"
              :style="{ height: `${c ? Math.max(3, Math.round(c / Math.max(...g.months) * 14)) : 1}px` }"
              :title="`${MONTHS[m]}: ${c}`"
            />
          </span>
        </div>
        <component
          :is="route.path.includes('://') ? 'a' : 'RouterLink'"
          v-for="route in g.posts" :key="route.path"
          v-bind="
            route.path.includes('://') ? {
              href: route.path,
              target: '_blank',
              rel: 'noopener noreferrer',
            } : {
              to: route.path,
            }
          "
          class="tr item"
          :data-lock="numbers.has(route.path) ? recordNo(numbers.get(route.path)!) : ''"
        >
          <span v-if="numbered" class="no">{{ numbers.has(route.path) ? recordNo(numbers.get(route.path)!) : '' }}</span>
          <time>{{ md(route.date) }}</time>
          <span class="t">
            {{ route.title }}
            <span v-if="route.lang && route.lang !== 'zh'" class="tag quiet">{{ route.lang }}</span>
            <span v-if="route.redirect || route.path.includes('://')" class="tag quiet">External</span>
            <i v-if="mounted && isRead(route.path)" class="rd" title="Finished" />
            <span v-if="route.place" class="tag quiet">{{ route.place }}</span>
          </span>
          <span class="u">{{ route.duration || route.platform || '' }}</span>
          <span v-if="odds" class="pf">{{ pf(route.path) }}</span>
        </component>
      </template>
    </div>
  </section>
</template>

<style scoped>
.tr {
  grid-template-columns: 64px 52px minmax(0, 1fr) 56px;
}
.nonum .tr {
  grid-template-columns: 52px minmax(0, 1fr) 56px;
}
.odds .tr:not(.band) {
  grid-template-columns: 64px 52px minmax(0, 1fr) 56px 72px;
}
.pf {
  text-align: right;
  font: var(--type-data);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.tr.head .pf {
  font: inherit;
}
.tr.band {
  grid-template-columns: minmax(0, 1fr) auto;
}
.mo {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 14px;
}
.mo i {
  width: 6px;
  min-height: 1px;
  background: var(--color-text-secondary);
}
.mo i.z {
  background: var(--edge-lo);
}
@media (max-width: 720px) {
  .tr:not(.head):not(.band),
  .nonum .tr:not(.head):not(.band) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 12px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .tr.head,
  .tr .no,
  .mo {
    display: none;
  }
  .tr .t {
    grid-column: 1;
    grid-row: 1;
    font: 400 15px/20px var(--font-body);
  }
  .tr time {
    grid-column: 1;
    grid-row: 2;
  }
  .tr .u {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  .odds .tr .u {
    grid-row: 1;
  }
  .tr .pf {
    grid-column: 2;
    grid-row: 2;
  }
}
</style>
