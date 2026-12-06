<script setup lang="ts">
import type { MediaType } from '../../data/media'
import { media } from '../../data/media'
import { channels } from '../logics/machine'

const route = useRoute()

const type = computed<MediaType>(() => route.query.type as MediaType || 'book')
const rows = computed(() => media[type.value].filter(m => !m.state))
// a column only shows when some row in this kind fills it
const cols = computed(() => [
  'minmax(0, 1.4fr)',
  'minmax(0, 1fr)',
  rows.value.some(m => m.date)
    ? '64px'
    : '',
  rows.value.some(m => m.note)
    ? 'minmax(0, 1fr)'
    : '',
].filter(Boolean).join(' '))
const name = (t: string) => t[0].toUpperCase() + t.slice(1)
// the rail lists the kinds, the one open marked
onMounted(() => watchEffect(() => channels.value = Object.keys(media).map(t => ({
  label: name(t),
  to: `/media?type=${t}`,
  on: t === type.value,
}))))
onUnmounted(() => channels.value = null)
const hasDate = computed(() => rows.value.some(m => m.date))
const hasNote = computed(() => rows.value.some(m => m.note))
</script>

<template>
  <section class="sect">
    <SectHead :no="1" :title="name(type)" glyph="media" :status="`${rows.length} kept`" />
    <!-- a kind is a tab, not a page: the address is replaced, so the list changes under the pointer without the page
         going back to its top, and Back still leaves the page, as House's rooms do -->
    <nav class="seg" aria-label="Kinds">
      <RouterLink
        v-for="t of Object.keys(media)"
        :key="t"
        :to="{ query: { type: t } }"
        replace
        :class="{ on: type === t }"
        :aria-current="type === t ? 'page' : undefined"
      >
        {{ name(t) }}<i>{{ media[t as MediaType].filter(m => !m.state).length }}</i>
      </RouterLink>
    </nav>
    <div class="tbl media" lang="ja" :style="{ '--cols': cols }">
      <div class="tr head">
        <span>Title</span><span>By</span><span v-if="hasDate">Year</span><span v-if="hasNote">Note</span>
      </div>
      <div v-for="m of rows" :key="m.name" class="tr" v-bind="m.lang ? { lang: m.lang } : {}">
        <span>{{ m.name }}</span>
        <span class="sec">{{ m.creator }}</span>
        <span v-if="hasDate" class="mono muted">{{ m.date }}</span>
        <span v-if="hasNote" class="sec">{{ m.note }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tbl {
  margin-top: 16px;
}
.tr {
  grid-template-columns: var(--cols);
}
.mono {
  font-size: 12px;
}
@media (max-width: 720px) {
  /* one row across the page, all five kinds in sight: their counts stay off (the head counts the open one); on a
     screen too narrow even so it scrolls sideways, the page's edges as its ends */
  .seg {
    margin: 0 -16px;
    padding: 0 16px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .seg > * {
    flex: 1 0 auto;
    padding: 0 8px;
  }
  .seg i {
    display: none;
  }
  .tr:not(.head) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 12px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .tr :nth-child(2) {
    grid-column: 1;
    grid-row: 2;
    font-size: 12px;
  }
  .tr :nth-child(3) {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  .tr :nth-child(4):empty,
  .tr.head {
    display: none;
  }
  .tr :nth-child(4) {
    grid-column: 1 / -1;
    font-size: 12px;
  }
}
</style>
