<script setup lang="ts">
import { later } from '~/logics/later'
import { iconFor } from '~/logics/machine'
import { showFiles } from '~/logics/show'

const LINKS = [
  ['About', '/about'],
  ['Friends', '/friends'],
  ['Media', '/media'],
] as const
// the anomaly tally, and the list it counts against, stay out of the first script
const FindsCount = later(() => import('./FindsCount.vue'))
</script>

<template>
  <footer class="sect foot copyright">
    <div class="l">
      <p>Every record here is kept. That is how it remembers.</p>
      <p>
        <a class="a" href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank">CC BY-NC-SA 4.0</a> · 2020–present © <span class="by">pseudoyu</span> <FindsCount />
      </p>
      <p v-if="showFiles" class="credit">
        Person of Interest © Warner Bros. Television, Kilter Films, Bad Robot. Stills and sounds used as homage.
        <a class="a" href="https://github.com/pseudoyu/pseudoyu.com/blob/main/public/assets/show/SOURCES.md" target="_blank">Sources</a>
      </p>
    </div>
    <nav aria-label="More">
      <RouterLink v-for="[name, to] in LINKS" :key="to" class="a" :to="to">
        <img class="ico" :src="iconFor(to)" alt="" width="16" height="16">{{ name }}
      </RouterLink>
      <a class="a" href="/feed.xml" target="_blank"><img class="ico" :src="iconFor('rss')" alt="" width="16" height="16">RSS</a>
      <a class="a" href="https://github.com/pseudoyu" target="_blank"><img class="ico" :src="iconFor('github')" alt="" width="16" height="16">GitHub</a>
    </nav>
  </footer>
</template>

<style>
.foot .l {
  min-width: 0;
}
.foot .credit {
  font: var(--type-label);
}
.no-copyright ~ .copyright,
main > :has(.no-copyright) ~ .copyright {
  display: none;
}
</style>
