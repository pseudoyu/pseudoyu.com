<script setup lang="ts">
import { openFile } from '~/logics/finds'
import { later } from '~/logics/later'
import { god, iconFor, machineRecords, machineView, notice, paletteOpen, samaritanOn, SECTIONS, useVisitor } from '~/logics/machine'
import { soundOn } from '~/logics/sound-on'
import { machineDay, uptime } from '~/logics/uptime'

// The desk's own black strip (the theme's .bar): where you are, who you are to it, and the look (Asakusa's sky)
defineProps<{ read?: number }>()
const route = useRoute()
const { no, cls, tag } = useVisitor()

// a section is current on its own pages and on the pages it holds: Blog has notes, talks and every article; About (the
// whoami on home) the pages its card lists that have no tab of their own (friends, chat)
const UNDER: Record<string, RegExp> = {
  '/posts': /^\/(?:zh|notes|talks)(?:\/|$)/,
  '/#whoami': /^\/(?:friends|chat)(?:\/|$)/,
}
function on(to: string) {
  return route.path === to || route.path + route.hash === to || route.path.startsWith(`${to}/`) || !!UNDER[to]?.test(route.path)
}
function current(to: string) {
  return route.path === to || route.path + route.hash === to
    ? 'page'
    : on(to)
      ? 'true'
      : undefined
}

function openPalette() {
  paletteOpen.value = true
}

// the Machine's day: days since the first record, counted in Tokyo once the page is here (the build's day would go stale)
const records = machineRecords(useRouter().getRoutes())
const mounted = useMounted()
const up = computed(() => mounted.value
  ? machineDay(uptime(records).days)
  : 'DAY ·,···')

// god mode for the day line 4 gave it (god.ts, its own chunk once the page is up): the cell counts down each second
// while it holds and is gone after; a tap does what holding G does
const G = shallowRef<typeof import('~/logics/god')>()
onMounted(() => import('~/logics/god').then(m => G.value = m))
const left = ref(0)
const godOn = ref(false)
function toggleGod(on = !document.documentElement.classList.contains('god')) {
  godOn.value = on
  god(on)
}
let tick: ReturnType<typeof setInterval> | undefined
function count() {
  left.value = G.value?.godLeft(G.value.godUntil.value) ?? 0
  if (!left.value) {
    clearInterval(tick)
    tick = undefined
    if (godOn.value)
      toggleGod(false)
  }
}
watch(() => G.value?.godUntil.value, () => {
  count()
  if (left.value && !tick)
    tick = setInterval(count, 1000)
})
onBeforeUnmount(() => clearInterval(tick))
// held by a tap rather than a key, the labels stay up: they are put up again once the page settles after a scroll, a
// resize (a phone unfolding) or a new page, so none is left where its link was. Letting go of G ends it too
const relabel = useDebounceFn(() => {
  if (!godOn.value)
    return
  if (document.documentElement.classList.contains('god'))
    god(true)
  else
    godOn.value = false
}, 200)
useEventListener('resize', relabel, { passive: true })
useEventListener('scroll', relabel, { passive: true })
watch(() => route.path, () => setTimeout(relabel, 400))

// the phone's Menu closes once a link in it is followed
const menu = ref<HTMLDetailsElement>()
watch(() => route.path, () => menu.value?.removeAttribute('open'))
// and as any menu does on a tap outside it, or on Esc, which gives the keyboard back to Menu
function shut(focus = false) {
  if (!menu.value?.open)
    return
  menu.value.removeAttribute('open')
  if (focus)
    menu.value.querySelector('summary')?.focus()
}
onClickOutside(menu, () => shut())
// the admin's cell and its live feed stay out of the first script
const AdminLamp = defineAsyncComponent(() => import('./AdminLamp.vue'))
// so do the anomaly notice and its list of names
const FindNotice = later(() => import('./FindNotice.vue'))
// the anomaly tag hangs under the notice line, moved there and not pushed, so a line said while it shows moves nothing
const nl = ref()
const { height: nlH } = useElementSize(nl, undefined, { box: 'border-box' })
</script>

