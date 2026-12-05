<script setup lang="ts">
import { useNow } from '~/logics/now'

// The top line's cell for the admin: at the desk or away (heyanpo.com, 5 minutes late); a dash until it is known
const root = ref<HTMLElement>()
const { now } = useNow(root)
const online = computed(() => now.value?.admin?.online ?? null)
</script>

<template>
  <span ref="root" class="cell admin" :title="online == null ? 'The admin: no reading yet' : 'The admin, 5 minutes ago (via heyanpo.com)'">
    <i class="lamp" :class="{ on: online }" aria-hidden="true" />Admin · <b>{{ online == null ? '—' : online ? 'Online' : 'Away' }}</b>
  </span>
</template>

<style scoped>
/* wide enough for the longest word, so the cells beside it never move */
.admin {
  min-width: 152px;
}
.lamp {
  width: 6px;
  height: 6px;
  flex: none;
  background: var(--bar-line);
}
.lamp.on {
  background: var(--color-term-ok);
}
@media (max-width: 1100px) {
  .admin {
    display: none;
  }
}
</style>
