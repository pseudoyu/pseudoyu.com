<script setup lang="ts">
// One small mark per kind of agent, drawn in the site's line: a nib for Claude, a bound book for Codex, the twins'
// sign for Gemini, a flame for Alma; any other kind gets a terminal prompt (its name goes beside it)
defineProps<{ k: string }>()
</script>

<template>
  <svg class="amark" viewBox="0 0 16 16" aria-hidden="true">
    <template v-if="k === 'claude'">
      <path d="M8 15 4.5 9.5l1-5h5l1 5zM8 15v-5.3M5.5 4.5v-3h5v3" />
      <circle cx="8" cy="8.5" r="1.2" />
    </template>
    <path v-else-if="k === 'codex'" d="M3.5 1.5h9v13h-9zM5.5 1.5v13M7.5 5.5h3M7.5 7.5h3" />
    <path v-else-if="k === 'gemini'" d="M2.5 2.5q5.5 2 11 0M2.5 13.5q5.5-2 11 0M6 3.6v8.8M10 3.6v8.8" />
    <path v-else-if="k === 'alma'" d="M8 1.5c3 3.5 4.5 6 4.5 8.5a4.5 4.5 0 0 1-9 0c0-2.5 1.5-5 4.5-8.5zM8 8.5c1.3 1.3 1.3 3.1 0 4-1.3-.9-1.3-2.7 0-4z" />
    <path v-else d="M1.5 2.5h13v11h-13zM4 6l2 2-2 2M7.5 10.5H11" />
  </svg>
</template>

<style scoped>
.amark {
  display: block;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.amark * {
  vector-effect: non-scaling-stroke;
}
</style>
