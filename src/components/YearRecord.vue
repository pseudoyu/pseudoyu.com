<script setup lang="ts">
import type { YearInput } from '~/logics/year-stats'
import { found } from '~/logics/finds'
import { MONTHS, mrz, mrzFields, remark, shades, summarizeYear, WEEKDAYS, weekIndex, weeksOf } from '~/logics/year-stats'
import snapshot from '../../api/_data/year-snapshot.json'

// The Machine's pattern of life on the admin, its source GitHub: the events observed, four readings with their small
// charts, the activity trace as a column a week (the week's total on top, its seven days under it, Monday first) with
// a note on each anomaly, the languages and a passport-style machine-readable zone. After Yu's portfolio (yu-portfolio components/year-ledger.tsx), drawn in the
// site's own window. It draws the snapshot first, so its box is final before /api/year answers; the figures then
// change in place. Pointing at the plot, or arrowing through it, reads a week off; the streak, best month and best day
// light their days; pointing at a field of the zone reads it back
const WRAPPED = 'https://git-wrapped.com/profiles/pseudoyu'
// git-wrapped's own rank for @pseudoyu (its method isn't published), copied by hand from its profile page
const RANK = { top: 0.5, asOf: '2026-12-04' }
const AXIS = [
  'J',
  'F',
  'M',
  'A',
  'M',
  'J',
  'J',
  'A',
  'S',
  'O',
  'N',
  'D',
]

const input = shallowRef<YearInput>(snapshot)
const live = ref(false)
onMounted(async () => {
  try {
    const r = await fetch('/api/year')
    const y = await r.json() as YearInput & { live?: boolean }
    if (Array.isArray(y.daily) && y.daily.length >= 365 && Array.isArray(y.repos)) {
      input.value = y
      live.value = !!y.live
    }
  }
  catch {}
})

const s = computed(() => summarizeYear(input.value))
const weeks = computed(() => weeksOf(s.value))
const fmt = (n: number) => n.toLocaleString('en-US')
function compact(n: number) {
  return n < 1000
    ? fmt(n)
    : `${(Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, '')}K+`
}
const title = (w: string) => w[0] + w.slice(1).toLowerCase()

// the whole year's columns, the weeks still to come drawn empty
const cols = computed(() => {
  const y = s.value
  const lead = weeks.value[0].days.findIndex(n => n !== null)
  const total = weekIndex(y, `${y.year}-12-31`) + 1
  const shade = shades(y.daily)
  const peak = Math.max(1, ...weeks.value.map(w => w.total))
  return Array.from({ length: total }, (_, w) => ({
    w,
    total: weeks.value[w]?.total ?? 0,
    h: (weeks.value[w]?.total ?? 0) / peak,
    rec: w < weeks.value.length,
    days: Array.from({ length: 7 }, (_, d) => {
      const i = w * 7 - lead + d
      return i < 0 || i >= y.daily.length
        ? { i, k: 'out' }
        : i >= y.daysSoFar
          ? { i, k: 'fut' }
          : { i, k: `l${shade(y.daily[i])}` }
    }),
  }))
})
const dayIndex = (date: string) => Math.round((Date.parse(date) - Date.UTC(s.value.year, 0, 1)) / 86_400_000)
const span = (from: string, to: string) => `${weekIndex(s.value, from) + 1} / ${weekIndex(s.value, to) + 2}`
const monthStart = (m: number) => `${s.value.year}-${String(m + 1).padStart(2, '0')}-01`
const monthEnd = (m: number) => new Date(Date.UTC(s.value.year, m + 1, 0)).toISOString().slice(0, 10)
const bestDayAt = computed(() => dayIndex(s.value.bestDay.date))

