<script setup lang="ts">
import type { Post } from '~/types'
import { useRouter } from 'vue-router/auto'
import { englishOnly } from '~/logics'
import { isRead, machineRecords, recordNo } from '~/logics/machine'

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
const numbers = new Map(machineRecords(router.getRoutes()).map(r => [r.path, r.no]))
const mounted = useMounted()

function getGroupName(p: Post) {
  if (isFuture(p.date))
    return 'Upcoming'
  return getYear(p.date)
}
// one sunken table per year, with twelve month bars for how much was written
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
  <div class="list-posts">
    <div v-if="!posts.length" py2 class="lbl">
      No records.
    </div>

    <section v-for="g in groups" :key="g.name">
      <div class="yh">
        <b>{{ g.name }}</b>
        <span class="n">{{ g.posts.length }} {{ g.posts.length === 1 ? 'record' : 'records' }}</span>
        <span class="mo" aria-hidden="true">
          <i
            v-for="(c, m) in g.months" :key="m" :class="{ z: !c }"
            :style="{ height: `${c ? Math.max(3, Math.round(c / Math.max(...g.months) * 24)) : 1}px` }"
            :title="`${MONTHS[m]}: ${c}`"
          />
        </span>
      </div>
      <div class="tbl">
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
          <span class="no">{{ numbers.has(route.path) ? recordNo(numbers.get(route.path)!) : '' }}</span>
          <time>{{ md(route.date) }}</time>
          <span class="t">
            {{ route.title }}
            <span v-if="route.lang && route.lang !== 'zh'" class="en">EN</span>
            <span v-if="route.redirect || route.path.includes('://')" class="en">↗</span>
            <i v-if="mounted && isRead(route.path)" class="rd" title="Finished" />
            <span v-if="route.place" class="en">{{ route.place }}</span>
          </span>
          <span class="u">{{ route.duration || route.platform || '' }}</span>
        </component>
      </div>
    </section>
  </div>
</template>

<style scoped>
.list-posts {
  margin-top: 8px;
}
.yh {
  display: flex;
  align-items: flex-end;
  gap: 14px;
  margin: 44px 0 10px;
}
.yh b {
  font: 600 30px/34px var(--font-mono);
  color: var(--color-text);
}
.yh .n {
  font: 400 12px/18px var(--font-mono);
  color: var(--color-text-muted);
}
.yh .mo {
  margin-left: auto;
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 24px;
}
.yh .mo i {
  width: 10px;
  min-height: 1px;
  background: var(--color-text-secondary);
}
.yh .mo i.z {
  background: var(--edge-lo);
  opacity: 0.5;
}
.tr {
  grid-template-columns: 56px 48px 1fr auto;
}
@media (max-width: 640px) {
  .tr {
    grid-template-columns: 44px 1fr;
    gap: 2px 12px;
  }
  .tr .no,
  .tr .u,
  .yh .mo {
    display: none;
  }
}
</style>
