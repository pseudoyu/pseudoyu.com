<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router/auto'
import { talks } from '../../data/talks'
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
    note: 'said out loud: talks and podcast episodes',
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
// talks count as ListTalks's table does: a row each time one was given
const given = (podcast: boolean) => talks.filter(t => (t.kind === 'podcast') === podcast).reduce((n, t) => n + t.presentations.length, 0)
function talkLine() {
  const [n, e] = [
    given(false),
    given(true),
  ]
  return `${n} ${n === 1
    ? 'talk'
    : 'talks'} · ${e} ${e === 1
    ? 'episode'
    : 'episodes'}`
}
// the seg counts every kind, talks by the same rows
const segN = (t: typeof tabs[number]) => t.n ?? given(false) + given(true)
const lines = computed(() => cur.value.n
  ? [`${cur.value.n} records since ${since.value}`, 'a dot marks the ones you finished']
  : cur.value.to === '/talks'
    ? [
        talkLine(),
      ]
    : [])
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
          {{ t.name }}<i v-if="segN(t)">{{ segN(t) }}</i>
        </RouterLink>
      </nav>
    </div>
  </PageHead>
</template>
