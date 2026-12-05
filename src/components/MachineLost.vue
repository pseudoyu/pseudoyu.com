<script setup lang="ts">
import { machineRecords, numberFor, recordNo } from '~/logics/machine'

// 404: the address the visitor asked for, hashed into a number; it is irrelevant
const route = useRoute()
const records = machineRecords(useRouter().getRoutes()).filter(r => r.type.includes('blog'))
const num = computed(() => numberFor(route.path))
</script>

<template>
  <div class="lost not-prose">
    <div class="pr">
      <span class="p">&gt;#</span><span class="c">cat {{ route.path }}</span><span class="w">no such record</span>
    </div>
    <div class="num">
      {{ num }}<span class="bx"><b>IRRELEVANT</b></span>
    </div>
    <p>This address is not in the records. The number has been filed away.<br>Nice to meet you tho!</p>
    <div class="tbl">
      <RouterLink v-for="r in records.slice(0, 5)" :key="r.path" :to="r.path" class="tr" :data-lock="recordNo(r.no)">
        <span class="no">{{ recordNo(r.no) }}</span><time>{{ r.date.slice(0, 10) }}</time><span class="t">{{ r.title }}</span><span class="u">{{ r.duration }}</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.lost {
  max-width: 820px;
  margin: 0 auto;
}
.num {
  position: relative;
  display: inline-block;
  margin-top: 48px;
  padding: 6px 12px;
  font: 600 44px/52px var(--font-mono);
  letter-spacing: 0.04em;
  color: var(--color-text);
}
.num .bx {
  inset: 0;
  border-color: var(--edge-k);
}
.num .bx b {
  background: var(--color-title);
  color: var(--color-title-dim);
}
p {
  margin: 28px 0 24px;
  font: 400 16px/28px var(--font-body);
  color: var(--color-text-secondary);
}
@media (max-width: 640px) {
  .num {
    font-size: 28px;
    line-height: 36px;
  }
  .tr {
    grid-template-columns: 1fr;
  }
  .tr :is(.no, time, .u) {
    display: none;
  }
}
</style>
