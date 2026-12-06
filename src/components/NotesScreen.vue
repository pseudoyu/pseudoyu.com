<script setup lang="ts">
import notes from 'virtual:admin-notes'
import { finds } from '~/logics/finds'
import { CATS, FINDS, TOTAL } from '~/logics/finds-list'
import { useVisitor } from '~/logics/machine'

// Two hidden channels of the CRT. 5, ADMIN NOTES: the site's own changes from git history, as memos, newest first
// (unlocked by being relevant or by the book cipher). 0, the DEBRIEF: every anomaly this visitor found, in the order
// found (opens when there are none left)
const props = defineProps<{ ch: number }>()
const { no } = useVisitor()

const log = computed(() => FINDS
  .filter(f => finds.value[f.id])
  .map(f => ({
    ...f,
    d: finds.value[f.id].d,
    a: !!finds.value[f.id].a,
    tag: CATS.find(c => c.cat === f.cat)?.tag ?? '',
  }))
  .sort((a, b) => a.d.localeCompare(b.d)))
const assisted = computed(() => log.value.filter(f => f.a).length)
</script>

<template>
  <div class="notes">
    <template v-if="props.ch === 5">
      <div class="head">
        <span>CH 5 · ADMIN NOTES</span><span>{{ notes.length }} MEMOS</span>
      </div>
      <div class="list">
        <p v-for="(m, i) in notes" :key="i" class="memo">
          <span class="d">MEMO {{ String(notes.length - i).padStart(3, '0') }} · {{ m.d }} · {{ m.kind.toUpperCase() }}</span>
          <span>{{ m.t }}</span>
        </p>
        <p v-if="!notes.length" class="d">
          NO NOTES ON FILE. THE HISTORY DID NOT COME WITH THIS COPY.
        </p>
      </div>
    </template>
    <template v-else>
      <div class="head">
        <span>CH 0 · DEBRIEF · VISITOR {{ no }}</span><span>{{ log.length }}/{{ TOTAL }}</span>
      </div>
      <div class="list">
        <p class="memo">
          <span class="d">{{ log[0]?.d }} → {{ log.at(-1)?.d }} · ASSISTED&nbsp;{{ assisted }}</span>
          <span>YOU KNOW THIS PLACE AS WELL AS I DO.</span>
        </p>
        <p v-for="f in log" :key="f.id" class="row">
          <span class="d">{{ f.d.slice(5) }}</span><span class="d">{{ f.tag }}</span><span>{{ f.name }}</span><span v-if="f.a" class="d">ASSISTED</span>
        </p>
        <p class="memo">
          <span class="d">END OF FILE</span>
          <span>THE ADMIN BUILT THESE FOR YOU TO FIND. YOU FOUND THEM.</span>
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.notes {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 20px 14px;
  font: 400 13px/19px var(--font-mono);
}
.head {
  flex: none;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: var(--color-term-dim);
}
.list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.memo {
  display: grid;
  margin: 0 0 12px;
}
.memo span:last-child {
  text-transform: uppercase;
}
.row {
  display: flex;
  gap: 12px;
  margin: 0;
}
.d {
  color: var(--color-term-dim);
}
</style>