// what is in focus: one week (pointer, finger or arrows), or one of the readings and its days
type Mode = 'run' | 'month' | 'weekday' | null
const sel = ref<number | null>(null)
const mode = ref<Mode>(null)
function lit(i: number) {
  const y = s.value
  if (mode.value === 'run')
    return i >= dayIndex(y.streak.start) && i <= dayIndex(y.streak.end)
  if (mode.value === 'month')
    return i >= dayIndex(monthStart(y.bestMonth)) && i <= dayIndex(monthEnd(y.bestMonth))
  if (mode.value === 'weekday')
    return (new Date(Date.UTC(y.year, 0, 1 + i)).getUTCDay() + 6) % 7 === y.bestWeekday
  return true
}
const read = computed(() => {
  const y = s.value
  if (sel.value !== null) {
    const w = weeks.value[sel.value]
    return {
      head: `WK ${String(sel.value + 1).padStart(2, '0')} · ${w.from.slice(5)} → ${w.to.slice(5)} · ${fmt(w.total)}`,
      note: remark(y, weeks.value, sel.value),
    }
  }
  if (mode.value === 'run')
    return { head: `LONGEST UNBROKEN · ${y.streak.days} DAYS`, note: `${y.streak.start.slice(5)} → ${y.streak.end.slice(5)}. NO DAY MISSED.` }
  if (mode.value === 'month')
    return { head: `${MONTHS[y.bestMonth]} · ${fmt(y.monthly[y.bestMonth])}`, note: 'PEAK MONTH ON RECORD.' }
  if (mode.value === 'weekday')
    return { head: `${WEEKDAYS[y.bestWeekday]}S · ${fmt(y.weekday[y.bestWeekday])}`, note: `PREDICTED ACTIVE: ${WEEKDAYS[y.bestWeekday]}.` }
  return { head: `LAST OBSERVED ${y.asOf.slice(5)} · ${fmt(y.daily[y.daysSoFar - 1] ?? 0)}`, note: `PEAK DAY ${y.bestDay.date.slice(5)} · ${fmt(y.bestDay.count)}` }
})

// the plot reads the week under the pointer; a finger reads where it lands and as it slides along
const plot = ref<HTMLElement>()
function down(e: PointerEvent) {
  mode.value = null
  pick(e)
}
// the plot lets go of its week when the keyboard leaves it, not when a finger goes to the step buttons
function blur(e: FocusEvent) {
  if (!(e.relatedTarget as Element | null)?.closest('.step'))
    sel.value = null
}
function pick(e: PointerEvent) {
  const box = plot.value!.getBoundingClientRect()
  const w = Math.floor((e.clientX - box.left) / box.width * cols.value.length)
  sel.value = Math.max(0, Math.min(weeks.value.length - 1, w))
}
function move(e: PointerEvent) {
  // over the streak's bracket the bracket is what is read
  if ((e.target as Element).closest('.brk'))
    sel.value = null
  else if (e.pointerType === 'mouse' || e.buttons)
    pick(e)
}
function leave(e: PointerEvent) {
  if (e.pointerType === 'mouse')
    sel.value = null
}
function key(e: KeyboardEvent) {
  const last = weeks.value.length - 1
  const at = sel.value ?? last + 1
  const to = e.key === 'ArrowLeft' || e.key === 'ArrowDown'
    ? at - 1
    : e.key === 'ArrowRight' || e.key === 'ArrowUp'
      ? at + 1
      : e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? last
          : null
  if (to === null)
    return
  e.preventDefault()
  sel.value = Math.max(0, Math.min(last, to))
}
function step(by: number) {
  const last = weeks.value.length - 1
  sel.value = Math.max(0, Math.min(last, (sel.value ?? last + (by > 0
    ? 0
    : 1)) + by))
}
function toggle(m: Mode) {
  sel.value = null
  mode.value = mode.value === m
    ? null
    : m
}
// a mouse lights a reading while it rests on it; a tap or a key holds it until the next
function hover(m: Mode, e: PointerEvent) {
  if (e.pointerType === 'mouse')
    mode.value = m
}

// the zone, field by field: pointing at one (or arrowing, or tapping the zone) reads it back
const zone = computed(() => {
  const meaning = new Map(mrzFields(s.value))
  let n = 0
  return mrz(s.value).map(line => line.split(/(<+)/).filter(Boolean).map((t) => {
    const m = t.startsWith('<')
      ? undefined
      : meaning.get(t)
    return {
      t,
      m,
      n: m
        ? n++
        : -1,
    }
  }))
})
const fields = computed(() => zone.value.flat().filter(f => f.m))
const field = ref(-1)
let decoded = false
function decode(n: number) {
  field.value = n
  if (n >= 0 && !decoded) {
    decoded = true
    found('year-mrz')
  }
}
function zoneKey(e: KeyboardEvent) {
  const by = e.key === 'ArrowRight' || e.key === 'ArrowDown'
    ? 1
    : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
      ? -1
      : 0
  if (!by)
    return
  e.preventDefault()
  decode((field.value + by + fields.value.length) % fields.value.length)
}
function zoneTap(e: PointerEvent) {
  if (e.pointerType !== 'mouse')
    decode((field.value + 1) % fields.value.length)
}

