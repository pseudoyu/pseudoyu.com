<script setup lang="ts">
import type { Place } from '~/logics/assets'
import type { Item } from '~/logics/assets-live'
import { at, census } from '~/logics/assets'
import { pad, useAssets } from '~/logics/assets-live'
import { found } from '~/logics/finds'
import { useNow } from '~/logics/now'

// The CRT's channel 4: the admin's running agents as numbered assets on a tracking grid, each in its yellow box,
// drifting a little; the three computers along the bottom. Counts and kinds only. The same numbers as the panel on
// the page; it gets denser as they grow: big boxes, then small ones, then a census of one cell each, by kind
const root = ref<HTMLElement>()
const track = ref<HTMLElement>()
const { now } = useNow(root)
const { ready, down, list, n, kinds, seen, idle } = useAssets(root)
const { width: W, height: H } = useElementSize(track)
onMounted(() => found('assets-ch4'))

const phone = useMediaQuery('(max-width: 720px)')
const board = computed(() => {
  const w = W.value
  const h = H.value
  const big = phone.value
    ? 6
    : 8
  // the step follows the live count; a released box keeps its place while it fits, and gives it up when it does not
  const live = list.value.filter(a => !a.gone)
  const fit = (cap: number) => list.value.length <= cap
    ? list.value
    : live
  // big boxes: up to four across in up to two rows, each box in the middle of its share of the glass
  if (live.length <= big) {
    const items = fit(big)
    const m = items.length
    const cols = Math.min(phone.value
      ? 3
      : 4, m)
    const rows = Math.ceil(m / cols)
    const bw = Math.min(124, w / cols - 16)
    const bh = 64
    const cw = w / cols
    const ch = h / rows
    return {
      tier: 'big',
      place: new Map(items.map((a, i): [number, Place] => [
        a.no,
        {
          x: (i % cols) * cw + (cw - bw) / 2,
          y: Math.floor(i / cols) * ch + (ch - bh) / 2 + 8,
          w: bw,
          h: bh,
        },
      ])),
      labels: [],
    }
  }
  // small boxes, a tag of two digits over each
  const px = 58
  const py = 60
  const per = Math.max(1, Math.floor(w / px))
  if (live.length <= per * Math.floor(h / py)) {
    const items = fit(per * Math.floor(h / py))
    const m = items.length
    const used = Math.min(per, m)
    const x0 = (w - used * px) / 2 + 8
    const y0 = (h - Math.ceil(m / per) * py) / 2 + 14
    return {
      tier: 'small',
      place: new Map(items.map((a, i): [number, Place] => [
        a.no,
        {
          x: x0 + (i % per) * px,
          y: y0 + Math.floor(i / per) * py,
          w: 42,
          h: 38,
        },
      ])),
      labels: [],
    }
  }
  // the census: a row of cells per kind, its mark and count at the head
  const lw = phone.value
    ? 112
    : 128
  const groups = kinds.value.map(g => g.items.length)
  const c = census(groups, w - lw, h, [18, 16, 14, 12, 10, 8], 6, 16)
  const place = new Map<number, Place>()
  const labels: (Place & { k: string, n: number, more: number })[] = []
  let y = 0
  kinds.value.forEach((g, gi) => {
    const shown = c.shown[gi]
    const rowsH = Math.ceil(shown / c.per) * c.pitch
    const off = Math.round(Math.max(0, (16 - rowsH) / 2))
    labels.push({
      k: g.k,
      n: g.n,
      more: g.items.length - shown,
      x: 0,
      y,
      w: lw - 10,
      h: 16,
    })
    g.items.slice(0, shown).forEach((a, j) => place.set(a.no, {
      x: lw + (j % c.per) * c.pitch,
      y: y + off + Math.floor(j / c.per) * c.pitch,
      w: Math.round(c.pitch * 0.6),
      h: Math.round(c.pitch * 0.6),
    }))
    y += Math.max(16, rowsH) + 6
  })
  // the sheet sits in the middle of the glass
  const dy = Math.round(Math.max(0, (h - (y - 6)) / 2))
  const shift = (p: Place) => ({ ...p, y: p.y + dy })
  return {
    tier: 'cell',
    place: new Map([...place].map(([k, p]) => [
      k,
      shift(p),
    ])),
    labels: labels.map(l => ({
      ...l,
      ...shift(l),
    })),
  }
})
const drawn = computed(() => list.value.filter(a => board.value.place.has(a.no)))
// the one running longest is the primary asset (5x02), as in the panel on the page
const primary = computed(() => list.value.filter(a => !a.gone).reduce<Item | undefined>((p, a) => !p || a.t < p.t || (a.t === p.t && a.no < p.no)
  ? a
  : p, undefined)?.no)
