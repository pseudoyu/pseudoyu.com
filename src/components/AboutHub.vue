<script setup lang="ts">
import { iconFor } from '~/logics/machine'

// About is the hub: the pages that left the top nav are reached from here, and the support buttons live here. It
// stands beside the about text as a side panel, two etched groups; the rail leaves them out, since they sit beside
// the text rather than after it
const LINKS = [
  ['Media', '/media', 'Books, films and shows I enjoyed'],
  ['Friends', '/friends', 'Associates, and the people who back this'],
  ['House', '/house', 'Home, as a floor plan'],
  ['Chat', '/chat', 'Line 4: talk to me'],
] as const
</script>

<template>
  <aside class="hub-side">
    <section id="elsewhere" class="group">
      <h3>Elsewhere here</h3>
      <div class="tbl hub">
        <RouterLink v-for="[name, to, line] in LINKS" :key="to" class="tr" :to="to">
          <span class="n"><img class="ico" :src="iconFor(to)" alt="" width="16" height="16">{{ name }}</span><span class="sec">{{ line }}</span>
        </RouterLink>
      </div>
    </section>
    <section id="support" class="group">
      <h3>Support</h3>
      <SponsorButtons />
    </section>
  </aside>
</template>

<style scoped>
.hub-side {
  display: grid;
  gap: 32px;
  align-content: start;
}
.group {
  padding-top: 22px;
}
.hub .tr {
  grid-template-columns: minmax(0, 1fr);
  gap: 2px;
  padding-top: 8px;
  padding-bottom: 8px;
}
.n {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sec {
  font: var(--type-data);
}
.group :deep(.lead) {
  margin: 0;
  font: var(--type-body);
  color: var(--color-text-secondary);
}
.group :deep(.acts) {
  margin-top: 16px;
  display: grid;
}
.group :deep(.acts .btn) {
  justify-content: center;
}
</style>
