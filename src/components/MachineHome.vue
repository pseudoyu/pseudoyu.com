<script setup lang="ts">
import { later } from '~/logics/later'
import { analysis, machineRecords, recordNo, reducedMotion } from '~/logics/machine'
import { useNow } from '~/logics/now'
import photos from '../../photos/data'

// out of the first script: the CRT comes as soon as the page is up, the rest once the page is idle, each in a box its
// size until then (the sizes are in the styles). The DOM objects only show where the desk cannot run
const MachineCrt = later(() => import('./MachineCrt.vue'), { box: 'crt-box', when: 'now' })
const AdminWatch = later(() => import('./AdminWatch.vue'), { box: 'watch-box' })
const TraceMap = later(() => import('./TraceMap.vue'), { box: 'trace-box' })
const ReceiptPrinter = later(() => import('./ReceiptPrinter.vue'), { box: 'box-printer' })
const PhoneBooth = later(() => import('./PhoneBooth.vue'), { box: 'box-booth' })
const HouseBlueprint = later(() => import('./HouseBlueprint.vue'), { box: 'box-bp' })
const PhotoPrints = later(() => import('./PhotoPrints.vue'), { box: 'box-prints' })
const TapeShelf = later(() => import('./TapeShelf.vue'), { box: 'box-tapes' })
const YearRecord = later(() => import('./YearRecord.vue'), { box: 'year-box' })

// The home page, laid out like the theme site's: a hero (the admin, one sentence, where he has lived) with the CRT,
// then grooved sections. The first is a desk where the sections of the site are things to play with
const router = useRouter()
const records = machineRecords(router.getRoutes())
const blogs = records.filter(r => r.type.split('+').includes('blog'))

