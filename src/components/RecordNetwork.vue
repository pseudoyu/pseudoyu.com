<script setup lang="ts">
import { found } from '~/logics/finds'
import { machineRecords } from '~/logics/machine'

// /posts under its head: the weekly reviews audited, and the NETWORK switch. The graph is its own chunk, fetched the
// first time the switch is pressed
const records = machineRecords(useRouter().getRoutes())
const open = ref(false)
const NetworkGraph = defineAsyncComponent(() => import('./NetworkGraph.vue'))
function toggle() {
  open.value = !open.value
  if (open.value)
    found('network')
}
</script>

<template>
  <section class="sect rn">
    <div class="line">
      <ReportCompliance />
      <span class="grow" />
      <button class="btn sm" :class="{ down: open }" :aria-pressed="open" aria-controls="network" @click="toggle">
        Network
      </button>
    </div>
    <div v-if="open" id="network" class="graph">
      <NetworkGraph :records="records" />
    </div>
  </section>
</template>

<style scoped>
.rn {
  padding-top: 16px;
  padding-bottom: 16px;
}
.line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.graph {
  margin-top: 16px;
}
@media (max-width: 720px) {
  .rn .btn {
    height: 44px;
  }
}
</style>
