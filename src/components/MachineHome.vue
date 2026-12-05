<script setup lang="ts">
import { analysis, dailyText, machineRecords, machineView, PAGES, recordNo, toggleMachineView, useDaily } from '~/logics/machine'
import photos from '../../photos/data'

// The home page: the readout of pseudoyu next to the CRT, then a shelf where every section is a thing to play with
const router = useRouter()
const records = machineRecords(router.getRoutes())
const blogs = records.filter(r => r.type.split('+').includes('blog'))
const notes = records.filter(r => r.type.split('+').includes('note'))
const latest = blogs[0]
const daily = useDaily()

// underlined words are facts with a source; a click shows the next one
const facts = [
  ['building AI agents', '/projects'],
  ['maintaining RSSHub', 'github.com/DIYgod/RSSHub'],
  ['founding Web3Insight', 'github.com/web3insight-ai'],
  ['writing weekly reviews', '/posts'],
] as const
const at = ref(0)

const mounted = useMounted()
function ago(dt: string) {
  const h = (Date.now() - +new Date(dt)) / 3600e3
  if (h < 1)
    return 'just now'
  if (h < 24)
    return `${Math.round(h)} hours ago`
  const d = Math.round(h / 24)
  return d === 1
    ? 'yesterday'
    : `${d} days ago`
}
const lastSeen = computed(() => mounted.value ? daily.value[0] : undefined)

const counts: Record<string, number> = { '/posts': blogs.length, '/notes': notes.length, '/photos': photos.length }
const stats = analysis(records)
</script>

