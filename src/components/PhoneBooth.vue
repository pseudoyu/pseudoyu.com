<script setup lang="ts">
import type { Triple } from '~/logics/cipher'
import { bookCall, codeAt, codeWord, dialled } from '~/logics/bookcode'
import { tripleText } from '~/logics/cipher'
import { onThisDay } from '~/logics/eggs'
import { found } from '~/logics/finds'
import { ringing as called, machineRecords, notice, recordNo, useVisitor } from '~/logics/machine'
import { codename, digits } from '~/logics/number'
import { clock, replay } from '~/logics/sky'
import { ringTone, sfx } from '~/logics/sound'

// Line 4: a payphone from the same maker as the CRT. Lift the handset and the two lines appear (the two Cal.com
// bookings on /chat); the keypad dials, and a few numbers get an answer. It rings on /chat, and wherever it is once
// the Machine calls (ring(): the visitor went quiet); picking up answers it with a book code. Dialling your own Number
// (or its last four) reads your name back the same way
// listed: the page beside it already lists the two lines (/chat), so picking up shows no second table
const props = defineProps<{ ringing?: boolean, listed?: boolean }>()
const { no, number } = useVisitor()
const ringing = computed(() => props.ringing || called.value)

// off the hook or on it; the page around the phone may follow it (v-model:up)
const up = defineModel<boolean>('up', { default: false })
const dialed = ref('')
// a key pressed with the handset down: the LCD says so for a moment
const onHook = ref(false)
let hookT: ReturnType<typeof setTimeout> | undefined
// a called record's title, a word at a time
const reading = ref('')
// idle, the display is a clock: the real time in Tokyo, whatever the look; a pinned look says its replay on the top
// line, as the desk's sky bar does. `now` paces the ringing's two lines (useNow's own clock is a frame loop, and it
// takes no `interval`)
const now = useNow({
  scheduler: cb => useIntervalFn(cb, 1000),
})
// the display shows the clock: handset down, nothing ringing, nothing being said
const clockShown = computed(() => !onHook.value && !reading.value && !up.value && !dialed.value && !ringing.value)
// your own Number dialled, whole or its last four
const mine = (d: string) => !!number.value && (d === digits(number.value) || d.slice(-4) === no.value)
const lcd = computed(() => {
  if (onHook.value)
    return 'PICK UP'
  if (reading.value)
    return reading.value
  if (up.value && !dialed.value)
    return 'CONNECTED'
  const d = dialed.value
  if (!d) {
    return ringing.value
      ? 'RINGING'
      : `${clock.value} JST`
  }
  if (mine(d))
    return 'THAT\'S YOU'
  if (d.slice(-3) === '911' || d.slice(-3) === '110')
    return 'NO. ONLY ME'
  if (d === '4')
    return 'LINE 4…'
  if (d === '0')
    return 'OPERATOR'
  return d
})
// a number dialled and left for a moment (or ended with #) is a call: 404 goes nowhere, a record's number (or 2020, the
// first year) reads its title out a word at a time and opens it, your own reads your name; anything else is irrelevant
const router = useRouter()
const records = machineRecords(router.getRoutes())
const callTimers = new Set<ReturnType<typeof setTimeout>>()
function after(fn: () => void, ms: number) {
  const t = setTimeout(() => {
    callTimers.delete(t)
    fn()
  }, ms)
  callTimers.add(t)
}
// a title a word at a time, cut to what the display holds: a dozen letters, or six characters of Chinese
const cut = (title: string) => title.split(/\s+/).flatMap(w => w.match(/\p{ASCII}{1,12}|\P{ASCII}{1,6}/gu) ?? [])
// a book code read out, as the show's Machine reads one down a payphone: its record.paragraph.word triples one at a
// time, then the words they land on, each cut out and pasted in, a link to the paragraph it came from. `r`: the record
// the words point to, offered once they are said; dialling its number opens it
interface Said { top: string, triples: Triple[], words: { w: string, to?: string, of: string }[], shown: number, r?: typeof records[number] }
const code = ref<Said | null>(null)
function hangUp() {
  callTimers.forEach(clearTimeout)
  callTimers.clear()
  reading.value = ''
  code.value = null
}
function speak(said: Omit<Said, 'shown'>) {
  const n = said.triples.length + said.words.length
  const fast = matchMedia('(prefers-reduced-motion: reduce)').matches
  code.value = {
    ...said,
    shown: fast ? n : 0,
  }
  if (!fast) {
    for (let i = 1; i <= n; i++)
      after(() => code.value && (code.value.shown = i), codeAt(i))
  }
}
// the triple being read, dots for the moment before the first
const triple = computed(() => {
  const c = code.value
  if (!c || !c.triples.length || c.shown > c.triples.length)
    return ''
  return c.shown
    ? tripleText([c.triples[c.shown - 1]])
    : '···'
})
const said = computed(() => code.value
  ? code.value.words.slice(0, Math.max(0, code.value.shown - code.value.triples.length))
  : [])
