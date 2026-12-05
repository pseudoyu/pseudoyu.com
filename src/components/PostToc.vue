<script setup lang="ts">
import { railOn } from '~/logics/machine'

// The record's outline, right of the text: the section you are in lit, and how far in you are. When the channel
// rail lists the sections on the left, this keeps only how far in
interface Head { id: string, text: string, level: number }

const heads = ref<Head[]>([])
const active = ref('')
const minutes = ref(0)

onMounted(() => {
  const article = document.querySelector('main article')
  if (!article)
    return
  heads.value = Array.from(article.querySelectorAll<HTMLElement>('h2[id], h3[id]'))
    .map(h => ({
      id: h.id,
      text: (h.textContent || '').replace(/^#\s*|\s*#$/g, '').trim(),
      level: h.tagName === 'H2'
        ? 2
        : 3,
    }))
  const words = (article.textContent || '').replace(/\s+/g, '').length
  minutes.value = Math.max(1, Math.round(words / 400))
})

const { y } = useWindowScroll()
const { height } = useWindowSize()
const progress = computed(() => {
  if (typeof document === 'undefined')
    return 0
  const total = document.documentElement.scrollHeight - height.value
  return total > 0
    ? Math.min(1, Math.max(0, y.value / total))
    : 0
})
watch(y, () => {
  let cur = ''
  for (const h of heads.value) {
    const el = document.getElementById(h.id)
    if (el && el.getBoundingClientRect().top < 120)
      cur = h.id
  }
  active.value = cur
}, { immediate: true })
</script>

<template>
  <nav class="post-toc group" aria-label="Outline">
    <h3>In this record</h3>
    <a
      v-for="h in railOn ? [] : heads" :key="h.id" :href="`#${h.id}`"
      :class="{ on: h.id === active, sub: h.level === 3 }"
    >{{ h.text }}</a>
    <div class="prog">
      <span class="meter" aria-hidden="true"><i v-for="i in 10" :key="i" :class="{ on: i <= Math.round(progress * 10) }" /></span>
      <div>Read <b>{{ Math.round(progress * 100) }}%</b> · <b>{{ Math.max(0, Math.round(minutes * (1 - progress))) }} min</b> left</div>
    </div>
  </nav>
</template>

<style scoped>
.post-toc {
  padding-top: 16px;
  position: sticky;
  top: 60px;
  margin-top: 10px;
}
a {
  display: block;
  padding: 3px 0 3px 12px;
  font: var(--type-data);
  color: var(--color-text-muted);
  box-shadow: inset 1px 0 var(--edge-lo);
}
a.sub {
  padding-left: 24px;
  font-size: 12px;
}
a:hover {
  color: var(--color-text);
}
a.on {
  color: var(--color-text);
  box-shadow:
    inset 3px 0 var(--color-sel),
    inset 4px 0 var(--mark-key);
}
.prog {
  margin-top: 12px;
  font: 400 12px/20px var(--font-mono);
  color: var(--color-text-muted);
}
.prog b {
  font-weight: 500;
  color: var(--color-text);
}
.meter {
  display: flex;
  gap: 3px;
  margin-bottom: 6px;
}
.meter i {
  width: 12px;
  height: 12px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
}
.meter i.on {
  background: var(--color-text-secondary);
  border-color: var(--edge-k);
}
@media (max-width: 1100px) {
  .post-toc {
    display: none;
  }
}
</style>
