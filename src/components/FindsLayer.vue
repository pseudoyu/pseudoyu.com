<script setup lang="ts">
import { triples } from 'virtual:cipher'
import { complete, fileOpen, finds, found, visitSection } from '~/logics/finds'
import { allFound, foundCount, TOTAL } from '~/logics/finds-list'
import { machineView, PAGES, ringing, samaritanOn, say, useVisitor } from '~/logics/machine'
import { soundOn } from '~/logics/sound'

// The anomalies' side of the window: the finds it can see from here, the sections walked for the file's map, the
// console's lines, the hidden interactions (EggsLayer) and the file itself (loaded only when opened). Client only
const FileWin = defineAsyncComponent(() => import('./VisitorFile.vue'))
const EggsLayer = defineAsyncComponent(() => import('./EggsLayer.vue'))
const EggsMore = defineAsyncComponent(() => import('./EggsMore.vue'))
const route = useRoute()
const { level, read } = useVisitor()

const ALL = PAGES.map(([, to]) => to)
// a record in Chinese is the blog's too; home holds the admin's file (About)
watch(() => route.path, p => visitSection(p.startsWith('/zh/')
  ? '/posts'
  : p === '/'
    ? '/#whoami'
    : p, ALL), { immediate: true })

// a class is a find the moment it is earned; the cipher jumps straight to the top, so the reading ones go by the reading
watch([level, read], ([l, r]) => {
  if (r.length >= 3)
    found('relevant')
  if (r.length >= 10)
    found('asset')
  if (l >= 3)
    found('analog-interface')
}, { immediate: true })
watch(machineView, v => v && found('m-view'))
watch(samaritanOn, v => v && found('samaritan'))
// on by default now, so the find is for turning it back on after switching it off
watch(soundOn, (v, was) => v && was === false && found('sound-on'))
// ringing goes off when someone picks up, on the payphone or on the desk
watch(ringing, (v, was) => was && !v && found('line-4'))
// the whole file: the CRT's channel 0 opens
watch(finds, () => {
  if (allFound() && !complete.value) {
    complete.value = true
    say('EVERY ANOMALY LOGGED · CH 0 OPEN', 12000, '/')
  }
}, { immediate: true, deep: true })

onMounted(() => {
  const mark = 'color:#f2e02a;background:#0e0e0d;padding:2px 4px'
  /* eslint-disable no-console */
  console.log(`%c>#%c THERE ARE ${TOTAL} ANOMALIES. YOU HAVE FOUND ${foundCount()}. YOUR FILE IS IN THE FOOTER.`, mark, 'color:inherit')
  // the book cipher's first triple, and how to read it, for whoever opens devtools
  if (triples[0]) {
    const { r, p, w } = triples[0]
    console.log(`%c>#%c ${r}.${p}.${w} · RECORD, PARAGRAPH, WORD. COUNT ONLY PARAGRAPHS OF TEXT. THE OTHER TWO PRINT ON SOME BOOTS. TELL THE TERMINAL WHAT THEY SPELL.`, mark, 'color:inherit')
  }
  /* eslint-enable no-console */
})
</script>

<template>
  <FileWin v-if="fileOpen" />
  <EggsLayer />
  <EggsMore />
</template>
