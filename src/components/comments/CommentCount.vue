<script setup lang="ts">
import { countOf } from '~/logics/comments-session'
import { pad } from '~/logics/comments-thread'

const { url } = defineProps<{ url: string }>()

// two characters from the start, so the number arriving moves nothing
const count = ref<string>('··')
function ask() {
  count.value = '··'
  countOf(url).then(n => count.value = pad(n), () => count.value = '--')
}
onMounted(ask)
watch(() => url, ask)
</script>

<template>
  <span class="mono cc">{{ count }}</span>
</template>

<style scoped>
.cc {
  display: inline-block;
  min-width: 2ch;
  font-variant-numeric: tabular-nums;
}
</style>