const starBars = computed(() => {
  const list = input.value.repos.map(r => r.stars).sort((a, b) => b - a).slice(0, 15)
  const top = Math.sqrt(Math.max(1, list[0] ?? 1))
  return list.map(n => Math.sqrt(n) / top)
})
const monthPeak = computed(() => Math.max(1, ...s.value.monthly))
const dayPeak = computed(() => Math.max(1, ...s.value.weekday))
const runFrom = computed(() => weekIndex(s.value, s.value.streak.start))
const runTo = computed(() => weekIndex(s.value, s.value.streak.end))
</script>

<template>
  <div class="yr win" :class="{ focus: sel !== null || mode }" role="group" :aria-label="`Pattern of life, admin, ${s.year}`">
    <div class="wbar">
      <span>Pattern of life</span>
      <span class="meta">Admin · {{ s.year }}</span>
      <span class="grow" />
      <span class="meta rank">Rank top {{ RANK.top }}% · {{ RANK.asOf.slice(5) }}</span>
      <a class="meta go" :href="WRAPPED" target="_blank" rel="noopener">git-wrapped ↗</a>
      <span class="meta state">{{ live ? 'Live' : `Filed ${s.asOf.slice(5)}` }}<i class="lamp" :class="{ on: live }" /></span>
    </div>

    <div class="bd">
      <div class="stats">
        <div class="c total">
          <span class="k">Events observed<span class="src">Source · GitHub</span></span>
          <b class="big">{{ fmt(s.contributions) }}</b>
          <span class="sub">{{ s.activeDays }} active days out of {{ s.daysSoFar }}</span>
          <span class="days" aria-hidden="true"><i :style="{ width: `${s.activeDays / s.daily.length * 100}%` }" /><i :style="{ width: `${(s.daysSoFar - s.activeDays) / s.daily.length * 100}%` }" /></span>
        </div>
        <button type="button" class="c" :aria-pressed="mode === 'run'" @click="toggle('run')" @pointerenter="hover('run', $event)" @pointerleave="hover(null, $event)">
          <span class="k">Longest unbroken</span>
          <b class="val">{{ s.streak.days }}</b>
          <span class="sub">days<span class="xs"> observed</span> · {{ s.streak.start.slice(5) }} → {{ s.streak.end.slice(5) }}</span>
          <span class="mini ticks" aria-hidden="true">
            <i v-for="c in cols" :key="c.w" :class="{ on: c.w >= runFrom && c.w <= runTo }" />
          </span>
        </button>
        <button type="button" class="c" :aria-pressed="mode === 'month'" @click="toggle('month')" @pointerenter="hover('month', $event)" @pointerleave="hover(null, $event)">
          <span class="k">Peak month</span>
          <b class="word">{{ title(MONTHS[s.bestMonth]) }}</b>
          <span class="sub">{{ fmt(s.monthly[s.bestMonth]) }} events</span>
          <span class="mini bars" aria-hidden="true">
            <i v-for="(n, i) in s.monthly" :key="i" :class="{ on: i === s.bestMonth }" :style="{ height: `${Math.max(2, n / monthPeak * 100)}%` }" />
          </span>
        </button>
        <button type="button" class="c" :aria-pressed="mode === 'weekday'" @click="toggle('weekday')" @pointerenter="hover('weekday', $event)" @pointerleave="hover(null, $event)">
          <span class="k">Predicted active</span>
          <b class="word">{{ title(WEEKDAYS[s.bestWeekday]) }}</b>
          <span class="sub">{{ fmt(s.weekday[s.bestWeekday]) }} events</span>
          <span class="mini bars wk" aria-hidden="true">
            <i v-for="(n, i) in s.weekday" :key="i" :class="{ on: i === s.bestWeekday }" :style="{ height: `${Math.max(2, n / dayPeak * 100)}%` }" />
          </span>
        </button>
        <div class="c">
          <span class="k">Stars</span>
          <b class="val">{{ compact(s.stars) }}</b>
          <span class="sub">on {{ s.starRepos }} public repos<span class="xs"> committed to</span></span>
          <span class="mini bars st" aria-hidden="true">
            <i v-for="(h, i) in starBars" :key="i" :style="{ height: `${Math.max(2, h * 100)}%` }" />
          </span>
        </div>
      </div>

      <div class="cal">
        <div class="cap">
          <span class="k">Activity trace · {{ s.year }}</span>
          <button type="button" class="step" aria-label="Previous week" @click="step(-1)">
            ‹
          </button>
          <span class="read" :class="{ on: sel !== null || mode }" aria-live="polite"><b>{{ read.head }}</b><span>{{ read.note }}</span></span>
          <button type="button" class="step" aria-label="Next week" @click="step(1)">
            ›
          </button>
        </div>
        <div
          ref="plot" class="plot" :class="{ lit: mode }" :style="{ '--cols': cols.length }"
          tabindex="0" role="slider" aria-label="Week" :aria-valuemin="1" :aria-valuemax="weeks.length"
          :aria-valuenow="(sel ?? weeks.length - 1) + 1" :aria-valuetext="`${read.head}. ${read.note}`"
          @pointerdown="down" @pointermove="move" @pointerleave="leave" @keydown="key" @blur="blur"
        >
          <i class="band" :class="{ on: mode === 'month' }" :style="{ gridColumn: span(monthStart(s.bestMonth), monthEnd(s.bestMonth)) }" />
          <button
            v-if="s.streak.days" type="button" class="brk" :class="{ on: mode === 'run' }" tabindex="-1"
            :style="{ gridColumn: `${runFrom + 1} / ${runTo + 2}` }"
            @pointerdown.stop @click="toggle('run')" @pointerenter="hover('run', $event)" @pointerleave="hover(null, $event)"
          >
            <b>{{ s.streak.days }} · {{ s.streak.start.slice(5) }} → {{ s.streak.end.slice(5) }}</b>
          </button>
          <div v-for="c in cols" :key="c.w" class="wk" :class="{ on: c.w === sel, rec: c.rec }" :style="{ gridColumn: c.w + 1 }">
            <i class="env" :class="{ dim: mode && !c.days.some(d => d.k !== 'out' && d.k !== 'fut' && lit(d.i)) }"><i :style="{ height: `${c.h * 100}%` }" /></i>
            <i v-for="d in c.days" :key="d.i" class="d" :class="[d.k, { dim: mode && !lit(d.i), best: d.i === bestDayAt }]" />
          </div>
          <span v-for="(m, i) in AXIS" :key="i" class="ax" :class="{ on: i === s.bestMonth }" :style="{ gridColumn: weekIndex(s, monthStart(i)) + 1 }">{{ m }}</span>
        </div>
      </div>

      <div class="lang">
        <span class="k">Languages<template v-if="s.languages[0]"> · {{ s.languages[0].name }} {{ s.languages[0].percent }}%</template></span>
        <span class="mix" aria-hidden="true">
          <i v-for="(l, i) in s.languages" :key="l.name" :class="`pat${i + 1}`" :style="{ flexGrow: l.percent }" />
        </span>
        <span class="legend">
          <span v-for="(l, i) in s.languages" :key="l.name"><i :class="`pat${i + 1}`" />{{ l.name }} {{ l.percent }}%</span>
        </span>
      </div>

      <div class="zone">
        <span class="k">
          <template v-if="field >= 0">{{ fields[field].t }} · {{ fields[field].m }}</template>
          <template v-else>Identity document · assigned<span class="hint"> · point at a field to read it</span><span class="hint tap"> · tap to read it</span></template>
        </span>
        <p
          class="mrz sunken" tabindex="0" role="group" aria-label="Identity document, assigned: a machine-readable zone"
          @keydown="zoneKey" @pointerup="zoneTap" @pointerleave="$event.pointerType === 'mouse' && decode(-1)" @blur="decode(-1)"
        >
          <span v-for="(line, l) in zone" :key="l" class="ln">
            <span
              v-for="(f, i) in line" :key="i" :class="{ f: f.m, on: f.m && f.n === field }"
              @pointerenter="f.m && $event.pointerType === 'mouse' && decode(f.n)"
            >{{ f.t }}</span>
          </span>
        </p>
      </div>

      <div class="tail">
        <span class="rank">Rank top {{ RANK.top }}% · {{ RANK.asOf.slice(5) }}</span>
        <a class="go" :href="WRAPPED" target="_blank" rel="noopener">git-wrapped ↗</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ink tones on the window's own face: the days, the weeks, the languages; yellow only on what is in focus */
