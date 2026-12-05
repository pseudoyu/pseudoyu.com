<script setup lang="ts">
import { plan } from '~/logics/heyanpo-plan'

// The house on blue paper. Every room is a light switch; the study is on when you arrive
const props = defineProps<{ labels?: 'main' | 'all' }>()
const emit = defineEmits<{ select: [id: string] }>()

const lit = ref<string[]>(['bedB'])
function toggle(id: string) {
  lit.value = lit.value.includes(id)
    ? lit.value.filter(x => x !== id)
    : [...lit.value, id]
  emit('select', id)
}
const mounted = useMounted()
const night = computed(() => {
  const h = new Date().getHours()
  return h >= 18 || h < 6
})
const names = computed(() => lit.value.map(id => plan.rooms.find(r => r.id === id)?.name).filter(Boolean).join(', ') || 'NONE')
</script>

<template>
  <div class="bp">
    <div class="hd">
      <span>HEYANPO · 2LDK</span><span>SHEET 1/1</span>
    </div>
    <HousePlan :lit="lit" :labels="props.labels || 'main'" interactive @toggle="toggle" />
    <div class="ft" aria-live="polite">
      <template v-if="mounted">
        {{ night ? 'NIGHT' : 'DAY' }} ·
      </template>LIGHTS ON: {{ names }}
    </div>
  </div>
</template>

<style scoped>
.bp {
  padding: 14px;
  color: #e7eefb;
  background-color: #1d3f7a;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.08) 1px, transparent 1px);
  background-size: 13px 13px;
  border: 1px solid #0f2550;
}
.hd {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font: 500 9px/1 var(--font-mono);
  letter-spacing: 0.14em;
  opacity: 0.85;
}
.ft {
  margin-top: 8px;
  font: 400 10px/14px var(--font-mono);
  opacity: 0.85;
}
</style>
