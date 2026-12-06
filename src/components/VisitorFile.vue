<script setup lang="ts">
import type { todayStrip } from '~/logics/backup'
import type { Find } from '~/logics/finds-list'
import { words } from 'virtual:codenames'
import { tripleText } from '~/logics/cipher'
import { deviceOf, zoneLine } from '~/logics/eggs'
import { fileOpen, finds, findsOf, hints, purge, visited } from '~/logics/finds'
import { askHint, CATS, FINDS, foundCount, TOTAL } from '~/logics/finds-list'
import { CLASSES, iconFor, machineRecords, PAGES, recordNo, useVisitor } from '~/logics/machine'
import { codename, nameText, readOf } from '~/logics/number'

// The visitor's file: what the Machine keeps on them, and the blanks. Their Number and the name it reads as, its
// class and the next step, the records read, the sections walked (the rest in fog) and the anomalies, found or
// redacted. A redacted one gives a hint when clicked, vague then closer; the find it leads to reads ASSISTED.
// Everything here lives in this browser only
const { number, cls, level, read } = useVisitor()
const records = machineRecords(useRouter().getRoutes())
// the daily backups this visitor tore off the desk printer (DeskOverlay.vue), newest first: the Machine's memory on paper
const kept = useLocalStorage<ReturnType<typeof todayStrip>[]>('machine.backups', [])
const strips = computed(() => [...kept.value].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 7))
const n = computed(() => foundCount())

// the Number as a book code: three words of the archive, each a link to the paragraph it sits in, marked there
const name = computed(() => number.value && words.length
  ? codename(number.value, words).map(({ word, t }) => {
      const r = records.find(x => x.no === t.r)
      return {
        word: word.toUpperCase(),
        code: tripleText([t]),
        r,
        to: r && `${r.path}?bc=${t.p}.${t.w}`,
      }
    })
  : [])
const line = computed(() => number.value
  ? readOf(number.value, { read: read.value.length, finds: n.value, level: level.value })
  : '')

const done = computed(() => n.value === TOTAL)
function more(to: number) {
  const k = Math.max(0, to - read.value.length)
  return `FINISH ${k} MORE RECORD${k === 1
    ? ''
    : 'S'}`
}
// the cipher is the way up from any class, so an irrelevant visitor can skip the reading
const NEXT = [
  () => `NEXT · PERSON OF INTEREST · ${more(3)}`,
  () => `NEXT · ASSET · ${more(10)}`,
  () => 'NEXT · ANALOG INTERFACE · BREAK THE BOOK CIPHER',
]
const next = computed(() => level.value < CLASSES.length - 1
  ? NEXT[level.value]()
  : 'NO HIGHER CLASS')
const readShare = computed(() => records.length
  ? Math.min(1, read.value.length / records.length)
  : 0)

const sections = computed(() => PAGES.map(([name, to]) => ({
  name,
  to,
  seen: visited.value.includes(to),
})))
const seen = computed(() => sections.value.filter(s => s.seen).length)

const groups = computed(() => CATS.map((c) => {
  const list = FINDS.filter(f => f.cat === c.cat)
  return { ...c, list, got: list.filter(f => finds.value[f.id]).length }
}))
function hintOf(f: Find) {
  const l = hints.value[f.id] || 0
  return l
    ? f.hint[l - 1]
    : ''
}
function ask(f: Find) {
  if ((hints.value[f.id] || 0) < 2)
    askHint(f.id)
}

// ---- J2: what this browser tells any page, read here and never sent ----
const device = ref<[string, string][]>([])
// the viewport follows the window while the file is open
const { width: vw, height: vh } = useWindowSize()
const rows = computed(() => device.value.map(([k, v]): [string, string] => k === 'VIEWPORT'
  ? [k, `${vw.value} × ${vh.value}`]
  : [k, v]))
