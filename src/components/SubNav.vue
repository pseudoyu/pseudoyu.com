<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router/auto'
import { englishOnly } from '../logics'
import { machineRecords } from '../logics/machine'

const route = useRoute()
const records = machineRecords(useRouter().getRoutes())
const count = (type: string) => records.filter(r => r.type.split('+').includes(type)).length

const tabs = [
  {
    name: 'Blog',
    to: '/posts',
    n: count('blog'),
    cmd: 'ls -t posts/',
    note: 'written down',
  },
  {
    name: 'Notes',
    to: '/notes',
    n: count('note'),
    cmd: 'ls -t notes/',
    note: 'shorter ones',
  },
  {
    name: 'Talks',
    to: '/talks',
    n: undefined,
    cmd: 'ls talks/',
    note: 'said out loud',
  },
  {
    name: 'Podcasts',
    to: '/podcasts',
    n: undefined,
    cmd: 'ls podcasts/',
    note: 'talked through',
  },
]
const cur = computed(() => tabs.find(t => route.path === t.to) || tabs[0])
const since = computed(() => {
  const kind = cur.value.to === '/notes'
    ? 'note'
    : 'blog'
  const own = records.filter(r => r.type.split('+').includes(kind))
  return own.length
    ? own[own.length - 1].date.slice(0, 4)
    : ''
})
const lines = computed(() => cur.value.n
  ? [`${cur.value.n} records since ${since.value}`, 'a dot marks the ones you finished']
  : [])
function toggleEnglish() {
  englishOnly.value = !englishOnly.value
}
</script>

<template>
  <PageHead
    class="subnav"
    :crumb="[{ t: '~', to: '/' }, { t: cur.to.slice(1) }]"
    :title="cur.name"
    :lead="`${cur.note[0].toUpperCase()}${cur.note.slice(1)}.`"
    :cmd="cur.cmd"
    :lines="lines"
  >
    <div class="acts">
      <nav class="seg" aria-label="Kinds">
        <RouterLink v-for="t in tabs" :key="t.to" :to="t.to" :class="{ on: t.to === cur.to }">
          {{ t.name }}<i v-if="t.n">{{ t.n }}</i>
        </RouterLink>
      </nav>
      <button class="chk" role="checkbox" :aria-checked="englishOnly" @click="toggleEnglish">
        <i />English only
      </button>
    </div>
  </PageHead>
</template>