const offer = computed(() => code.value?.r && code.value.shown >= code.value.triples.length + code.value.words.length
  ? code.value.r
  : undefined)
async function readName() {
  const { words } = await import('virtual:codenames')
  if (!up.value || !words.length)
    return
  const name = codename(number.value, words)
  hangUp()
  speak({
    top: 'YOUR NAME',
    triples: name.map(x => x.t),
    words: name.map(x => codeWord(x.word, x.t, records)),
  })
}
// picked up: the sentence that points to today's record, then its number to dial (logics/bookcode.ts, as the desk's
// phone says it); answering is God mode for a day (logics/god.ts)
const today = computed(() => onThisDay(records))
async function answerCall() {
  import('~/logics/god').then(m => m.grantGod())
  const { calls } = await import('virtual:codenames')
  if (!up.value)
    return
  speak(bookCall(records, calls))
}
onUnmounted(hangUp)
function call(d: string) {
  if (!up.value || !/^\d+$/.test(d) || d === '0' || d === '4' || /(?:911|110)$/.test(d))
    return
  if (mine(d))
    return readName()
  if (d === '404') {
    found('phone-404')
    reading.value = 'NOT FOUND'
    return after(() => router.push('/dialled-404'), 900)
  }
  const r = dialled(records, d)
  if (!r) {
    reading.value = 'IRRELEVANT'
    return
  }
  found('phone-record')
  const words = cut(r.title)
  const fast = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  reading.value = recordNo(r.no)
  if (fast)
    return after(() => router.push(r.path), 1200)
  words.forEach((w, i) => after(() => reading.value = w, 600 + i * 340))
  after(() => router.push(r.path), 600 + words.length * 340 + 500)
}
watch(dialed, (d) => {
  hangUp()
  if (!d)
    return
  if (d.endsWith('#'))
    return call(d.slice(0, -1))
  after(() => call(d), 1500)
})

// while it rings, the display says one sentence cut out of the titles: each word from a record (hover for which;
// a click opens it). The first sentence whose every word is in some title; the newest record for each, none twice
const SENTENCES = [
  ['look', 'for', 'a', 'person'],
  ['a', 'whole', 'person'],
]
const borrowed = (() => {
  for (const words of SENTENCES) {
    const used = new Set<string>()
    const out = words.map((w) => {
      const r = records.find(x => !used.has(x.path) && new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, 'i').test(x.title))
        ?? records.find(x => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, 'i').test(x.title))
      if (r)
        used.add(r.path)
      return r && {
        w: w.toUpperCase(),
        r,
      }
    })
    if (out.every(Boolean))
      return out as { w: string, r: typeof records[number] }[]
  }
  return []
})()

// 0: the operator reads the first hint of the nearest anomaly not yet found
const route = useRoute()
const operator = ref('')
watch(dialed, async (d) => {
  operator.value = ''
  if (d !== '0')
    return
  found('phone-0')
  const { hintOf, nearest } = await import('~/logics/finds-list')
  const f = nearest(route.path)
  operator.value = f
    ? hintOf(f)
    : 'YOU HAVE FOUND EVERYTHING. I HAVE NOTHING LEFT TO TELL YOU.'
})
const state = computed(() => up.value
  ? 'OFF HOOK'
  : ringing.value
    ? 'CALLING'
    : 'ON HOOK')
const ring = computed(() => ringing.value && !up.value && !dialed.value)
// ringing, the top line says who calls, then about which record (short enough for the desk's phone at the line's size),
// two seconds each: the one written on this day in an earlier year, else the newest
const caller = computed(() => today.value ?? records[0])
let rangAt = 0
const calling = computed(() => !caller.value || Math.floor(Math.max(0, now.value.getTime() - rangAt) / 2000) % 2 === 0
  ? 'MACHINE CALLING'
  : `CALLER · ${recordNo(caller.value.no)}`)