<template>
  <div class="home">
    <button class="peel" :title="machineView ? 'Back to the normal view (M)' : 'Its view (M)'" :aria-pressed="machineView" @click="toggleMachineView()">
      <span class="sr-only">Its view</span>
    </button>

    <section class="top">
      <div>
        <div class="lbl">
          Subject · pseudoyu
        </div>
        <h1 class="hero">
          pseudoyu is
          <button class="u" :data-lock="`source: ${facts[at][1]} · click for the next`" @click="at = (at + 1) % facts.length" v-text="facts[at][0]" />
          in <span class="u" data-lock="source: /about">Hangzhou</span>.
        </h1>
        <p class="readout">
          <template v-if="lastSeen">
            Last seen {{ ago(lastSeen.datetime) }} in <RouterLink :to="`/daily/${lastSeen.id}`">Daily #{{ lastSeen.id }}</RouterLink>, “{{ dailyText(lastSeen).slice(0, 90) }}”.<br>
          </template>
          Last record <RouterLink :to="latest.path">{{ latest.title }}</RouterLink>, {{ latest.date.slice(0, 10) }}. {{ records.length }} records since {{ stats.first.slice(0, 4) }}.
        </p>
        <div class="analysis mv-only">
          <span><b>{{ stats.total }}</b>records</span>
          <span><b>{{ stats.first }}</b>first seen</span>
          <span><b>{{ stats.gap }} days</b>longest silence ({{ stats.gapAt }})</span>
          <span v-if="stats.sinceWeekly != null"><b>{{ stats.sinceWeekly }} days</b>since the last weekly review</span>
        </div>
        <nav class="ls" aria-label="Every section">
          <RouterLink v-for="[name, to] in PAGES" :key="to" :to="to" class="btn sm">
            {{ name }}<i v-if="counts[to]">{{ counts[to] }}</i>
          </RouterLink>
        </nav>
        <div class="hint">
          <span class="kbd">⌘K</span> talk to the screen <span class="kbd">G</span> hold to see every link <span class="kbd">M</span> its view
        </div>
      </div>
      <div class="obj">
        <MachineCrt :h="290" />
      </div>
    </section>

    <section class="shelf">
      <h2 class="pr">
        <span class="p">&gt;#</span><span class="c">ls</span><span class="w">every section is a thing you can use</span><span class="rule" />
      </h2>
      <div class="bays">
        <div class="bay">
          <div class="obj">
            <ReceiptPrinter :n="2" />
          </div>
          <RouterLink class="plate" to="/daily" data-lock="/daily">
            Daily <i>feed · tear</i>
          </RouterLink>
        </div>
        <div class="bay">
          <div class="obj">
            <PhoneBooth />
          </div>
          <RouterLink class="plate" to="/chat" data-lock="/chat">
            Chat <i>pick up line 4</i>
          </RouterLink>
        </div>
        <div class="bay">
          <div class="obj bp-w">
            <HouseBlueprint />
          </div>
          <RouterLink class="plate" to="/house" data-lock="/house">
            House <i>click a room</i>
          </RouterLink>
        </div>
        <div class="bay">
          <div class="obj">
            <PhotoPrints />
          </div>
          <RouterLink class="plate" to="/photos" data-lock="/photos">
            Photos <i>{{ photos.length }} · click to shuffle</i>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="sect two">
      <div>
        <h2 class="pr">
          <span class="p">&gt;#</span><span class="c">ls -t posts <i>| head -8</i></span><span class="w">recent · <RouterLink to="/posts">all {{ blogs.length }}</RouterLink></span>
        </h2>
        <div class="tbl">
          <div class="tr head">
            <span>No.</span><span>Date</span><span>Title</span><span class="u">Read</span>
          </div>
          <RouterLink v-for="p in blogs.slice(0, 8)" :key="p.path" :to="p.path" class="tr" :data-lock="recordNo(p.no)">
            <span class="no">{{ recordNo(p.no) }}</span><time>{{ p.date.slice(0, 10) }}</time><span class="t ell">{{ p.title }}</span><span class="u">{{ p.duration }}</span>
          </RouterLink>
        </div>
      </div>
      <div>
        <h2 class="pr">
          <span class="p">&gt;#</span><span class="c">ls talks/</span><span class="w">pick a tape · <RouterLink to="/talks">all talks</RouterLink></span>
        </h2>
        <TapeShelf />
      </div>
    </section>

    <section class="sect whoami">
      <h2 class="pr">
        <span class="p">&gt;#</span><span class="c">whoami</span><span class="rule" />
      </h2>
      <div class="me">
        <div class="ph admin">
          <img src="/avatar.webp" alt="pseudoyu" class="no-preview">
          <span class="bx y mv-only" style="inset: 12% 14% 8% 14%"><b>ADMIN</b></span>
        </div>
        <div class="prose bio">
          <slot />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home {
  position: relative;
  max-width: 1160px;
  margin: 0 auto;
}
.top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 500px;
  gap: 48px;
  align-items: center;
}
.hero {
  margin-top: 10px;
  font: 600 52px/60px var(--font-body);
  letter-spacing: -0.03em;
  color: var(--color-text);
  text-wrap: balance;
}
.hero .u {
  padding: 0;
  font: inherit;
  color: inherit;
  background: none;
  text-decoration: underline;
  text-decoration-thickness: 3px;
  text-decoration-color: var(--edge-lo);
  text-underline-offset: 8px;
  cursor: pointer;
  transition: background-color 120ms;
}
.hero .u:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.readout {
  margin-top: 20px;
  max-width: 62ch;
  font: 400 13px/22px var(--font-mono);
  color: var(--color-text-secondary);
}
.readout a {
  color: var(--color-text);
  text-decoration: underline;
  text-decoration-color: var(--edge-lo);
  text-underline-offset: 3px;
}
.readout a:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.analysis {
  margin-top: 20px;
  display: grid;
  grid-template-columns: repeat(4, max-content);
  gap: 4px 28px;
  font: 400 11px/18px var(--font-mono);
  color: var(--color-text-muted);
}
.analysis b {
  display: block;
  font: 600 15px/22px var(--font-mono);
  color: var(--color-text);
}
.ls {
  margin-top: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ls i {
  font-style: normal;
  color: var(--color-text-muted);
}
.ls a:hover i {
  color: inherit;
}
.hint {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font: 400 12px/18px var(--font-body);
  color: var(--color-text-muted);
}
.shelf {
  position: relative;
  margin: 48px -48px 0;
  padding: 28px 48px 36px;
  background: var(--color-bg);
  border-top: 1px solid var(--edge-lo);
  border-bottom: 1px solid var(--edge-hi);
  box-shadow:
    inset 0 1px var(--edge-hi),
    inset 0 -1px var(--edge-lo);
}
.shelf .pr {
  margin-bottom: 26px;
}
.bays {
  display: grid;
  grid-template-columns: repeat(4, auto);
  justify-content: space-between;
  align-items: start;
  gap: 32px 24px;
}
.bay {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-height: 400px;
}
.bay .plate {
  margin-top: auto;
}
.bp-w {
  width: 230px;
}
.sect {
  margin-top: 48px;
}
.sect .pr {
  margin-bottom: 14px;
}
.two {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 400px;
  gap: 48px;
}
.ell {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.me {
  display: grid;
  grid-template-columns: 160px minmax(0, 704px);
  gap: 40px;
  align-items: start;
}
.admin {
  width: 160px;
  height: 190px;
}
.admin img {
  object-position: center 30%;
}
.bio {
  margin: 0;
}
.peel {
  position: absolute;
  top: -48px;
  right: -48px;
  z-index: 20;
  width: 48px;
  height: 48px;
  cursor: pointer;
  background: linear-gradient(225deg, var(--color-bg) 0 49%, var(--edge-k) 49% 51%, var(--color-surface-2) 51%);
}
.peel::after {
  content: 'M';
  position: absolute;
  right: 8px;
  top: 6px;
  font: 600 11px/1 var(--font-mono);
  color: var(--color-text-muted);
}
.peel:hover::after {
  color: var(--color-text);
}
@media (max-width: 1180px) {
  .top {
    grid-template-columns: 1fr;
  }
  .top .obj {
    max-width: 560px;
  }
  .bays {
    grid-template-columns: repeat(2, auto);
    justify-content: space-around;
  }
  .two {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 640px) {
  .hero {
    font-size: 34px;
    line-height: 40px;
  }
  .hero .u {
    text-underline-offset: 6px;
  }
  .readout {
    font-size: 12px;
    line-height: 20px;
  }
  .analysis {
    grid-template-columns: repeat(2, max-content);
  }
  .hint {
    display: none;
  }
  .shelf {
    margin: 40px -20px 0;
    padding: 24px 20px 28px;
  }
  .bays {
    grid-template-columns: 1fr;
    justify-items: center;
  }
  .bay {
    min-height: 0;
  }
  .tbl .tr {
    grid-template-columns: 1fr auto;
  }
  .tbl .tr :is(.no, time) {
    display: none;
  }
  .tbl .tr.head {
    display: none;
  }
  .me {
    grid-template-columns: 1fr;
    gap: 20px;
  }
  .peel {
    top: -40px;
    right: -20px;
    width: 40px;
    height: 40px;
  }
}
</style>
