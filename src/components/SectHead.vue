<script setup lang="ts">
// A section's head, as the portfolio's channel heads: its number in a box, the title, a ticked rule running right,
// a status at the end and the section's glyph. The rail beside long pages lists every head (data-ch)
const props = defineProps<{
  no: number
  title: string
  status?: string
  glyph?: string
  id?: string
}>()
const no = computed(() => String(props.no).padStart(2, '0'))
</script>

<template>
  <header :id="id || `ch-${no}`" class="ch-head" :data-ch="title" :data-no="no">
    <span class="ch-no">{{ no }}</span>
    <h2>{{ title }}</h2>
    <i class="ch-rule" aria-hidden="true" />
    <span v-if="status" class="ch-st"><i aria-hidden="true" />{{ status }}</span>
    <SectionGlyph v-if="glyph" :name="glyph" :size="44" />
  </header>
</template>
