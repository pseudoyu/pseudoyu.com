<script setup lang="ts">
import { isOwnNumber } from '~/logics/eggs-more'
import { found, openFile } from '~/logics/finds'
import { hintOf, nearest } from '~/logics/finds-list'
import { likelyMeant, numberFor } from '~/logics/lost'
import { machineRecords, recordNo, useVisitor } from '~/logics/machine'

// 404: the address the visitor asked for, hashed into a number; it is irrelevant. Below, the three records it
// most likely meant, branching from the path
const route = useRoute()
const records = machineRecords(useRouter().getRoutes())
const num = computed(() => numberFor(route.path))
const meant = computed(() => likelyMeant(route.path, records))
// the visitor's own Number as the address (eggs-more.ts): their number came up
const { number } = useVisitor()
const own = computed(() => isOwnNumber(route.path, number.value))
watch(own, v => v && found('own-number'), { immediate: true })
// an irrelevant address is a find; under the tree, the anomaly still unfound nearest this address, by its first hint
// and, when it shows on this page, which way it is from the middle of the screen
const clue = ref('')
onMounted(() => {
  found('irrelevant-page')
  const f = nearest(route.path)
  clue.value = f
    ? hintOf(f)
    : ''
})
</script>

<template>
  <section class="sect nf">
    <span class="lbl">404 · {{ route.path }}</span>
    <h1>No such address</h1>
    <p class="nfw">
      <span class="num">{{ own ? number : num }}<span class="bx"><b>{{ own ? 'YOUR NUMBER' : 'IRRELEVANT' }}</b></span></span>
    </p>
    <p v-if="own" class="lead">
      Your number came up. Victim or perpetrator, the Machine never says which. Nice to meet you tho!
    </p>
    <p v-else class="lead">
      This address was classified irrelevant and deleted at midnight. The records it most likely meant are below. Nice to meet you tho!
    </p>
    <p class="more">
      <RouterLink class="a" to="/">
        Back to the front page
      </RouterLink>
    </p>
  </section>
  <section class="sect">
    <SectHead :no="1" title="What it may have meant" glyph="posts" :status="`${meant.length} likely`" />
    <div class="tree">
      <span class="root">{{ route.path }}</span>
      <ol>
        <li v-for="m in meant" :key="m.record.path">
          <span class="p">{{ (m.p * 100).toFixed(m.p < 0.01 ? 2 : 0) }}%</span>
          <RouterLink :to="m.record.path" class="leaf" :data-lock="recordNo(m.record.no)">
            <span class="no">{{ recordNo(m.record.no) }}</span><span class="t">{{ m.record.title }}</span>
          </RouterLink>
        </li>
      </ol>
      <ShowFrame moment="irrelevant" />
    </div>
    <p class="clue">
      <button v-if="clue" class="a" title="Your file" @click="openFile">
        ANOMALY · <span class="red"><span class="sr-only">unfound</span></span> · {{ clue }}
      </button>
    </p>
  </section>
</template>

<style scoped>
.clue {
  min-height: 40px;
  margin-top: 16px;
}
.clue button {
  padding: 0;
  background: none;
  border: 0;
  text-align: left;
  font: 500 11px/20px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
  text-decoration: none;
  cursor: pointer;
}
.clue .red {
  display: inline-block;
  width: 8ch;
  height: 10px;
  background: var(--color-text);
}
.nf {
  min-height: 0;
}
.nf .lbl {
  display: block;
}
.nfw {
  margin-top: 36px;
}
.num {
  position: relative;
  display: inline-block;
  padding: 2px 10px;
}
/* the tag is the page's ink on the page, so it reads as one solid label in both looks */
.num .bx {
  inset: 0;
  border-color: var(--color-text);
}
.num .bx b {
  background: var(--color-text);
  color: var(--color-bg);
}
.nf .lead {
  margin-top: 16px;
}
.sect > .lbl {
  display: block;
  margin-bottom: 12px;
}
/* the tree: a 1px trunk from the asked path, one branch per guess, the guess's share on the branch */
.tree {
  position: relative;
  isolation: isolate;
  font: 400 12px/20px var(--font-mono);
  font-variant-numeric: tabular-nums;
  color: var(--color-text-muted);
}
/* the still keeps the right 38% of the panel to itself; on phones it goes under the list */
@media (min-width: 721px) {
  .tree ol {
    max-width: 62%;
  }
}
.root {
  display: inline-block;
  padding: 2px 8px;
  border: 1px solid var(--color-text-muted);
  color: var(--color-text);
  overflow-wrap: anywhere;
}
.tree ol {
  margin: 0 0 0 16px;
  padding: 0;
  list-style: none;
}
.tree li {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding-left: 32px;
}
.tree li::before,
.tree li::after {
  content: '';
  position: absolute;
  left: 0;
  border-left: 1px solid var(--color-text-muted);
}
.tree li::before {
  top: 0;
  width: 24px;
  height: 50%;
  border-bottom: 1px solid var(--color-text-muted);
}
.tree li:not(:last-child)::after {
  top: 50%;
  bottom: 0;
}
.tree .p {
  flex: none;
  width: 48px;
}
.leaf {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
  padding: 4px 8px;
  color: var(--color-text);
}
.leaf:hover,
.leaf:focus-visible {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.leaf .no {
  flex: none;
}
.leaf .t {
  font: var(--type-body);
}
/* a finger: the reveal and every guess a thumb tall, the line's place held at that height */
@media (pointer: coarse) {
  .clue {
    min-height: 44px;
  }
  .clue button {
    display: flex;
    align-items: center;
    min-height: 44px;
  }
  .leaf {
    min-height: 44px;
    align-items: center;
  }
}
@media (max-width: 720px) {
  .clue {
    min-height: 60px;
  }
  .tree li {
    padding-left: 24px;
  }
  .tree li::before {
    width: 16px;
  }
  .leaf {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0;
  }
}
</style>