.yr {
  --ink: var(--color-text);
  --t1: color-mix(in oklab, var(--ink) 20%, transparent);
  --t2: color-mix(in oklab, var(--ink) 40%, transparent);
  --t3: color-mix(in oklab, var(--ink) 64%, transparent);
  --t4: color-mix(in oklab, var(--ink) 90%, transparent);
  --hair: color-mix(in oklab, var(--ink) 14%, transparent);
  --cell: 9px;
  --env: 112px;
  margin: 0;
  max-width: none;
  min-width: 0;
  height: 640px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}
.wbar {
  flex: none;
}
.wbar > :first-child {
  font-weight: 600;
}
.grow {
  flex: 1;
}
.wbar .go {
  color: var(--color-title-dim);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.wbar .go:hover {
  color: var(--color-title-text);
}
/* LIVE or the snapshot's date: one width, lamp at the right edge, so nothing moves when the live figures come */
.state {
  display: inline-flex;
  align-items: center;
  width: 15ch;
  justify-content: flex-end;
}
.lamp {
  width: 7px;
  height: 7px;
  margin-left: 6px;
  border: 1px solid var(--color-title-dim);
}
/* lit: filled in the bar's own text colour */
.lamp.on {
  background: currentColor;
  border-color: currentColor;
}
.bd {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.k {
  font: var(--type-label);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  white-space: nowrap;
}
.sub {
  font: 400 13px/18px var(--font-body);
  color: var(--color-text-secondary);
}
button.c,
.brk,
.step {
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.brk,
.step {
  padding: 0;
}

/* the readings: the total big on the left, four small ones beside it, each with its chart at the foot */
.stats {
  flex: none;
  height: 168px;
  display: grid;
  grid-template-columns: 2fr repeat(4, minmax(0, 1fr));
  border-bottom: 1px solid var(--groove-a);
  box-shadow: 0 1px var(--groove-b);
}
.c {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 14px 16px 12px;
  border-left: 1px solid var(--groove-a);
  box-shadow: inset 1px 0 var(--groove-b);
  overflow: hidden;
}
.c:first-child {
  border-left: 0;
  box-shadow: none;
}
button.c {
  transition: background-color 120ms;
}
button.c:hover,
button.c[aria-pressed='true'] {
  background: var(--color-face);
}
button.c[aria-pressed='true'] .k {
  color: var(--color-text);
}
button.c[aria-pressed='true'] .k::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  vertical-align: 1px;
  background: var(--mark);
  box-shadow: 0 0 0 1px var(--mark-key);
}
.big {
  margin-top: 6px;
  font: 600 84px/88px var(--font-body);
  letter-spacing: -0.03em;
}
.total .sub {
  margin-top: auto;
}
/* where the events were read: small, at the end of the total's label */
.src {
  float: right;
  margin-left: 12px;
  color: var(--color-text-muted);
  opacity: 0.8;
}
/* the year so far: days with a contribution, days without, days to come */
.days {
  margin-top: 8px;
  height: 6px;
  display: flex;
  box-shadow: inset 0 0 0 1px var(--hair);
}
.days i:first-child {
  background: var(--ink);
}
.days i:last-child {
  background: var(--t1);
}
.val {
  margin-top: 8px;
  font: 600 36px/40px var(--font-body);
  letter-spacing: -0.02em;
}
.word {
  margin-top: 8px;
  font: 600 24px/40px var(--font-body);
  letter-spacing: -0.01em;
  white-space: nowrap;
}
.c .sub {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.mini {
  margin-top: auto;
  height: 28px;
  display: flex;
  align-items: flex-end;
  gap: 2px;
}
.mini i {
  flex: 1;
  min-width: 0;
  background: var(--t2);
}
.mini i.on {
  background: var(--ink);
}
.ticks {
  height: 12px;
  gap: 1px;
}
.ticks i {
  height: 100%;
  background: var(--hair);
}
.st i {
  background: var(--t3);
}

/* the calendar: a column a week, the week's total on top, its days under it, Monday first */
.cal {
  flex: none;
  padding: 12px 16px 10px;
}
.cap {
  height: 20px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.read {
  margin-left: auto;
  display: flex;
  gap: 10px;
  min-width: 0;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--color-text-muted);
}
.read b {
  font-weight: 500;
  color: var(--color-text);
}
.read.on b {
  padding: 0 4px;
  background: var(--mark);
  color: #0a0a0a;
  box-shadow: inset 0 0 0 1px var(--mark-key);
}
.read > span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.step {
  display: none;
}
.plot {
  position: relative;
  margin-top: 8px;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  grid-template-rows: 22px auto 18px;
  column-gap: 2px;
  touch-action: pan-y;
  cursor: crosshair;
  user-select: none;
  -webkit-user-select: none;
}
.plot:focus-visible {
  outline-offset: 4px;
}
.band {
  grid-row: 2;
  margin: 0 -1px;
  background: color-mix(in oklab, var(--ink) 5%, transparent);
}
.band.on {
  background: color-mix(in oklab, var(--ink) 10%, transparent);
}
.brk {
  grid-row: 1;
  position: relative;
  height: 22px;
  min-width: 0;
  cursor: pointer;
}
.brk::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 4px;
  height: 6px;
  border: 1px solid var(--t3);
  border-bottom: 0;
}
.brk b {
  position: absolute;
  left: 8px;
  bottom: 6px;
  padding: 0 6px;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--color-text-secondary);
  background: var(--color-bg);
}
.brk:hover::before,
.brk.on::before {
  border-color: var(--ink);
}
.brk:hover b,
.brk.on b {
  color: var(--color-text);
}
.wk {
  grid-row: 2;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.env {
  height: var(--env);
  margin-bottom: 4px;
  display: flex;
  align-items: flex-end;
}
.env > i {
  flex: 1;
  min-height: 1px;
  background: var(--t3);
}
.wk:not(.rec) .env > i {
  min-height: 0;
}
.d {
  height: var(--cell);
}
.d.l0 {
  box-shadow: inset 0 0 0 1px var(--hair);
}
.d.l1 {
  background: var(--t1);
}
.d.l2 {
  background: var(--t2);
}
.d.l3 {
  background: var(--t3);
}
.d.l4 {
  background: var(--t4);
}
.d.fut {
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--ink) 7%, transparent);
}
/* the best single day: the Machine keeps a mark on it */
.d.best {
  background: var(--ink);
  outline: 1px solid var(--ink);
  outline-offset: 1px;
}
.dim {
  opacity: 0.22;
}
.wk.on .env > i,
.wk.on .d:not(.out, .fut) {
  background: var(--mark);
  box-shadow: inset 0 0 0 1px var(--mark-key);
  opacity: 1;
}
.wk.on .d.l0 {
  background: color-mix(in oklab, var(--mark) 35%, transparent);
}
.ax {
  grid-row: 3;
  padding: 4px 0 0 3px;
  border-left: 1px solid var(--t2);
  font: 500 10px/14px var(--font-mono);
  color: var(--color-text-muted);
  white-space: nowrap;
}
.ax.on {
  color: var(--color-text);
}

