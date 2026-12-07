<script setup lang="ts">
import { KNOWN, order } from '~/logics/assets'
import { pad, useAssets } from '~/logics/assets-live'
import { found } from '~/logics/finds'
import { useNow } from '~/logics/now'

// The CRT's channel 4: the agents the admin works with, one box each on a tracking grid, its figure, its name and how
// many of it run now; the three computers along the bottom. Counts and kinds only. The four the site knows always have
// a box (idle when none runs); any other kind gets one while it runs. A box whose count rises locks on again
const root = ref<HTMLElement>()
const { now } = useNow(root)
const { ready, down, kinds, n, seen } = useAssets(root)
onMounted(() => found('assets-ch4'))

const cells = computed(() => {
  const live = new Map(kinds.value.map(g => [g.k, g]))
  const ks = [
    ...new Set([
      ...KNOWN,
      ...kinds.value.filter(g => g.n).map(g => g.k),
    ]),
  ].sort((a, b) => order(a) - order(b) || a.localeCompare(b))
  return ks.map((k) => {
    const g = live.get(k)
    return {
      k,
      n: g?.n ?? 0,
      fresh: !!g?.items.some(a => a.fresh),
    }
  })
})
const nodes = computed(() => {
  const n = now.value?.nodes
  return n && (['mini', 'mbp', 'arch'] as const).map(k => ({
    k: k.toUpperCase(),
    on: n[k].on,
    load: n[k].load?.toUpperCase() ?? '',
  }))
})
</script>

<template>
  <div ref="root" class="assets">
    <div class="hud">
      <span>CH 4 · ASSETS</span><span>{{ ready ? `${pad(n)} ACTIVE` : '' }}<span v-if="ready" class="wide"> · {{ pad(seen) }} TODAY</span></span>
    </div>
    <div v-if="ready" class="roster" :style="{ '--cols': Math.min(4, cells.length) }">
      <span v-for="(c, i) in cells" :key="c.k" class="it" :class="{ idle: !c.n, fresh: c.fresh }">
        <span class="box" :style="{ '--o': `${-(i * 0.7) % 3}s` }">
          <b>{{ c.k.toUpperCase() }}</b>
          <AssetMark :k="c.k" />
          <i>{{ c.n ? `${pad(c.n)} ACTIVE` : 'IDLE' }}</i>
        </span>
      </span>
    </div>
    <div v-else class="msg">
      {{ down ? 'NO SIGNAL' : 'ACQUIRING…' }}
    </div>
    <div class="hud bot">
      <template v-if="nodes">
        <span v-for="nd in nodes" :key="nd.k" :class="{ off: !nd.on }"><i class="lamp" :class="{ on: nd.on }" />{{ nd.k }} {{ nd.on ? nd.load : 'OFF' }}</span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.assets {
  position: absolute;
  inset: 0;
  /* a faint tracking grid */
  background:
    linear-gradient(var(--color-term-edge) 1px, transparent 1px) 0 0 / 100% 24px,
    linear-gradient(90deg, var(--color-term-edge) 1px, transparent 1px) 0 0 / 24px 100%;
  background-color: transparent;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.1em;
}
.assets::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(closest-side, transparent 40%, var(--color-term) 100%);
  opacity: 0.85;
}
.hud {
  position: absolute;
  z-index: 2;
  left: 14px;
  right: 14px;
  top: 12px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  white-space: nowrap;
}
.hud.bot {
  top: auto;
  bottom: 12px;
  justify-content: flex-start;
  flex-wrap: wrap;
  row-gap: 4px;
  column-gap: 16px;
}
.hud.bot .off {
  color: var(--color-term-dim);
}
.lamp {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  vertical-align: 1px;
  background: var(--color-term-dim);
}
/* lit is plain white: the Machine's code has no green */
.lamp.on {
  background: var(--color-term-text);
}
/* a box per kind, in a field of fixed size: the kinds the site knows are always there, so a count that changes
   never moves anything. Not ".track" or ".field": global rules have those names (the reading HUD's ".track span" laid
   each box's figure out to the left) */
.roster {
  position: absolute;
  z-index: 1;
  inset: 52px 18px 40px;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  align-content: center;
  justify-items: center;
  row-gap: 30px;
}
.it {
  width: min(100%, 128px);
  height: 104px;
}
/* one whose count rose has its box draw in once */
.it.fresh {
  animation: lock 120ms ease-out;
}
@keyframes lock {
  from {
    scale: 1.4;
    opacity: 0;
  }
}
.box {
  position: relative;
  display: grid;
  grid-template-rows: 1fr auto;
  justify-items: center;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 10px 8px 9px;
  box-sizing: border-box;
  animation: drift 3.2s var(--o) ease-in-out infinite alternate;
  /* the screen's own ink, never the page's (in the day look the page's muted grey read darker than an idle box) */
  color: var(--color-term-text);
  --m: var(--mark);
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / 8px 2px,
    linear-gradient(var(--m), var(--m)) 0 0 / 2px 8px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 8px 2px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 2px 8px,
    linear-gradient(var(--m), var(--m)) 0 100% / 8px 2px,
    linear-gradient(var(--m), var(--m)) 0 100% / 2px 8px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 8px 2px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 2px 8px;
  background-repeat: no-repeat;
}
/* the name on its yellow tag over the box */
.box > b {
  position: absolute;
  left: 0;
  bottom: calc(100% + 2px);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 1px 4px;
  font-size: 10px;
  line-height: 12px;
  font-weight: 600;
  white-space: nowrap;
  background: var(--mark);
  color: var(--color-on-sel);
  text-shadow: none;
}
/* three screen pixels to a figure's pixel */
.box .amark {
  width: 36px;
  height: 36px;
}
.box i {
  font-style: normal;
  font-size: 10px;
  line-height: 12px;
  white-space: nowrap;
}
/* none running: the box stays, dimmed and still */
.it.idle .box {
  --m: var(--color-term-dim);
  animation: none;
  color: var(--color-term-dim);
}
.it.idle .box > b {
  background: var(--color-term-dim);
}
@keyframes drift {
  0% {
    transform: translate(-2px, 1px);
  }
  100% {
    transform: translate(2px, -2px);
  }
}
.msg {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  padding: 0 24px;
  text-align: center;
  font: 500 15px/24px var(--font-mono);
  letter-spacing: 0.12em;
}
@media (max-width: 720px) {
  .hud .wide {
    display: none;
  }
  .roster {
    --cols: 2 !important;
    row-gap: 22px;
  }
  .it {
    height: 72px;
  }
  .box .amark {
    width: 24px;
    height: 24px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .box,
  .it.fresh {
    animation: none;
  }
}
</style>