<template>
  <header class="bar" print:hidden>
    <RouterLink class="brand" to="/" title="pseudoyu.com" data-lock="">
      <i aria-hidden="true" />
      <span v-if="samaritanOn">SAMARITAN</span>
      <span v-else-if="machineView" class="mvb"><span class="mvl">THE MACHINE'S </span>VIEW<span class="watch"> · WATCHING PSEUDOYU</span></span>
      <span v-else>PSEUDOYU</span>
    </RouterLink>
    <nav class="navs" aria-label="Sections">
      <RouterLink v-for="[name, to] in SECTIONS" :key="to" :to="to" class="nav" :class="{ on: on(to) }" :aria-current="current(to)">
        {{ name }}
      </RouterLink>
    </nav>
    <span class="grow" />
    <!-- under the strip, over the page (never pushing it): the notice line, full width so any notice reads whole at
         any width, and the anomaly tag hanging under its right end -->
    <div class="under" :style="{ '--nl': `${nlH}px` }">
      <span class="nl-live" aria-live="polite">
        <Transition name="nl">
          <component
            :is="notice.to ? 'RouterLink' : 'span'"
            v-if="notice"
            ref="nl"
            :key="notice.key"
            class="nl"
            :class="{ call: notice.to, threat: samaritanOn }"
            :to="notice.to"
          >
            <i aria-hidden="true" />{{ notice.text }}
          </component>
        </Transition>
      </span>
      <FindNotice />
    </div>
    <!-- god mode comes once the page runs: first of the cells, so it takes only the empty run beside the nav and moves
         none of them -->
    <button v-if="left" class="cell godc" :aria-pressed="godOn" :aria-label="`God mode, ${G!.godClock(left)} left`" title="God mode, from answering line 4: tap to see where every link goes" @click="toggleGod()">
      <span class="long">God mode </span><b>{{ G!.godClock(left) }}</b>
    </button>
    <!-- in its view the record's own tracker (P(FINISH), text seen) stands in for this, so the two never sit side by side -->
    <span v-if="read !== undefined && !machineView" class="cell read" title="How far down this page you are">Read <b>{{ read }}%</b></span>
    <span class="cell up" title="Days since the first record, R-001"><b>{{ up }}</b></span>
    <span class="admin-slot"><AdminLamp /></span>
    <button class="cell wide" title="Your file" @click="openFile">
      Visitor <b class="vn">{{ no }}</b> · <span class="vc" :title="cls">{{ tag }}</span>
    </button>
    <button class="cell pal" title="Search and commands (⌘K, Ctrl+K)" @click="openPalette">
      <span class="k"><span class="mac">⌘K</span><span class="pc">CTRL K</span></span> <b>&gt;#</b>
    </button>
    <button class="cell" :aria-pressed="soundOn" title="Sound: a blip when the frame locks, line 4's ring" @click="soundOn = !soundOn">
      Sound <b>{{ soundOn ? 'ON' : 'OFF' }}</b>
    </button>
    <SkyDial />
    <details ref="menu" class="menu" @keydown.esc="shut(true)">
      <summary>Menu</summary>
      <nav class="menu-items" aria-label="Sections">
        <RouterLink v-for="[name, to] in SECTIONS" :key="to" :to="to" class="nav" :class="{ on: on(to) }" :aria-current="current(to)">
          <img class="ico" :src="iconFor(to)" alt="" width="16" height="16">{{ name }}
        </RouterLink>
        <!-- a phone's strip has no room for god mode's cell: it waits here, and the menu closes on the tap -->
        <button v-if="left" class="nav godm" :aria-pressed="godOn" @click="menu?.removeAttribute('open'); toggleGod()">
          God mode <b>{{ G!.godClock(left) }}</b>
        </button>
      </nav>
    </details>
  </header>
</template>

<style scoped>
.under {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  pointer-events: none;
}
.nl-live {
  display: contents;
}
/* the strip carried on one line down: its dark, the text whole (it wraps rather than cut), a plain square for the mark
   (no one the Machine knows, so not yellow), red only while Samaritan holds the site */
.nl {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 24px;
  padding: 4px 12px;
  font: 600 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  background: var(--bar-bg);
  color: var(--bar-text);
  box-shadow:
    inset 0 -1px var(--bar-line),
    0 3px 0 rgba(0, 0, 0, 0.25);
  overflow-wrap: anywhere;
  pointer-events: auto;
}
.nl i {
  flex: none;
  width: 6px;
  height: 6px;
  margin-top: 5px;
  background: var(--bar-text);
}
.nl.threat i {
  background: var(--color-danger);
}
/* a call (line 4) is a way in: the mark rings */
.nl.call i {
  animation: ring 1.2s steps(1) infinite;
}
@keyframes ring {
  50% {
    opacity: 0;
  }
}
a.nl:hover {
  color: var(--bar-text);
  text-decoration: underline;
}
.under :deep(.find) {
  top: 0;
  transform: translateY(var(--nl));
  transition: transform 120ms var(--ease-mark);
  pointer-events: auto;
}
.nl-enter-active {
  transition: clip-path 140ms var(--ease-mark);
}
.nl-enter-from {
  clip-path: inset(0 0 100% 0);
}
/* in its view the one yellow is on the page (the subject's fix), so the name here goes white; the mark keeps it */
.mvb {
  color: var(--bar-text);
}
/* its view's long title takes "watching pseudoyu" only where the strip has room for every cell (1100 to 1920) */
.watch {
  display: none;
}
@media (min-width: 1700px) {
  .watch {
    display: inline;
  }
}
/* a phone's strip has room for one word: VIEW, no wider than PSEUDOYU, so Menu stays on the screen */
@media (max-width: 480px) {
  .mvl {
    display: none;
  }
}
/* the day and god mode's clock: tabular, so the count never moves the cells beside it */
.bar :is(.cell.up, .cell.godc) b {
  font-variant-numeric: tabular-nums;
}
/* read: the width of 100% from 0% on, so the number grows inside its box and nothing beside it moves */
.bar .cell.read b {
  display: inline-block;
  min-width: calc(4 * (1ch + 0.06em));
  text-align: right;
  font-variant-numeric: tabular-nums;
}
/* the admin's cell is in its own chunk: when the script draws the page anew over the prerendered one (it is not
   hydrated), the cell comes a frame later, so its room (AdminLamp's 152px) is kept until it does */
