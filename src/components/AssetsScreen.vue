<script setup lang="ts">
import { found } from '~/logics/finds'
import { useNow } from '~/logics/now'

// The CRT's channel 4: the admin's running agents as numbered assets on a tracking grid, each in its yellow box,
// drifting a little; the three computers along the bottom. Counts and kinds only
const root = ref<HTMLElement>()
const { now, down } = useNow(root)
onMounted(() => found('assets-ch4'))

// two rows fill the glass: four across, three on a phone; past that the last place says how many more
const phone = useMediaQuery('(max-width: 720px)')
const assets = computed(() => {
  const a = now.value?.agents
  if (!a)
    return null
  const shown = phone.value ? 6 : 8
  const list = Object.entries(a.kinds).flatMap(([k, n]) => Array.from({ length: n }, () => k.toUpperCase()))
  while (list.length < a.n)
    list.push('AGENT')
  const more = list.length > shown
    ? list.length - shown + 1
    : 0
  return {
    n: a.n,
    boxes: list.slice(0, more
      ? shown - 1
      : shown).map((k, i) => ({
      no: String(i + 1).padStart(2, '0'),
      k,
      d: `${(i * 0.7) % 3}s`,
    })),
    more,
  }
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
      <span>CH 4 · ASSETS</span><span>{{ assets ? `${assets.n} ACTIVE` : '' }}</span>
    </div>
    <div v-if="assets?.n" class="track" :style="{ '--cols': Math.min(4, assets.boxes.length + (assets.more ? 1 : 0)) }">
      <div v-for="b in assets.boxes" :key="b.no" class="cell">
        <span class="box" :style="{ '--o': b.d }"><b>ASSET {{ b.no }}</b>{{ b.k }}<i>ACTIVE</i></span>
      </div>
      <div v-if="assets.more" class="cell more">
        +{{ assets.more }} MORE
      </div>
    </div>
    <div v-else class="msg">
      {{ assets ? 'ALL ASSETS IDLE' : down ? 'NO SIGNAL' : 'ACQUIRING…' }}
    </div>
    <div class="hud bot">
      <template v-if="nodes">
        <span v-for="n in nodes" :key="n.k" :class="{ off: !n.on }"><i class="lamp" :class="{ on: n.on }" />{{ n.k }} {{ n.on ? n.load : 'OFF' }}</span>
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
.lamp.on {
  background: var(--color-term-ok);
}
.track {
  position: absolute;
  z-index: 1;
  inset: 52px 18px 44px;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  align-content: space-evenly;
  row-gap: 22px;
}
.cell {
  display: grid;
  place-items: center;
}
.cell.more {
  font-size: 10px;
  color: var(--color-term-dim);
}
.box {
  position: relative;
  display: grid;
  gap: 4px;
  padding: 8px 10px 7px;
  font-size: 10px;
  line-height: 12px;
  animation: drift 3.2s var(--o) ease-in-out infinite alternate;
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
.box b {
  position: absolute;
  left: 0;
  bottom: calc(100% + 2px);
  padding: 1px 4px;
  font-weight: 600;
  white-space: nowrap;
  background: var(--mark);
  color: var(--color-on-sel);
  text-shadow: none;
}
.box i {
  font-style: normal;
  color: var(--color-term-dim);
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
  font: 500 15px/24px var(--font-mono);
  letter-spacing: 0.12em;
}
@media (prefers-reduced-motion: reduce) {
  .box {
    animation: none;
  }
}
@media (max-width: 720px) {
  /* three across on a phone's glass, so the plates never touch */
  .track {
    grid-template-columns: repeat(min(var(--cols), 3), minmax(0, 1fr));
    row-gap: 26px;
  }
  .box {
    padding: 6px 6px 5px;
  }
}
</style>
