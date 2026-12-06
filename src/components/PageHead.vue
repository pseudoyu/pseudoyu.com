<script setup lang="ts">
import { iconFor } from '~/logics/machine'

// A page's head, as the theme site's port pages: crumb, h1, lead, facts, and the command that prints the page
// in a terminal beside it. Without a command it is one column (a record's head)
defineProps<{
  crumb: { t: string, to?: string }[]
  title?: string
  lead?: string
  cmd?: string
  note?: string
  lines?: string[]
}>()
// a page has its icon from the theme's set beside its name; a record does not
const route = useRoute()
const icon = computed(() => iconFor(route.path.replace(/(.)\/$/, '$1')))
</script>

<template>
  <header class="sect top phead" :class="{ one: !cmd }">
    <div class="tx">
      <p class="crumb">
        <template v-for="(c, i) in crumb" :key="i">
          <span v-if="i" aria-hidden="true">/</span>
          <RouterLink v-if="c.to" :to="c.to">
            {{ c.t }}
          </RouterLink>
          <span v-else>{{ c.t }}</span>
        </template>
      </p>
      <h1 v-if="title">
        <img v-if="icon" class="ico" :src="icon" alt="" width="32" height="32">{{ title }}
      </h1>
      <p v-if="lead" class="lead">
        {{ lead }}
      </p>
      <slot />
    </div>
    <figure v-if="cmd" class="pv" aria-hidden="true">
      <div class="wbar back">
        <span>Machine</span><span class="grow" /><span class="meta">Term 01</span>
      </div>
      <pre class="term"><span class="p">&gt;#</span> {{ cmd }}
<template v-if="note"><span class="d">  {{ note }}</span>
</template><template v-for="l in lines" :key="l">  {{ l }}
</template><span class="p">&gt;#</span> <span class="caret" /></pre>
    </figure>
  </header>
</template>

<style scoped>
.pv .term {
  min-height: 0;
}
@media (max-width: 1100px) {
  .pv {
    max-width: 640px;
  }
}
</style>
