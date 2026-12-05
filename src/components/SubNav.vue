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
function toggleEnglish() {
  englishOnly.value = !englishOnly.value
}
</script>

<template>
  <div class="prose m-auto mb-2 select-none subnav not-prose">
    <h1 class="pr">
      <span class="p">&gt;#</span><span class="c">{{ cur.cmd }}</span><span class="w">{{ cur.note }}<template v-if="cur.n"> · {{ cur.n }} records · a dot marks the ones you finished</template></span>
    </h1>
    <div class="bar">
      <nav class="seg" aria-label="Kinds">
        <RouterLink v-for="t in tabs" :key="t.to" :to="t.to" :class="{ on: t.to === cur.to }">
          {{ t.name }}<i v-if="t.n">{{ t.n }}</i>
        </RouterLink>
      </nav>
      <button class="en" role="checkbox" :aria-checked="englishOnly" @click="toggleEnglish">
        <i class="box" :class="{ on: englishOnly }" />English only
      </button>
    </div>
  </div>
</template>

<style scoped>
.subnav h1.pr {
  margin: 0;
  flex-wrap: wrap;
}
.subnav h1.pr .w {
  white-space: normal;
}
.bar {
  margin-top: 18px;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.en {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font: 400 13px/20px var(--font-body);
  color: var(--color-text-secondary);
  background: none;
  cursor: pointer;
}
.box {
  width: 14px;
  height: 14px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
.box.on {
  background:
    linear-gradient(var(--color-text), var(--color-text)) center / 6px 6px no-repeat,
    var(--color-surface);
}
</style>