/* the languages: ink and hatching, no rainbow */
.lang {
  flex: none;
  height: 56px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-rows: 16px 16px;
  align-items: center;
  gap: 6px 16px;
  padding: 6px 16px 0;
  border-top: 1px solid var(--groove-a);
  box-shadow: inset 0 1px var(--groove-b);
}
.mix {
  height: 12px;
  display: flex;
  gap: 2px;
}
.mix i,
.legend i {
  box-shadow: inset 0 0 0 1px var(--ink);
}
.pat1 {
  background: var(--ink);
}
.pat2 {
  background: repeating-linear-gradient(-45deg, var(--ink) 0 1.5px, transparent 1.5px 4px);
}
.pat3 {
  background: var(--t2);
}
.pat4 {
  background: repeating-linear-gradient(90deg, var(--ink) 0 1px, transparent 1px 3px);
}
.pat5 {
  background: radial-gradient(circle, var(--ink) 0.8px, transparent 1.2px) 0 0 / 3px 3px;
}
.legend {
  grid-column: 2;
  display: flex;
  gap: 16px;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.04em;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
}
.legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.legend i {
  width: 10px;
  height: 10px;
}

/* the machine-readable zone: two passport lines, read back field by field */
.zone {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 16px 14px;
}
.zone .k {
  height: 16px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.zone .hint {
  text-transform: none;
  letter-spacing: 0.02em;
}
.zone .tap {
  display: none;
}
@media (pointer: coarse) {
  .zone .hint {
    display: none;
  }
  .zone .tap {
    display: inline;
  }
}
.mrz {
  container-type: inline-size;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0 14px;
  cursor: default;
}
.ln {
  display: block;
  font: 500 clamp(10px, 100cqw / 31, 17px) / 1.5 var(--font-mono);
  letter-spacing: clamp(0px, 100cqw / 44 - 0.6em, 0.55em);
  white-space: nowrap;
  overflow: hidden;
  color: var(--color-text);
}
.ln span:not(.f) {
  color: var(--color-text-muted);
}
.ln .on {
  background: var(--mark);
  color: #0a0a0a;
  box-shadow: 0 0 0 1px var(--mark-key);
}
.tail {
  display: none;
  padding: 0 16px;
}

/* the narrow window: the total on its own beside four readings two by two */
@media (width < 1100px) {
  .yr {
    height: 686px;
  }
  .stats {
    height: 216px;
    grid-template-columns: minmax(0, 1.2fr) repeat(2, minmax(0, 1fr));
    grid-template-rows: 1fr 1fr;
  }
  .total {
    grid-row: span 2;
  }
  .c:nth-child(n + 4) {
    border-top: 1px solid var(--groove-a);
  }
  .c {
    padding: 10px 14px;
  }
  .big {
    font-size: 72px;
    line-height: 80px;
  }
  .val,
  .word {
    margin-top: 2px;
    font-size: 24px;
    line-height: 30px;
  }
  .mini {
    height: 18px;
  }
  .ticks {
    height: 10px;
  }
}

/* the phone: everything in one column, the plot's weeks one finger wide apart, buttons to step through them */
@media (width <= 720px) {
  .yr {
    --cell: 5px;
    --env: 72px;
    height: 832px;
  }
  .stats {
    height: 344px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: 136px 1fr 1fr;
  }
  .xs {
    display: none;
  }
  .total {
    grid-row: auto;
    grid-column: span 2;
  }
  .c:nth-child(n + 2) {
    border-top: 1px solid var(--groove-a);
  }
  .c:nth-child(4) {
    border-left: 0;
    box-shadow: none;
  }
  .c {
    padding: 10px 12px;
  }
  .big {
    font-size: 60px;
    line-height: 66px;
    margin-top: 2px;
  }
  .word {
    font-size: 20px;
  }
  .cal {
    padding: 10px 12px 8px;
  }
  .cap {
    height: 44px;
    margin-top: 2px;
    gap: 8px;
  }
  .cap > .k {
    display: none;
  }
  .step {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    font: 500 20px/1 var(--font-mono);
    border: 1px solid var(--edge-k);
    background: var(--color-face);
    box-shadow: var(--raise);
  }
  .step:active {
    box-shadow: var(--press);
  }
  .read {
    margin: 0;
    flex: 1;
    letter-spacing: 0.02em;
    flex-direction: column;
    gap: 0;
    align-items: center;
    text-align: center;
  }
  .read > * {
    max-width: 100%;
  }
  .plot {
    column-gap: 1px;
  }
  .brk b {
    left: 2px;
  }
  .lang {
    height: 84px;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 16px 12px 32px;
    align-items: start;
    padding: 10px 12px 0;
  }
  .legend {
    grid-column: 1;
    flex-wrap: wrap;
    gap: 0 14px;
    white-space: normal;
  }
  .zone {
    flex: none;
    height: 96px;
    padding: 8px 12px 10px;
  }
  .zone .hint:not(.tap) {
    display: none;
  }
  .mrz {
    padding: 0 10px;
  }
  .tail {
    padding: 0 12px;
  }
}

/* the narrowest phones: a week's reading only fits without the spacing */
@media (width < 380px) {
  .read {
    letter-spacing: 0;
  }
}

/* on a phone and on touch the rank and its link sit at the foot, the link a finger high */
@media (width <= 720px), (pointer: coarse) {
  .wbar :is(.go, .rank) {
    display: none;
  }
  .tail {
    flex: none;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-top: 1px solid var(--groove-a);
    box-shadow: inset 0 1px var(--groove-b);
    font: 500 11px/16px var(--font-mono);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text-muted);
    white-space: nowrap;
  }
  .tail .go {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    color: var(--color-text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}
@media (pointer: coarse) {
  .yr {
    height: 688px;
  }
  /* the bracket takes a finger's height down into the empty air over its weeks' bars; the plot stays put */
  .brk {
    z-index: 1;
  }
  .brk::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 44px;
  }
}
@media (pointer: coarse) and (720px < width < 1100px) {
  .yr {
    height: 734px;
  }
}
@media (pointer: coarse) and (width <= 720px) {
  .yr {
    height: 832px;
  }
}

@media (prefers-reduced-motion: reduce) {
  button.c {
    transition: none;
  }
}
</style>