.admin-slot {
  display: contents;
}
.admin-slot:empty {
  display: block;
  flex: none;
  width: 152px;
}
@media (max-width: 1100px) {
  .admin-slot:empty {
    display: none;
  }
}
/* the visitor: the server's blank (····, IRRELEVANT) gives way to this browser's number and class once the page runs;
   both hold their width (four digits; IRRELEVANT, the longest a reader gets to, a person of interest written POI),
   so the cells left of it stay put */
.vn,
.vc {
  display: inline-block;
  text-align: left;
}
.vn {
  min-width: calc(4 * (1ch + 0.06em));
}
.vc {
  min-width: calc(10 * (1ch + 0.06em));
}
@media (max-width: 1599px) {
  .bar .cell.up {
    display: none;
  }
}
/* god mode is a switch to find: framed in the Machine's yellow with a yellow lamp, and filled yellow while on */
.bar .cell.godc {
  border-color: var(--mark);
  box-shadow: inset 0 0 0 1px var(--mark);
  color: var(--bar-text);
  font-weight: 600;
  cursor: pointer;
}
.bar .cell.godc::before {
  content: '';
  flex: none;
  width: 8px;
  height: 8px;
  background: var(--mark);
}
.bar .cell.godc:hover {
  background: color-mix(in srgb, var(--mark) 22%, transparent);
}
.bar .cell.godc[aria-pressed='true'],
.bar .cell.godc[aria-pressed='true'] b {
  background: var(--mark);
  color: #0a0a0a;
}
.bar .cell.godc[aria-pressed='true']::before {
  background: #0a0a0a;
}
/* god mode: in full on a wide strip, its clock alone under that (set close where the nav shares the strip), in the
   menu on a phone */
@media (max-width: 1360px) {
  .godc .long {
    display: none;
  }
}
@media (max-width: 1100px) {
  .bar .cell.godc {
    padding: 0 6px;
    letter-spacing: 0;
  }
}
/* Menu while its list is down: lit as a pressed cell, so the strip says what the list hangs from */
.bar .menu[open] summary {
  background: var(--bar-line);
}
.bar .menu-items .godm {
  display: none;
  border: 0;
  font: inherit;
  text-align: left;
  background: none;
  cursor: pointer;
}
.godm b {
  font: 600 12px/1 var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.godm::before {
  content: '';
  flex: none;
  width: 8px;
  height: 8px;
  margin-right: 8px;
  align-self: center;
  background: var(--mark);
}
.bar .menu-items .godm[aria-pressed='true']::before {
  background: #0a0a0a;
}
.bar .menu-items .godm[aria-pressed='true'] {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
@media (max-width: 480px) {
  .bar .cell.godc {
    display: none;
  }
  .bar .menu-items .godm {
    display: flex;
  }
}
/* below a desk's width the strip has no room for it (at 375 it pushed the strip past the screen) */
/* the search key as this keyboard names it: index.html's head script sets html.ctrl off Apple, before paint */
.pc,
:root.ctrl .mac {
  display: none;
}
:root.ctrl .pc {
  display: inline;
}
@media (max-width: 1100px) {
  .bar .cell.read {
    display: none;
  }
}
/* seven sections and the cells on one strip down to a tablet's 721 */
@media (max-width: 1280px) {
  .bar .nav {
    padding: 0 8px;
  }
}
@media (max-width: 800px) {
  .bar .nav {
    padding: 0 5px;
  }
}
@media (max-width: 720px) {
  .k {
    display: none;
  }
}
@media (pointer: coarse) {
  a.nl {
    min-height: var(--ctl-touch);
    align-items: center;
  }
  /* a finger's width too, where ⌘K is hidden and ># alone is 34px */
  .bar .cell.pal {
    min-width: var(--ctl-touch);
    justify-content: center;
  }
}
@media (prefers-reduced-motion: reduce) {
  .nl.call i {
    animation: none;
  }
  .nl-enter-active,
  .under :deep(.find) {
    transition: none;
  }
  .nl-enter-from {
    clip-path: none;
  }
}
</style>