function named(a: Item) {
  return a.no === primary.value
    ? 'PRIMARY ASSET'
    : `ASSET ${pad(a.no)}`
}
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
      <span>CH 4 · ASSETS<template v-if="board.tier === 'cell' && !phone"> · CENSUS</template></span><span>{{ ready ? `${pad(n)} ACTIVE` : '' }}<template v-if="ready && !phone"> · {{ pad(seen) }} TODAY</template></span>
    </div>
    <div ref="track" class="track" :class="`t-${board.tier}`">
      <template v-if="list.length">
        <span v-for="l in board.labels" :key="`${board.tier}${l.k}`" class="lab" :style="at(l)">
          <AssetMark :k="l.k" /><span class="nm">{{ l.k.toUpperCase() }}</span><b>{{ pad(l.n) }}</b><i v-if="l.more">+{{ l.more }}</i>
        </span>
        <span
          v-for="a in drawn" :key="`${board.tier}${a.no}`" class="it" :class="{ fresh: a.fresh, gone: a.gone }" :style="at(board.place.get(a.no)!)"
          :title="board.tier === 'big' ? undefined : `${named(a)} · ${a.k.toUpperCase()}`"
        >
          <span class="box" :style="{ '--o': `${-(a.no * 0.7) % 3}s` }">
            <template v-if="board.tier === 'big'">
              <b>{{ named(a) }}</b><AssetMark :k="a.k" /><span class="nm">{{ a.k.toUpperCase() }}</span><i>{{ a.gone ? 'RELEASED' : a.fresh ? 'ACQUIRED' : 'ACTIVE' }}</i>
            </template>
            <template v-else-if="board.tier === 'small'">
              <b>{{ pad(a.no) }}</b><AssetMark :k="a.k" />
            </template>
          </span>
        </span>
      </template>
    </div>
    <div v-if="!list.length" class="msg">
      {{ ready ? idle : down ? 'NO SIGNAL' : 'ACQUIRING…' }}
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
/* a field of fixed size: every box is placed by transform, so a count that changes never shifts the page */
.track {
  position: absolute;
  z-index: 1;
  inset: 44px 18px 40px;
}
.lab,
.it {
  position: absolute;
  left: 0;
  top: 0;
  transition: transform 120ms ease;
}
/* one just acquired has its box draw in once */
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
  width: 100%;
  height: 100%;
  box-sizing: border-box;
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
.box > b {
  position: absolute;
  left: 0;
  bottom: calc(100% + 2px);
  padding: 1px 4px;
  font-size: 10px;
  line-height: 12px;
  font-weight: 600;
  white-space: nowrap;
  background: var(--mark);
  color: var(--color-on-sel);
  text-shadow: none;
}
.t-big .box {
  grid-template-columns: 22px minmax(0, 1fr);
  grid-template-rows: 1fr 1fr;
  align-items: center;
  column-gap: 10px;
  padding: 10px 12px;
  font-size: 10px;
  line-height: 12px;
}
.t-big .box .amark {
  grid-row: span 2;
  width: 22px;
  height: 22px;
}
.t-big .nm {
  align-self: end;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.t-big .box i {
  align-self: start;
  font-style: normal;
  color: var(--color-term-dim);
}
.t-small .box {
  place-items: center;
}
.t-small .box .amark {
  width: 16px;
  height: 16px;
}
.it.gone .box {
  --m: var(--color-term-dim);
  animation: none;
  color: var(--color-term-dim);
}
.it.gone .box > b {
  background: var(--color-term-dim);
  text-decoration: line-through;
}
.it.gone .box i {
  color: var(--color-term-text);
}
/* the census: one yellow cell an asset, the newest locking on like any box, never another colour */
.t-cell .it {
  background: var(--mark);
}
.t-cell .it.gone {
  box-shadow: inset 0 0 0 1px var(--color-term-dim);
  background: none;
}
.lab {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 10px;
  line-height: 16px;
}
.lab .amark {
  width: 14px;
  height: 14px;
}
.lab .nm {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-term-dim);
}
.lab b {
  margin-left: auto;
  font-weight: 600;
}
.lab i {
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
  padding: 0 24px;
  text-align: center;
  font: 500 15px/24px var(--font-mono);
  letter-spacing: 0.12em;
}
@media (max-width: 720px) {
  .lab {
    gap: 6px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .box,
  .it.fresh {
    animation: none;
  }
  .lab,
  .it {
    transition: none;
  }
}
</style>