let hush: (() => void) | undefined
watch(ring, (r) => {
  hush?.()
  hush = undefined
  rangAt = Date.now()
  if (r)
    hush = ringTone()
}, { immediate: true })
onUnmounted(() => hush?.())
function lift() {
  // answering clears the "INCOMING" line in the status bar too
  if (called.value && notice.value?.text.startsWith('INCOMING'))
    notice.value = null
  const answering = ring.value && !!caller.value
  called.value = false
  sfx(up.value ? 'hangup' : 'lift')
  up.value = !up.value
  dialed.value = ''
  hangUp()
  onHook.value = false
  if (answering)
    answerCall()
}
function press(k: string) {
  sfx(up.value ? 'dtmf' : 'key')
  if (!up.value) {
    onHook.value = true
    clearTimeout(hookT)
    hookT = setTimeout(() => (onHook.value = false), 1400)
    return
  }
  // nine: a whole Number
  dialed.value = (dialed.value + k).slice(-9)
}
const KEYS = '123456789*0#'
// with the phone focused, the keyboard's digits, * and # dial too
function onKey(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey || !KEYS.includes(e.key) || e.key.length !== 1)
    return
  e.preventDefault()
  press(e.key)
}

// the coiled cord, drawn from the lifted handset's mouthpiece down to the socket at the foot of the cradle
function coil(ax: number, ay: number, cx: number, cy: number, bx: number, by: number) {
  const at = (t: number) => [
    (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx,
    (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by,
    2 * (1 - t) * (cx - ax) + 2 * t * (bx - cx),
    2 * (1 - t) * (cy - ay) + 2 * t * (by - cy),
  ]
  let len = 0
  for (let i = 1; i <= 50; i++) {
    const [x0, y0] = at((i - 1) / 50)
    const [x1, y1] = at(i / 50)
    len += Math.hypot(x1 - x0, y1 - y0)
  }
  // one loop every 5px of cord, each drawn as a small circle carried along the curve
  const n = Math.round(len / 5) * 10
  const pts: string[] = []
  for (let i = 0; i <= n; i++) {
    const [x, y, dx, dy] = at(i / n)
    const l = Math.hypot(dx, dy) || 1
    const a = i / 10 * 2 * Math.PI
    const o = Math.sin(a) * 4
    const f = (Math.cos(a) - 1) * 3
    pts.push(`${(x - dy / l * o + dx / l * f).toFixed(1)},${(y + dx / l * o + dy / l * f).toFixed(1)}`)
  }
  return `M${pts.join('L')}`
}
// the handset fills the cradle, so where its mouthpiece ends up depends on the phone's height (taller on a phone or any
// touch screen, for 44px keys); on a phone it is lifted less far to the left, so it stays on the screen
const small = useMediaQuery('(max-width: 720px), (pointer: coarse)')
const size = computed(() => small.value
  ? [260, 372, 48]
  : [224, 296, 64])
const cord = computed(() => {
  const [, h, out] = size.value
  const half = (h - 36) / 2
  const mx = 38 + half * Math.sin(Math.PI / 10) - out
  const my = 18 + half + half * Math.cos(Math.PI / 10) - 26
  // it sags to the foot of the case and no further, so it stays clear of what sits under the phone
  return coil(mx, my, mx - 40, h + 20, 38, h - 16)
})
</script>

<template>
  <div class="booth">
    <div class="phone" :class="{ up, ring }" @keydown="onKey">
      <span class="cradle" aria-hidden="true">
        <i class="hook" /><i class="sock" />
      </span>
      <svg v-if="up" class="cord" :viewBox="`0 0 ${size[0]} ${size[1]}`" aria-hidden="true"><path :d="cord" /></svg>
      <button class="handset" :aria-pressed="up" :aria-label="up ? 'Hang up' : 'Pick up line 4'" :data-lock="up ? 'hang up' : 'pick up line 4'" @click="lift">
        <span class="ear" /><span class="grip" /><span class="mouth" />
      </button>

      <div class="face">
        <div class="lab">
          <span class="name">PSEUDOYU</span>
          <span class="led" :class="{ on: up, blink: ring }" />
        </div>
        <div class="bezel">
          <div class="lcd" aria-live="polite">
            <RouterLink v-if="offer" :to="offer.path" class="st calling offer" :aria-label="`Open ${recordNo(offer.no)}: ${offer.title}`" :data-lock="`open ${recordNo(offer.no)}`">
              DIAL {{ offer.no }}
            </RouterLink>
            <span v-else-if="code" class="st calling">{{ code.top }}</span>
            <span v-else-if="ring" class="st calling">{{ calling }}</span>
            <span v-else-if="replay && clockShown" class="st">{{ replay }}</span>
            <span v-else class="st"><span>LINE 4</span><span>{{ state }}</span></span>
            <span v-if="ring && borrowed.length" class="rd cut">
              <RouterLink
                v-for="b in borrowed" :key="b.w" :to="b.r.path" class="w" :aria-label="`${b.w}, cut from ${recordNo(b.r.no)}: ${b.r.title}`"
                :data-lock="`cut from ${recordNo(b.r.no)}`" @click="found('borrowed-words')"
              >{{ b.w }}</RouterLink>
            </span>
            <span v-else-if="triple" class="rd">{{ triple }}</span>
            <!-- the words said so far: the newest at the right, the first ones run off the left of a long sentence -->
            <span v-else-if="code" class="rd cut">
              <RouterLink
                v-for="(w, i) in said" :key="i" :to="w.to || '/'" class="w" :aria-label="`${w.w}, ${w.of}`" :data-lock="w.of.split(',')[0]"
              >{{ w.w }}</RouterLink>
            </span>
            <span v-else class="rd" :class="{ blink: ring }">{{ lcd }}</span>
          </div>
        </div>
        <div class="keys">
          <button v-for="k in KEYS" :key="k" class="key" :aria-label="`Dial ${k}`" @click="press(k)">
            {{ k }}
          </button>
        </div>
        <div class="lab foot">
          <span class="coin" aria-hidden="true" />
          <span class="name">LINE <i>4</i></span>
        </div>
      </div>
    </div>
    <p v-if="up && operator" class="op" aria-live="polite">
      OPERATOR · {{ operator }}
    </p>
    <div v-if="up && !listed" class="tbl call">
      <div class="tr head">
        <span>Line</span><span>Length</span>
      </div>
      <RouterLink class="tr" to="/chat#约个时间聊聊天" data-lock="cal.com · 10 min">
        <span>Chat</span><span class="u">10 min · free</span>
      </RouterLink>
      <RouterLink class="tr" to="/chat#预约咨询" data-lock="cal.com · 40 min">
        <span>Consulting</span><span class="u">40 min</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
/* the case is the CRT's: the hardware's plastic, one dark outline, a 2px bevel lit from the top-left */
.booth {
  --case-a: var(--plastic-a);
  --case-b: var(--plastic-b);
  --case-c: var(--plastic-c);
  --case-hi: var(--plastic-hi);
  --case-lo: var(--color-plastic-edge);
  --case-ink: var(--color-text-secondary);
  --w: 224px;
  --h: 296px;
  --key: 28px;
  width: var(--w);
}
.phone {
  position: relative;
  width: var(--w);
  height: var(--h);
  padding: 12px 12px 12px 76px;
  background: linear-gradient(170deg, var(--case-a), var(--case-b) 70%, var(--case-c));
  border: 1px solid var(--edge-k);
  box-shadow:
    inset 2px 2px var(--case-hi),
    inset -2px -2px var(--case-lo);
}
.face {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.lab {
  height: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
}
.lab.foot {
  margin-top: auto;
}
.name {
  font: 600 11px/1 var(--font-mono);
  letter-spacing: 0.2em;
  color: var(--case-ink);
  text-shadow: 0 1px var(--case-hi);
  white-space: nowrap;
}
.name i {
  font-style: normal;
  font-weight: 400;
}
.led {
  width: 8px;
  height: 8px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
}
.led.on,
.led.blink {
  background: var(--color-text);
}
/* the display: the CRT's bezel and navy glass in small, flat, no glow */
.bezel {
  padding: 4px;
  background: linear-gradient(var(--color-primary-a), var(--color-title));
  border: 1px solid var(--color-primary-edge);
  box-shadow: var(--primary-raise);
}
.lcd {
  height: 44px;
  padding: 4px 8px 5px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: var(--color-term);
  border: 1px solid var(--color-term-edge);
  font-family: var(--font-mono);
  color: var(--color-term-text);
  overflow: hidden;
}
.st {
  display: flex;
  justify-content: space-between;
  font: 500 10px/12px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-term-dim);
}
/* at most 15 letters: what the desk's phone (106px) holds at the line's size */
.st.calling {
  color: var(--color-term-text);
  white-space: nowrap;
}
/* the offer to open the caller's record, over both lines: the display's one thing to press */
.offer {
  justify-content: flex-start;
  color: var(--color-term-accent);
  text-decoration: none;
}
.offer:hover,
.offer:focus-visible {
  outline: none;
  text-decoration: underline;
}
.rd {
  font: 500 15px/20px var(--font-mono);
  letter-spacing: 0.06em;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
}
/* the sentence it calls with: each word cut out of a title and pasted in its own box */
.rd.cut {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 2px;
}
.w {
  padding: 0 1px;
  font: 600 10px/13px var(--font-mono);
  letter-spacing: 0;
  color: var(--color-term);
  background: var(--color-term-text);
  text-decoration: none;
}
.w:nth-child(even) {
  transform: translateY(1px);
}
.w:hover,
.w:focus-visible {
  outline: none;
  background: var(--color-term-accent);
  color: var(--color-on-sel);
}
.blink {
  animation: blink 1s steps(1) infinite;
}
/* the keypad: the theme's button, square digits */
.keys {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.key {
  height: var(--key);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font: 500 13px/1 var(--font-mono);
  color: var(--color-text);
  background-color: var(--color-face);
  background-image: linear-gradient(var(--face-a), var(--face-b));
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
  cursor: pointer;
}
.key:hover {
  background-image: linear-gradient(var(--face-hover-a), var(--face-hover-b));
}
.key:active {
  background-image: none;
  background-color: var(--face-press);
  box-shadow: var(--press);
}
.coin {
  width: 30px;
  height: 6px;
  background: var(--color-title);
  border: 1px solid;
  border-color: var(--well-edge);
}
/* the cradle is a well in the case; the handset is black plastic and rests in it */
.cradle {
  position: absolute;
  left: 12px;
  top: 12px;
  bottom: 12px;
  width: 52px;
  background: var(--color-fill);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
.hook {
  position: absolute;
  left: 13px;
  top: 3px;
  width: 24px;
  height: 4px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
  transition: height 120ms;
}
.up .hook {
  height: 9px;
  background: linear-gradient(var(--face-a), var(--face-b));
  box-shadow: var(--raise);
}
.sock {
  position: absolute;
  left: 19px;
  bottom: 4px;
  width: 12px;
  height: 8px;
  background: var(--color-title);
  border: 1px solid;
  border-color: var(--well-edge);
}
.handset {
  position: absolute;
  left: 15px;
  top: 18px;
  bottom: 18px;
  z-index: 3;
  width: 46px;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: none;
  border: 0;
  cursor: pointer;
  transition: transform 160ms var(--ease-mark, ease-out);
}
.handset > span {
  display: block;
  background: linear-gradient(90deg, var(--color-primary-a), var(--color-primary-b));
  border: 1px solid var(--color-primary-edge);
  box-shadow: var(--primary-raise);
}
.ear,
.mouth {
  position: relative;
  z-index: 1;
  width: 46px;
  height: 44px;
}
.grip {
  width: 26px;
  flex: 1;
  margin: -1px 0;
}
/* speaker and microphone slots */
.ear::after,
.mouth::after {
  content: '';
  position: absolute;
  left: 11px;
  right: 11px;
  top: 14px;
  height: 13px;
  background: repeating-linear-gradient(180deg, var(--desk) 0 1px, transparent 1px 4px);
  opacity: 0.8;
}
/* at night the handset is a raised face with a line round it, not a hole in the cradle */
html.dark .handset > span {
  background: linear-gradient(90deg, var(--face-a), var(--face-b));
  border-color: var(--edge-k);
  box-shadow: inset 1px 1px var(--edge-hi);
}
html.dark :is(.ear, .mouth)::after {
  background: repeating-linear-gradient(180deg, var(--edge-k) 0 1px, transparent 1px 4px);
  opacity: 1;
}
.up .handset {
  transform: translate(-64px, -26px) rotate(-18deg);
  filter: drop-shadow(3px 3px 0 var(--edge-k));
}
/* four rings, then it waits */
.ring .handset {
  animation: ring 1.6s 4;
}
@keyframes ring {
  0%,
  55%,
  100% {
    transform: none;
  }
  60%,
  70%,
  80% {
    transform: rotate(-2deg);
  }
  65%,
  75%,
  85% {
    transform: rotate(2deg);
  }
}
.cord {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.cord path {
  fill: none;
  stroke: var(--color-primary-b);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.call {
  margin-top: 14px;
}
.op {
  margin-top: 14px;
  padding: 6px 8px;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.04em;
  color: var(--color-term-text);
  background: var(--color-term);
  border: 1px solid var(--color-term-edge);
}
.call .tr {
  grid-template-columns: 1fr auto;
}
.call .u {
  font: 400 12px/20px var(--font-mono);
  color: var(--color-text-muted);
}
.call a.tr:hover .u {
  color: inherit;
}
@media (max-width: 720px), (pointer: coarse) {
  .booth {
    --w: 260px;
    --h: 372px;
    --key: 44px;
  }
  .call .tr {
    min-height: 48px;
  }
  .up .handset {
    transform: translate(-48px, -26px) rotate(-18deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .blink,
  .ring .handset {
    animation: none;
  }
  .handset,
  .hook {
    transition: none;
  }
}
</style>
