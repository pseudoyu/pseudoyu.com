<script setup lang="ts">
import { iconFor } from '~/logics/machine'

const LINKS = [
  ['About', '/about'],
  ['Friends', '/friends'],
  ['Sponsors', '/sponsors-list'],
  ['Podcasts', '/podcasts'],
] as const
</script>

<template>
  <footer class="sect foot copyright">
    <div class="l">
      <p>If even a single person remembers you, then maybe you never really die at all.</p>
      <p>
        <a class="a" href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank">CC BY-NC-SA 4.0</a> · 2020–present © pseudoyu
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
.no-copyright ~ .copyright,
main > :has(.no-copyright) ~ .copyright {
  display: none;
}
</style>