// what pseudoyu is doing, each with one word the Machine corrects (struck through a beat after it shows, then the right
// word decodes in its place); a click shows the next one
const FIXED: (readonly [string, string, string])[] = [
  ['talking to', 'humans', 'agents'],
  ['sleeping', '8h', '4h'],
  ['reading', 'docs', 'diffs'],
  ['posting', 'weekly', 'daily'],
  ['reviewing', 'few', 'RSSHub PRs'],
]
// and, once the live state is in (never in the prerendered page), what the admin is doing right now, after the fixed
// ones so the one showing never changes under you. One that would run longer than the longest fixed one is left out:
// the line's box is measured on those
const longest = Math.max(...FIXED.map(f => f.join(' ').length))
const fact = ref<HTMLElement>()
const { now } = useNow(fact)
const facts = computed(() => {
  const n = now.value
  const live: [string, string, string][] = []
  if (n?.agents && n.agents.n > 1)
    live.push(['running', 'one', `${n.agents.n} agents`])
  if (n?.song?.title)
    live.push(['playing', 'jazz', n.song.title])
  if (n?.playlists?.likes?.total)
    live.push(['keeping', 'a few', `${n.playlists.likes.total} songs`])
  return [
    ...FIXED,
    ...live.filter(f => f.join(' ').length <= longest),
  ]
})
const at = ref(0)
// a live one can drop out (the agents stop) while it shows: the count wraps
const cur = computed(() => facts.value[at.value % facts.value.length])
const struck = ref(false)
// the right word comes in as the Machine's text does, unknown glyphs settling left to right into letters; until then
// the word holds its place unseen, so the full stop never moves
const decoding = ref(false)
const shown = ref('')
const GLYPHS = '#%&/<>=+*01'
let strikeAt: ReturnType<typeof setTimeout> | undefined
let decodeAt: ReturnType<typeof setInterval> | undefined
function decode() {
  const word = cur.value[2]
  let i = 0
  decodeAt = setInterval(() => {
    const k = Math.floor(word.length * ++i / 12)
    shown.value = word.slice(0, k) + [
      ...word.slice(k),
    ].map(c => c === ' '
      ? ' '
      : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join('')
    if (i >= 12) {
      clearInterval(decodeAt)
      decoding.value = false
    }
  }, 34)
}
function strike(delay: number, then?: () => void) {
  clearTimeout(strikeAt)
  clearInterval(decodeAt)
  struck.value = reducedMotion()
  decoding.value = !struck.value && !!then
  shown.value = ''
  if (!struck.value) {
    strikeAt = setTimeout(() => {
      struck.value = true
      if (then)
        strikeAt = setTimeout(then, 420)
    }, delay)
  }
}
// the first fact's enter is the page's own (it is there in the prerendered page); each next one wipes in
const turned = ref(false)
function nextFact() {
  at.value = (at.value % facts.value.length + 1) % facts.value.length
  turned.value = true
  strike(380, decode)
}
onMounted(() => strike(900))
onBeforeUnmount(() => {
  clearTimeout(strikeAt)
  clearInterval(decodeAt)
})
// it moves on by itself every few seconds, but only while the line is on screen, the tab is seen and nobody is
// pointing at it; reduced motion keeps the first one
const seen = useElementVisibility(fact)
const tab = useDocumentVisibility()
const held = ref(false)
useIntervalFn(() => {
  if (seen.value && tab.value === 'visible' && !held.value && !reducedMotion())
    nextFact()
}, 5200)
const stats = analysis(records)
// the desk's objects that each open a section, the five bays below
const OBJECTS = 5
</script>

<template>
  <div class="home">
    <section class="hero">
      <div class="who">
        <div class="lbl">
          Admin · pseudoyu
        </div>
        <!-- the place comes first and the rotating fact last, on a line of its own (CSS), so a longer or shorter fact
             moves nothing. Its words and the full stop are new with each fact (keyed), so nothing on the page counts as
             moved; the button stays, and keeps the focus -->
        <h1 class="nmv">
          pseudoyu, in <span class="u" data-lock="source: /#whoami">Asakusa, Tokyo</span>, is
          <button
            ref="fact" class="u" :data-lock="`activity ${at % facts.length + 1}/${facts.length} · click for another`" :aria-label="`${cur[0]} ${cur[2]}`"
            @click="nextFact" @pointerenter="held = true" @pointerleave="held = false" @focus="held = true" @blur="held = false"
          >
            <span :key="at" class="said" :class="{ in: turned }">{{ cur[0] }} <s class="x" :class="{ on: struck }" aria-hidden="true">{{ cur[1] }}</s> <span class="fix" :class="{ dec: decoding }">{{ cur[2] }}<span v-if="decoding" class="scr" aria-hidden="true">{{ shown }}</span></span></span><span :key="at">.</span>
          </button>
        </h1>
        <p class="lead nmv">
          Writing here since {{ stats.first.slice(0, 4) }}: posts, notes, a Daily feed and photos.
        </p>
        <!-- its view: the hero is the file it keeps on the admin; nothing about work, the city and no closer -->
        <div class="card mv-only">
          <div class="ph face">
            <img src="/avatar.webp" alt="" class="no-preview">
            <span class="bx y" style="inset: -6px"><b>ADMIN</b></span>
          </div>
          <dl>
            <dt>Class</dt><dd>ADMIN</dd>
            <dt>Location</dt><dd>ASAKUSA, TOKYO</dd>
            <dt>Records</dt><dd>{{ stats.total }} · FIRST {{ stats.first }}</dd>
            <dt>Longest silence</dt><dd>{{ stats.gap }} DAYS · {{ stats.gapAt }}</dd>
            <template v-if="stats.sinceWeekly != null">
              <dt>Last weekly</dt><dd>{{ stats.sinceWeekly }} DAYS AGO</dd>
            </template>
          </dl>
        </div>
        <TraceMap />
      </div>
      <div class="obj">
        <MachineCrt :h="290" />
      </div>
    </section>

    <section class="sect shelf">
      <div class="lbl">
        On the desk
      </div>
      <h2>OBJECTS ON THE ADMIN'S DESK · {{ OBJECTS }}</h2>
      <p class="lead">
        Feed the printer, pick up line 4, walk the house, shuffle the prints, play a tape, switch on the lamp.
      </p>
      <DeskScene>
        <div class="bays">
          <div class="bay">
            <div class="obj">
              <ReceiptPrinter :n="2" />
            </div>
            <RouterLink class="plate" to="/daily" data-lock="/daily">
              Daily <i>feed · tear</i>
            </RouterLink>
            <span class="an mv-only">Intercepts · times in JST</span>
          </div>
          <div class="bay phone">
            <div class="obj">
              <PhoneBooth />
            </div>
            <RouterLink class="plate" to="/chat" data-lock="/chat">
              Chat <i>pick up line 4</i>
            </RouterLink>
            <span class="an mv-only">Line 4 · rings when you go quiet here</span>
          </div>
          <div class="bay">
            <div class="obj bp-w">
              <HouseBlueprint />
            </div>
            <RouterLink class="plate" to="/house" data-lock="/house">
              House <i><span class="fine">click</span><span class="tap">tap</span> a room</i>
            </RouterLink>
            <span class="an mv-only">6 cameras · walks on request</span>
          </div>
          <div class="bay">
            <div class="obj">
              <PhotoPrints />
            </div>
            <RouterLink class="plate" to="/photos" data-lock="/photos">
              Photos <i>{{ photos.length }} · <span class="fine">click</span><span class="tap">tap</span> to shuffle</i>
            </RouterLink>
            <span class="an mv-only">{{ photos.length }} prints · shot by admin</span>
          </div>
          <div class="bay tapes-bay">
            <div class="obj">
              <TapeShelf />
            </div>
            <RouterLink class="plate" to="/talks" data-lock="/talks">
              Talks <i>pick a tape</i>
            </RouterLink>
            <span class="an mv-only">Talks · public record</span>
          </div>
        </div>
      </DeskScene>
    </section>

    <AdminWatch />

    <section class="sect">
      <div>
        <div class="lbl">
          Records
        </div>
        <div class="hd">
          <h2>Latest posts</h2>
          <RouterLink class="a" to="/posts">
            All {{ blogs.length }}
          </RouterLink>
        </div>
        <div class="tbl posts">
          <div class="tr head">
            <span>No.</span><span>Date</span><span>Title</span><span class="u">Read</span>
          </div>
          <RouterLink v-for="p in blogs.slice(0, 8)" :key="p.path" :to="p.path" class="tr" :data-lock="recordNo(p.no)">
            <span class="no">{{ recordNo(p.no) }}</span><time>{{ p.date.slice(0, 10) }}</time><span class="t ell">{{ p.title }}</span><span class="u">{{ p.duration }}</span>
          </RouterLink>
        </div>
      </div>
    </section>

    <section id="whoami" class="sect whoami">
      <div class="lbl">
        Whoami
      </div>
      <WhoamiFile>
        <slot />
        <template #support>
          <slot name="support" />
        </template>
      </WhoamiFile>
      <YearRecord />
    </section>
  </div>
</template>

<style scoped>
.hero h1 {
  color: var(--color-text);
  /* the line changes every few seconds; its box holds the tallest so nothing under it moves */
  min-height: 2lh;
}
/* the sentence's lines with its longest fact, measured every 2px over all five (the type scales with the width, so
   the steps are exact): no line short, none held empty */
@media (width < 433px) {
  .hero h1 {
    min-height: 3lh;
  }
}
@media (width < 391px) {
  .hero h1 {
    min-height: 4lh;
  }
}
.hero h1 .u {
  padding: 0;
  font: inherit;
  /* a fact on a line of its own sits at the left, as the words round it do */
  text-align: inherit;
  color: inherit;
  background: none;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-decoration-color: var(--edge-lo);
  text-underline-offset: 0.14em;
  text-decoration-skip-ink: auto;
  cursor: pointer;
  transition: background-color 120ms;
}
/* the fact: a box of its own from the start of a line, only as wide as its words, so a short one never rides up beside
   "is" and a long one never drops; the line goes under its words, not the full stop */
.hero h1 button.u {
  display: block;
  width: fit-content;
  text-decoration: none;
}
.hero h1 .said {
  text-decoration: underline 2px var(--edge-lo);
}
/* a finger taps: the plates say so on a touch screen, by CSS so the page the server rendered is the same */
.plate .tap {
  display: none;
}
@media (pointer: coarse) {
  .plate .tap {
    display: inline;
  }
  .plate .fine {
    display: none;
  }
}
/* a finger's height: on a phone a fact's line is 32px, so the button reaches 6px past it each way, over the margins */
@media (pointer: coarse) {
  .hero h1 button.u {
    position: relative;
  }
  .hero h1 button.u::after {
    content: '';
    position: absolute;
    inset: -6px 0;
  }
}
/* the word it takes back, as the Machine corrects a record: its yellow frame snaps onto the word, a heavy bar is struck
   through in steps, the frame lets go and the word stays struck and dim. A box of its own (inline-block), so the
   frame and the bar are drawn round the word and never on the next line where the sentence breaks after it */
.hero h1 .x {
  position: relative;
  display: inline-block;
  text-decoration: none;
  transition: color 120ms 300ms;
}
.hero h1 .x::before {
  content: '';
  position: absolute;
  inset: -0.04em -0.1em;
  border: 2px solid var(--mark);
  opacity: 0;
  pointer-events: none;
}
.hero h1 .x.on::before {
  animation: x-lock 620ms steps(1) both;
}
@keyframes x-lock {
  0% {
    opacity: 1;
    inset: -0.22em -0.3em;
  }
  18% {
    inset: -0.04em -0.1em;
  }
  72% {
    opacity: 1;
  }
  73%,
  100% {
    opacity: 0;
  }
}
.hero h1 .x::after {
  content: '';
  position: absolute;
  left: -0.06em;
  right: -0.06em;
  top: 50%;
  height: 0.13em;
  margin-top: -0.04em;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 220ms steps(5, end) 110ms;
}
.hero h1 .x.on {
  color: var(--color-text-muted);
}
.hero h1 .x.on::after {
  transform: scaleX(1);
}
/* the right word, held in place unseen while the glyphs settle over it: a box of its own too, so they sit on it
   whole; the sentence's underline does not reach into such a box, so it draws its own */
.hero h1 .fix {
  position: relative;
  display: inline-block;
  text-decoration: underline 2px var(--edge-lo);
}
.hero h1 .fix.dec {
  color: transparent;
}
/* the glyphs run wider than the letters they stand for: on the word's one line, cut at its edges, never wrapped onto
   the line under it */
.hero h1 .scr {
  position: absolute;
  inset: 0;
  overflow-x: clip;
  white-space: nowrap;
  color: var(--color-text);
}
/* each next fact cuts in as a feed does, with one flicker (by opacity: a clip on a fact that wraps would cut its second
   line, which an inline box's clip does not reach) */
.hero h1 .said.in {
  animation: said-in 240ms steps(1);
}
@keyframes said-in {
  0% {
    opacity: 0;
  }
  30% {
    opacity: 1;
  }
  50% {
    opacity: 0.2;
  }
  65%,
  100% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hero h1 .x,
  .hero h1 .x::after {
    transition: none;
  }
  .hero h1 .x.on::before,
  .hero h1 .said.in {
    animation: none;
  }
}
.hero h1 .u:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.hero .lead {
  font: var(--type-body);
}
/* the left column on one 8px rhythm (label 16, h1 at 8 under it in 44px lines, the lead 16 under that in 24s, the
   trace 24 under the lead); beside the monitor it takes the monitor's height and the trace the rest of it, so the
   trace's corner marks end on the monitor's own bottom edge */
.hero h1 {
  margin-top: 8px;
}
.who > :is(.trace, .trace-box) {
  margin-top: 24px;
}
@media (min-width: 921px) {
  .who {
    align-self: stretch;
    display: flex;
    flex-direction: column;
  }
  .who > :is(.trace, .trace-box) {
    flex: 1;
  }
}
/* the boxes that hold the late parts' places: each the size the part comes in at (the CRT's set has one height per
   breakpoint, the objects a fixed size each), so nothing moves when it does */
.crt-box {
  height: 527px;
}
/* the trace's: its least height, the map's at every width (TraceMap.vue) */
.trace-box {
  min-height: 176px;
}
.watch-box {
  height: 683px;
}
.box-printer {
  width: 230px;
  height: 263px;
}
.box-booth {
  width: 224px;
  height: 296px;
}
.box-bp {
  width: 244px;
  height: 381.5px;
}
.box-prints {
  width: 262px;
  height: 210px;
}
.box-tapes {
  width: 210px;
  height: 321px;
}
/* the pattern of life under the file, its box its height at each width (YearRecord.vue) */
.year-box,
.whoami > .yr {
  margin-top: 24px;
}
.year-box {
  height: 640px;
}
@media (width < 1100px) {
  .year-box {
    height: 686px;
  }
}
@media (width <= 720px) {
  .year-box {
    height: 832px;
  }
}
@media (pointer: coarse) {
  .year-box {
    height: 688px;
  }
}
@media (pointer: coarse) and (720px < width < 1100px) {
  .year-box {
    height: 734px;
  }
}
@media (pointer: coarse) and (width <= 720px) {
  .year-box {
    height: 832px;
  }
}
@media (max-width: 1100px) {
  .watch-box {
    height: 917px;
  }
}
@media (max-width: 720px) {
  .watch-box {
    height: 1445px;
  }
  .box-tapes {
    height: 459px;
  }
}
/* the printer's and the phone's touch sizes (ReceiptPrinter.vue, PhoneBooth.vue) */
@media (max-width: 720px), (pointer: coarse) {
  .box-printer {
    height: 283px;
  }
  .box-booth {
    width: 260px;
    height: 372px;
  }
}
@media (max-width: 640px) {
  .crt-box {
    height: 495px;
  }
}
html.mv .nmv {
  display: none;
}
/* the admin's card: its own screen, the terminal's navy, the one yellow box (someone who knows about the Machine) round
   the admin */
.card {
  margin-top: 16px;
  max-width: 520px;
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: 18px;
  padding: 16px;
  background: var(--color-term);
  color: var(--color-term-text);
  border: 1px solid var(--edge-k);
  box-shadow: inset 0 0 0 1px var(--color-term-edge);
}
.card .face {
  width: 104px;
  height: 104px;
  /* the ADMIN label sits above the box, outside the print */
  margin-top: 24px;
  overflow: visible;
  border-color: var(--color-term-edge);
}
/* each label over its value: beside it, LONGEST SILENCE left the values 65px at 1440 and they broke mid-date */
.card dl {
  margin: 0;
  font: 500 12px/18px var(--font-mono);
  letter-spacing: 0.06em;
}
.card dt {
  color: var(--color-term-dim);
  text-transform: uppercase;
  font-size: 10px;
  line-height: 14px;
  letter-spacing: 0.1em;
}
.card dt:not(:first-child) {
  margin-top: 6px;
}
.card dd {
  margin: 0;
  white-space: nowrap;
}
/* one line under each object: what it means to the machine */
.an {
  display: block;
  width: fit-content;
  padding: 0 6px;
  font: 500 10px/16px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  background: var(--color-title);
  color: var(--color-title-text);
}
/* the desk: three objects, then two set between them, like bricks; in a row the plates sit level */
.bays {
  margin-top: 32px;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  max-width: 1064px;
  gap: 64px 24px;
}
.bay {
  grid-column: span 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
}
.bay:nth-child(4) {
  grid-column: 2 / span 2;
}
/* its line hangs under the plate and moves nothing */
.bay {
  position: relative;
}
.bay .an {
  position: absolute;
  top: calc(100% + 8px);
}
.bay .plate {
  margin-top: auto;
}
.bay.phone .obj {
  padding-left: 32px;
}
.bp-w {
  width: 244px;
}
/* on the desk the tapes stand in a stack, the deck under them */
.tapes-bay .obj {
  width: 210px;
}
.hd {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}
.hd .a {
  font: var(--type-data);
}
/* a finger's height for ALL, over the margins, so the heading's line does not move */
@media (max-width: 720px), (pointer: coarse) {
  .hd .a {
    display: inline-block;
    padding: 12px 0;
    margin: -12px 0;
  }
}
.posts .tr {
  grid-template-columns: 56px 84px minmax(0, 1fr) 48px;
}
.ell {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* the set takes most of the first screen (its glass 640px wide at 1440); the title keeps a reading column */
@media (min-width: 1101px) {
  .hero {
    grid-template-columns: minmax(320px, 1fr) minmax(0, 704px);
    gap: 40px;
  }
  /* in the narrower column the sentence takes four lines at most, five where the column is narrowest; the box holds
     them so nothing under it moves */
  .hero h1 {
    min-height: 4lh;
  }
}
@media (min-width: 1101px) and (width < 1159px) {
  .hero h1 {
    min-height: 5lh;
  }
}
/* 921 to 1100: still beside it, in two parts to three, so the set is up on the first screen with no empty column
   beside it (its panel fits from 480px; it is as tall at any width, so its box holds it). Under that the set takes the
   full width under the sentence */
@media (min-width: 921px) and (max-width: 1100px) {
  .hero {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: 32px;
  }
  /* measured as above: four lines, five where the column is narrowest */
  .hero h1 {
    min-height: 4lh;
  }
}
@media (min-width: 921px) and (width < 945px) {
  .hero h1 {
    min-height: 5lh;
  }
}
@media (max-width: 1100px) {
  .bays {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .bay,
  .bay:nth-child(4) {
    grid-column: auto;
  }
  .tapes-bay {
    grid-column: span 2;
  }
}
@media (max-width: 720px) {
  .hero h1 .u {
    text-underline-offset: 4px;
  }
  .card {
    grid-template-columns: 72px minmax(0, 1fr);
    gap: 14px;
    padding: 12px;
  }
  .card .face {
    width: 72px;
    height: 88px;
  }
  .bays {
    grid-template-columns: minmax(0, 1fr);
    gap: 48px;
  }
  .tapes-bay {
    grid-column: auto;
  }
  .bay .plate {
    height: 44px;
  }
  /* a post is a two-line row: the title, then its number, date and length */
  .posts .tr.head {
    display: none;
  }
  .posts .tr {
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0 12px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .posts .tr .t {
    grid-row: 1;
    grid-column: 1 / span 2;
  }
  .posts .tr .no {
    grid-row: 2;
    grid-column: 1;
  }
  .posts .tr time {
    grid-row: 2;
    grid-column: 2;
  }
  .posts .tr .u {
    grid-row: 1 / span 2;
    grid-column: 3;
  }
}
</style>
