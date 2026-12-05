<script setup lang="ts">
import { openFile } from '~/logics/finds'
import { later } from '~/logics/later'
import { iconFor, machineRecords, machineView, notice, paletteOpen, samaritanOn, SECTIONS, useVisitor } from '~/logics/machine'
import { soundOn } from '~/logics/sound-on'
import { uptime } from '~/logics/uptime'

// The desk's own black strip (the theme's .bar): where you are, who you are to it, and the look (Asakusa's sky)
defineProps<{ read?: number }>()
const route = useRoute()
const { no, cls } = useVisitor()

// a section is current on its own pages and on the pages it holds: Blog has notes, talks and every article; About its
// hub (media, friends, house, chat)
const UNDER: Record<string, RegExp> = {
  '/posts': /^\/(?:zh|notes|talks)(?:\/|$)/,
  '/about': /^\/(?:media|friends|house|chat)(?:\/|$)/,
}
function on(to: string) {
  return route.path === to || route.path.startsWith(`${to}/`) || !!UNDER[to]?.test(route.path)
}
function current(to: string) {
  return route.path === to
    ? 'page'
    : on(to)
      ? 'true'
      : undefined
}

function openPalette() {
  paletteOpen.value = true
}

// uptime: days since the first record, counted in Tokyo once the page is here (the build's day would go stale)
const records = machineRecords(useRouter().getRoutes())
const mounted = useMounted()
const up = computed(() => mounted.value
  ? uptime(records).days.toLocaleString('en-US')
  : '·,···')

// the phone's Menu closes once a link in it is followed
const menu = ref<HTMLDetailsElement>()
watch(() => route.path, () => menu.value?.removeAttribute('open'))
// the admin's cell and its live feed stay out of the first script
const AdminLamp = defineAsyncComponent(() => import('./AdminLamp.vue'))
// so do the anomaly notice and its list of names
const FindNotice = later(() => import('./FindNotice.vue'))
</script>

<template>
  <header class="bar" print:hidden>
    <RouterLink class="brand" to="/" title="pseudoyu.com" data-lock="">
      <i aria-hidden="true" />
      <span v-if="samaritanOn">SAMARITAN</span>
      <span v-else-if="machineView" class="mvb">THE MACHINE'S VIEW<span class="watch"> · WATCHING PSEUDOYU</span></span>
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
    <div class="under">
      <span class="nl-live" aria-live="polite">
        <Transition name="nl">
          <component
            :is="notice.to ? 'RouterLink' : 'span'"
            v-if="notice"
            :key="notice.key"
            class="nl"
            :class="{ call: notice.to }"
            :to="notice.to"
          >
            <i aria-hidden="true" />{{ notice.text }}
          </component>
        </Transition>
      </span>
      <FindNotice />
    </div>
    <!-- in its view the record's own tracker (P(FINISH), text seen) stands in for this, so the two never sit side by side -->
    <span v-if="read !== undefined && !machineView" class="cell read" title="How far down this page you are">Read <b>{{ read }}%</b></span>
    <span class="cell up" title="Days since the first record">Uptime <b>{{ up }}</b> days</span>
    <span class="admin-slot"><AdminLamp /></span>
    <button class="cell wide" title="Your file" @click="openFile">
      Visitor <b class="vn">{{ no }}</b> · <span class="vc">{{ cls }}</span>
    </button>
    <button class="cell pal" title="Search and commands (⌘K)" @click="openPalette">
      <span class="k">⌘K</span> <b>&gt;#</b>
    </button>
    <button class="cell" :aria-pressed="soundOn" title="Sound: a blip when the frame locks, line 4's ring" @click="soundOn = !soundOn">
      Sound <b>{{ soundOn ? 'ON' : 'OFF' }}</b>
    </button>
    <SkyDial />
    <details ref="menu" class="menu">
      <summary>Menu</summary>
      <nav class="menu-items" aria-label="Sections">
        <RouterLink v-for="[name, to] in SECTIONS" :key="to" :to="to" class="nav" :class="{ on: on(to) }" :aria-current="current(to)">
          <img class="ico" :src="iconFor(to)" alt="" width="16" height="16">{{ name }}
        </RouterLink>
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
/* the strip carried on one line down: its dark, the text whole (it wraps rather than cut), the yellow only on the mark */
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
  background: var(--color-sel);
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
  position: static;
  align-self: flex-end;
  margin-right: 8px;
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
/* uptime: only where the strip has room to spare; tabular, so the count never moves the cells beside it */
.bar .cell.up b {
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
   both hold their width (four digits; IRRELEVANT, the longest a reader gets to), so the cells left of it stay put */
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
/* below a desk's width the strip has no room for it (at 375 it pushed the strip past the screen) */
@media (max-width: 1100px) {
  .bar .cell.read {
    display: none;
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
  .nl-enter-active {
    transition: none;
  }
  .nl-enter-from {
    clip-path: none;
  }
}
</style>
