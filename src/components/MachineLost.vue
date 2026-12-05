<script setup lang="ts">
import { likelyMeant, machineRecords, numberFor, recordNo } from '~/logics/machine'

// 404: the address the visitor asked for, hashed into a number; it is irrelevant. Below, the three records it
// most likely meant, branching from the path
const route = useRoute()
const records = machineRecords(useRouter().getRoutes())
const num = computed(() => numberFor(route.path))
const meant = computed(() => likelyMeant(route.path, records))
</script>

<template>
  <section class="sect nf">
    <span class="lbl">404 · {{ route.path }}</span>
    <h1>No such address</h1>
    <p class="nfw">
      <span class="num">{{ num }}<span class="bx"><b>IRRELEVANT</b></span></span>
    </p>
    <p class="lead">
      This address is not in the records. The number has been filed away. Nice to meet you tho!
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
          <span class="p">P {{ m.p.toFixed(2) }}</span>
          <RouterLink :to="m.record.path" class="leaf" :data-lock="recordNo(m.record.no)">
            <span class="no">{{ recordNo(m.record.no) }}</span><span class="t">{{ m.record.title }}</span>
          </RouterLink>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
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
.num .bx {
  inset: 0;
  border-color: var(--edge-k);
}
.num .bx b {
  background: var(--color-title);
  color: var(--color-title-dim);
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
  font: 400 12px/20px var(--font-mono);
  font-variant-numeric: tabular-nums;
  color: var(--color-text-muted);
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
.leaf .t {
  font: var(--type-body);
}
@media (max-width: 720px) {
  .tree li {
    padding-left: 24px;
  }
  .tree li::before {
    width: 16px;
  }
  .leaf {
    flex-direction: column;
    gap: 0;
  }
}
</style>
