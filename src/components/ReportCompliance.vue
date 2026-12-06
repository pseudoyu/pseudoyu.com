<script setup lang="ts">
import { machineRecords } from '~/logics/machine'
import { compliance, complianceLine } from '~/logics/reports'

// The weekly reviews, audited: filed and on time from the records (the same at build and here), when the next is due
// from today, so the browser adds that part
const records = machineRecords(useRouter().getRoutes())
const today = ref<Date>()
onMounted(() => today.value = new Date())
const line = computed(() => {
  const c = compliance(records, today.value)
  return c && complianceLine(c)
})
</script>

<template>
  <p v-if="line" class="rc">
    <span>{{ line.filed }}</span><span v-if="today" class="nx"> · {{ line.next }}</span>
  </p>
</template>

<style scoped>
.rc {
  margin: 0;
  font: var(--type-label);
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
