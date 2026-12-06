<script setup lang="ts">
import { machineRecords } from '~/logics/machine'

// The records either side of this one, of the same kind, by date
const props = defineProps<{ path: string, type: string }>()
const router = useRouter()
const records = machineRecords(router.getRoutes())

const pair = computed(() => {
  const same = records.filter(r => r.type.split('+').includes(props.type.split('+')[0]))
  const i = same.findIndex(r => r.path === props.path.replace(/\/$/, ''))
  if (i < 0)
    return []
  return [
    ['Previous', same[i + 1]],
    ['Next', same[i - 1]],
  ].filter(([, r]) => r) as [string, typeof records[number]][]
})
</script>

<template>
  <nav v-if="pair.length" class="after" aria-label="Keep reading">
    <span class="lbl">Keep reading</span>
    <div class="tbl">
      <RouterLink v-for="[label, r] in pair" :key="r.path" :to="r.path" class="tr" :data-lock="label">
        <span class="no">{{ label }}</span><time>{{ r.date.slice(0, 10) }}</time><span class="t">{{ r.title }}</span>
      </RouterLink>
    </div>
  </nav>
</template>

<style scoped>
.after {
  max-width: 704px;
}
.lbl {
  display: block;
  margin-bottom: 12px;
}
.tr {
  grid-template-columns: 72px 92px minmax(0, 1fr);
}
@media (max-width: 720px) {
  .tr {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 12px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .tr .t {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
</style>