onMounted(async () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const list: [string, string][] = [
    [
      'SYSTEM',
      deviceOf(navigator.userAgent),
    ],
    ['VIEWPORT', `${innerWidth} × ${innerHeight}`],
    [
      'SCHEME',
      matchMedia('(prefers-color-scheme: dark)').matches
        ? 'DARK'
        : 'LIGHT',
    ],
    ['ZONE', `${zone.toUpperCase()} · ${zoneLine(new Date().getTimezoneOffset())}`],
    [
      'LANGUAGE',
      navigator.language.toUpperCase(),
    ],
  ]
  device.value = list
  // battery only where the browser still offers it (Chromium)
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number, charging: boolean }> }
  const b = await nav.getBattery?.().catch(() => undefined)
  if (b) {
    device.value = [
      ...list,
      ['BATTERY', `${Math.round(b.level * 100)}%${b.charging
        ? ' · CHARGING'
        : ''}`],
    ]
  }
})

// ---- the window: Esc or the close button shut it; Tab stays inside; focus goes back where it was ----
const win = ref<HTMLElement>()
const confirming = ref(false)
let opener: HTMLElement | null = null
function close() {
  fileOpen.value = false
}
useScrollLock(typeof document !== 'undefined'
  ? document.documentElement
  : null, true)
onMounted(() => {
  const a = document.activeElement
  opener = a instanceof HTMLElement && a !== document.body
    ? a
    : null
  nextTick(() => win.value?.querySelector<HTMLElement>('.wx')?.focus({ preventScroll: true }))
})
onUnmounted(() => opener?.focus({ preventScroll: true }))
useEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key !== 'Escape')
    return
  if (confirming.value)
    confirming.value = false
  else
    close()
})
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Tab' || !win.value)
    return
  const all = [
    ...win.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
  ]
  const first = all[0]
  const last = all[all.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    last?.focus()
    e.preventDefault()
  }
  else if (!e.shiftKey && document.activeElement === last) {
    first?.focus()
    e.preventDefault()
  }
}
// the buttons in the strip are swapped under the keyboard: asked, it lands on Keep (the safe answer); answered or let
// go with Esc, back on Purge
watch(confirming, () => nextTick(() => win.value?.querySelector<HTMLElement>('.ft .btn')?.focus()))
// a section in the fog is still a way in
const route = useRoute()
watch(() => route.path, close)
</script>

