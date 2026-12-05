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
  <nav v-if="pair.length" class="after not-prose" aria-label="Keep reading">
    <div class="pr">
      <span class="p">&gt;#</span><span class="c">next</span><span class="w">keep reading</span>
    </div>
    <div class="opts">
      <RouterLink v-for="[label, r] in pair" :key="r.path" :to="r.path" class="nx" :data-lock="label">
        <span class="lbl">{{ label }} · {{ r.date.slice(0, 10) }}</span>
        <span class="t">{{ r.title }}</span>
      </RouterLink>
    </div>
  </nav>
</template>

<style scoped>
.after {
  padding-top: 16px;
  border-top: 1px solid var(--groove-a);
  box-shadow: inset 0 1px var(--groove-b);
}
.opts {
  margin-top: 12px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.opts a {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  text-decoration: none;
  background: var(--color-surface);
  border: 1px solid !important;
  border-color: var(--well-edge) !important;
  box-shadow: var(--well);
}
.opts a:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.opts a:hover .lbl,
.opts a:hover .t {
  color: inherit;
}
.t {
  font: 400 15px/22px var(--font-body);
  color: var(--color-text);
}
@media (max-width: 640px) {
  .opts {
    grid-template-columns: 1fr;
  }
}
</style>