<template>
  <div class="vf-wrap" @click.self="close">
    <section ref="win" class="vf win" :class="{ done }" role="dialog" aria-modal="true" aria-labelledby="vf-t" @keydown="onKey">
      <div class="wbar">
        <span id="vf-t">Visitor {{ number }} · File</span><span class="meta">this browser only</span><span class="grow" />
        <button class="wx" aria-label="Close your file" title="Close (Esc)" @click="close">
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div class="body">
        <p v-if="done" class="whole">
          YOU KNOW THIS PLACE AS WELL AS I DO.<br><span>CHANNEL 0 · YOUR DEBRIEF · NOW ON THE CRT</span>
        </p>

        <div v-if="number" class="part">
          <span class="lbl">Number · name</span>
          <p class="id">
            <b class="nn">{{ number }}</b><span class="cn">{{ nameText(name) }}</span>
          </p>
          <div v-if="name.length" class="tbl code">
            <component :is="x.to ? 'RouterLink' : 'div'" v-for="x in name" :key="x.code" class="tr" :to="x.to">
              <span class="t">{{ x.code }}</span><span class="w">{{ x.word }}</span>
              <span class="r">{{ x.r ? recordNo(x.r.no) : '' }}</span>
            </component>
          </div>
          <p class="say">
            {{ line }}
          </p>
        </div>

        <div v-if="device.length" class="part">
          <span class="lbl">Device</span>
          <dl class="dev">
            <template v-for="[k, v] in rows" :key="k">
              <dt>{{ k }}</dt><dd>{{ v }}</dd>
            </template>
          </dl>
          <p class="dev-note">
            NOTHING HERE LEAVES YOUR BROWSER.
          </p>
        </div>

        <div class="part">
          <span class="lbl">Classification</span>
          <div class="cls">
            <!-- each class in its own colour: the watched (irrelevant, a person of interest) in ink, an asset in the
                 yellow of those who know the Machine, the analog interface black with yellow corners and crosshairs -->
            <span class="now" :class="{ as: level === 2, ai: level === 3 }">{{ cls }}<i class="bx y" aria-hidden="true" /><i v-if="level === 3" class="ch" aria-hidden="true" /></span>
            <span class="next">{{ next }}</span>
          </div>
          <ol class="ladder" aria-label="Classes">
            <li v-for="(c, i) in CLASSES" :key="c" :class="{ on: i === level, past: i < level }">
              {{ c }}
            </li>
          </ol>
        </div>

        <div class="part">
          <span class="lbl">Records read · {{ findsOf(read.length, records.length) }}</span>
          <div class="meter sunken" role="meter" :aria-valuenow="read.length" aria-valuemin="0" :aria-valuemax="records.length" :aria-label="`${read.length} of ${records.length} records read`">
            <i :style="{ width: `${(readShare * 100).toFixed(2)}%` }" />
          </div>
        </div>

        <div class="part">
          <span class="lbl">Memory backups · {{ String(kept.length).padStart(2, '0') }}</span>
          <div v-if="strips.length" class="tbl grp">
            <div v-for="b in strips" :key="b.day" class="tr bk">
              <span class="nm">{{ b.day }}</span>
              <span class="d">{{ b.entries }} INTERCEPTS · {{ b.filed }} FILED · {{ b.read }} READ</span>
            </div>
          </div>
          <p v-else class="dev-note">
            NO BACKUPS KEPT. THE DESK PRINTER RUNS ONE OFF EACH DAY.
          </p>
        </div>

        <div class="part">
          <span class="lbl">Sections · {{ findsOf(seen, sections.length) }}</span>
          <nav class="map" aria-label="Sections">
            <RouterLink
              v-for="s in sections" :key="s.to" :to="s.to" class="blk" :class="{ fog: !s.seen }"
              :aria-label="s.seen ? s.name : 'A section you have not visited'"
            >
              <template v-if="s.seen">
                <img class="ico" :src="iconFor(s.to)" alt="" width="16" height="16">{{ s.name }}
              </template>
              <span v-else aria-hidden="true">██████</span>
            </RouterLink>
          </nav>
        </div>

        <div class="part">
          <span class="lbl">Anomalies · {{ findsOf(n, TOTAL) }}</span>
          <div v-for="g in groups" :key="g.cat" class="tbl grp">
            <div class="tr band">
              <span class="tag quiet">{{ g.tag }}</span><span>{{ g.cat }} · {{ findsOf(g.got, g.list.length) }}</span><span class="what">{{ g.what }}</span>
            </div>
            <template v-for="f in g.list" :key="f.id">
              <div v-if="finds[f.id]" class="tr got">
                <span class="tag ink">{{ g.tag }}</span><span class="nm">{{ f.name }}</span>
                <span class="d">{{ finds[f.id].a ? 'ASSISTED · ' : '' }}{{ finds[f.id].d }}</span>
              </div>
              <button v-else class="tr un" :aria-disabled="(hints[f.id] || 0) >= 2" @click="ask(f)">
                <span class="tag quiet">{{ g.tag }}</span>
                <span class="red" :style="{ width: `${f.name.length}ch` }"><span class="sr-only">Unfound anomaly.</span></span>
                <span class="d">{{ !hints[f.id] ? 'HINT' : hints[f.id] < 2 ? 'CLOSER' : '2/2' }}</span>
                <span v-if="hints[f.id]" class="hint" aria-live="polite">"{{ hintOf(f) }}"</span>
              </button>
            </template>
          </div>
        </div>
      </div>
      <div class="ft">
        <template v-if="!confirming">
          <span class="muted">Kept in this browser. Never sent anywhere.</span><span class="grow" />
          <button class="btn sm" @click="confirming = true">
            Purge
          </button>
        </template>
        <template v-else>
          <span class="ask" role="alert">PURGE YOUR FILE? THE MACHINE WILL FORGET YOU.</span><span class="grow" />
          <button class="btn sm" @click="confirming = false">
            Keep
          </button>
          <button class="btn sm primary" @click="purge">
            Purge
          </button>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.vf-wrap {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  justify-content: flex-end;
  background: rgba(5, 5, 5, 0.5);
}
.vf {
  width: min(560px, 100%);
  height: 100vh;
  height: 100dvh;
  margin: 0;
  display: flex;
  flex-direction: column;
  box-shadow:
    var(--raise),
    -3px 0 0 var(--edge-k);
  animation: in 120ms var(--ease-mark);
}
@keyframes in {
  from {
    transform: translateX(24px);
  }
}
.wbar {
  flex: none;
  height: 28px;
  padding-right: 2px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-family: var(--font-mono);
}
.done .wbar {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.done .wbar .meta {
  color: inherit;
}
.wbar > span:not(.grow) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* on a phone the file's name stays whole and the note gives way; the close never does */
#vf-t {
  flex-shrink: 0;
}
.wx {
  flex: none;
  width: 24px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font: 400 16px/1 var(--font-mono);
  color: var(--color-text);
  background: linear-gradient(var(--face-a), var(--face-b));
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
  cursor: pointer;
}
.wx:active {
  background: var(--face-press);
  box-shadow: var(--press);
}
.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 20px 20px 8px;
}
.whole {
  margin-bottom: 20px;
  padding: 10px 12px;
  font: 600 13px/20px var(--font-mono);
  letter-spacing: 0.06em;
  background: var(--color-sel);
  color: var(--color-on-sel);
  box-shadow: inset 0 0 0 1px var(--mark-key);
}
.whole span {
  font-weight: 500;
  font-size: 11px;
}
.part + .part {
  margin-top: 24px;
}
.part > .lbl {
  display: block;
  margin-bottom: 8px;
}
.cls {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 16px;
}
.now {
  position: relative;
  padding: 2px 8px;
  font: 600 20px/28px var(--font-mono);
  letter-spacing: 0.12em;
}
.now .bx {
  inset: 0;
}
.now .bx.y::before {
  --m: currentColor;
}
.now:is(.as, .ai) .bx.y::before {
  --m: var(--mark);
}
.now.ai {
  background: #0a0a0a;
  color: #f4f4f2;
}
.now .ch {
  position: absolute;
  inset: 0;
  pointer-events: none;
  --m: var(--mark);
  background:
    linear-gradient(var(--m), var(--m)) 50% 0 / 2px 7px,
    linear-gradient(var(--m), var(--m)) 50% 100% / 2px 7px,
    linear-gradient(var(--m), var(--m)) 0 50% / 7px 2px,
    linear-gradient(var(--m), var(--m)) 100% 50% / 7px 2px;
  background-repeat: no-repeat;
}
/* the Number: the page, the hour and the day of the first contact; under it, the words it reads as */
.id {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  margin: 0;
}
.nn {
  font: 600 20px/28px var(--font-mono);
  letter-spacing: 0.12em;
  font-variant-numeric: tabular-nums;
}
.cn {
  font: 600 12px/16px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-text-secondary);
}
.code {
  margin-top: 10px;
}
.code .tr {
  grid-template-columns: 88px minmax(0, 1fr) auto;
  gap: 10px;
  font: 500 12px/16px var(--font-mono);
  letter-spacing: 0.06em;
}
.code .t,
.code .r {
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}
a.tr:hover .t,
a.tr:hover .r {
  color: inherit;
}
.say {
  margin: 10px 0 0;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
}
/* J2 */
.dev {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 2px 16px;
  margin: 0;
  font: 500 11px/18px var(--font-mono);
  letter-spacing: 0.06em;
}
.dev dt {
  color: var(--color-text-muted);
}
.dev dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}
.dev-note {
  margin: 8px 0 0;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-text-secondary);
}
.next {
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-secondary);
}
.ladder {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  font: 500 10px/18px var(--font-mono);
  letter-spacing: 0.08em;
}
.ladder li {
  padding: 0 6px;
  color: var(--color-text-muted);
  box-shadow: inset 0 0 0 1px var(--edge-lo);
}
.ladder li.past {
  color: var(--color-text-secondary);
}
.ladder li.on {
  background: var(--color-text);
  color: var(--color-bg);
  box-shadow: none;
}
/* found: inked in; yellow is kept for the class in focus and for the whole file done */
.tag.ink {
  background: var(--color-text);
  color: var(--color-bg);
  box-shadow: none;
}
.meter {
  height: 14px;
  padding: 2px;
}
.meter i {
  display: block;
  height: 100%;
  min-width: 1px;
  background: repeating-linear-gradient(90deg, var(--color-text) 0 6px, transparent 6px 8px);
}
/* the map: visited sections by name; the rest are fog, hatched and redacted, but still a way in */
.map {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}
.blk {
  min-height: 32px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  font: var(--type-data);
  color: var(--color-text);
  background: var(--color-surface);
  border: 1px solid var(--edge-lo);
  overflow: hidden;
  white-space: nowrap;
}
.blk:hover,
.blk:focus-visible {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.blk.fog {
  color: var(--color-text-muted);
  background: repeating-linear-gradient(135deg, transparent 0 4px, var(--edge-lo) 4px 5px);
  border-style: dashed;
  font-family: var(--font-mono);
  letter-spacing: -0.05em;
  opacity: 0.7;
}
.blk.fog:hover,
.blk.fog:focus-visible {
  opacity: 1;
}
.grp .tr.bk {
  grid-template-columns: auto minmax(0, 1fr);
}
.bk .d {
  justify-self: end;
}
.grp + .grp {
  margin-top: 8px;
}
.grp .tr {
  grid-template-columns: 40px minmax(0, 1fr) auto;
  gap: 10px;
  width: 100%;
  text-align: left;
}
.grp .tr.band {
  grid-template-columns: 40px auto minmax(0, 1fr);
}
.grp .tag {
  text-align: center;
}
.what {
  justify-self: end;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-transform: none;
  letter-spacing: 0;
}
.nm {
  font: 600 12px/16px var(--font-mono);
  letter-spacing: 0.06em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.d {
  font: 400 11px/16px var(--font-mono);
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}
button.tr {
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
button.tr:hover,
button.tr:focus-visible {
  background: var(--color-surface-2);
}
button.tr[aria-disabled='true'] {
  cursor: default;
}
.red {
  display: block;
  max-width: 100%;
  height: 12px;
  font: 600 12px/16px var(--font-mono);
  letter-spacing: 0.06em;
  background: var(--color-text-secondary);
}
.hint {
  grid-column: 2 / -1;
  padding-bottom: 6px;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.04em;
  color: var(--color-text-secondary);
}
.ft {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  padding-bottom: max(8px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--edge-lo);
  font: 400 12px/16px var(--font-body);
}
.ask {
  font: 600 11px/16px var(--font-mono);
  letter-spacing: 0.04em;
}
@media (max-width: 720px) {
  .body {
    padding: 16px 12px 8px;
  }
  .map {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .what {
    display: none;
  }
}
@media (pointer: coarse) {
  .wbar {
    height: 44px;
  }
  .wx {
    width: 44px;
    height: 44px;
  }
  .blk,
  button.tr,
  .code .tr,
  .ft .btn {
    min-height: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .vf {
    animation: none;
  }
}
</style>
