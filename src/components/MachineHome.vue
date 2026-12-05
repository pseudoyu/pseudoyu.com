<script setup lang="ts">
import { analysis, machineRecords, recordNo } from '~/logics/machine'
import photos from '../../photos/data'

// The home page, laid out like the theme site's: a hero (the subject, one sentence, where he has lived) with the CRT,
// then grooved sections. The first is a desk where the sections of the site are things to play with
const router = useRouter()
const records = machineRecords(router.getRoutes())
const blogs = records.filter(r => r.type.split('+').includes('blog'))

// underlined words are facts with a source; a click shows the next one
const facts = [
  ['shipping side projects', '/projects'],
  ['maintaining RSSHub', 'github.com/DIYgod/RSSHub'],
  ['founding Web3Insight', 'github.com/web3insight-ai'],
  ['writing weekly reviews', '/posts'],
] as const
const at = ref(0)
const stats = analysis(records)
</script>

<template>
  <div class="home">
    <section class="hero">
      <div>
        <div class="lbl">
          Subject · pseudoyu
        </div>
        <h1 class="nmv">
          pseudoyu is
          <button class="u" :data-lock="`source: ${facts[at][1]} · click for the next`" @click="at = (at + 1) % facts.length" v-text="facts[at][0]" />
          in <span class="u" data-lock="source: /about">Asakusa, Tokyo</span>.
        </h1>
        <p class="lead nmv">
          Writing here since {{ stats.first.slice(0, 4) }}: posts, notes, a Daily feed and photos.
        </p>
        <!-- its view: the hero is the file it keeps on the admin; nothing about work, the city and no closer -->
        <div class="card mv-only">
          <div class="ph face">
            <img src="/avatar.webp" alt="" class="no-preview">
            <span class="bx" style="inset: 22% 12% 4% 12%"><b>ADMIN</b></span>
          </div>
          <dl>
            <dt>Subject</dt><dd>PSEUDOYU</dd>
            <dt>Class</dt><dd>ADMIN</dd>
            <dt>Location</dt><dd>ASAKUSA, TOKYO</dd>
            <dt>Records</dt><dd>{{ stats.total }} · FIRST {{ stats.first }}</dd>
            <dt>Longest silence</dt><dd>{{ stats.gap }} DAYS · {{ stats.gapAt }}</dd>
            <template v-if="stats.sinceWeekly != null">
              <dt>Last weekly</dt><dd>{{ stats.sinceWeekly }} DAYS AGO</dd>
            </template>
          </dl>
        </div>
        <TraceMap class="tr-map" />
      </div>
      <div class="obj">
        <MachineCrt :h="290" />
      </div>
    </section>

    <section class="sect shelf">
      <div class="lbl">
        On the desk
      </div>
      <h2>Every section is a thing you can use</h2>
      <p class="lead">
        Feed the printer, pick up line 4, walk the house, shuffle the prints, play a tape.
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
            <span class="an mv-only">Line 4 · rings when you go quiet</span>
          </div>
          <div class="bay">
            <div class="obj bp-w">
              <HouseBlueprint />
            </div>
            <RouterLink class="plate" to="/house" data-lock="/house">
              House <i>click a room</i>
            </RouterLink>
            <span class="an mv-only">6 cameras · walks on request</span>
          </div>
          <div class="bay">
            <div class="obj">
              <PhotoPrints />
            </div>
            <RouterLink class="plate" to="/photos" data-lock="/photos">
              Photos <i>{{ photos.length }} · click to shuffle</i>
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

    <section class="sect whoami">
      <div class="lbl">
        Whoami
      </div>
      <div class="me">
        <div class="bio">
          <slot />
        </div>
        <div class="ph admin">
          <img src="/avatar.webp" alt="pseudoyu" class="no-preview">
          <span class="bx mv-only" style="inset: 12% 14% 8% 14%"><b>ADMIN</b></span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero h1 {
  color: var(--color-text);
}
.hero h1 .u {
  padding: 0;
  font: inherit;
  color: inherit;
  background: none;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-decoration-color: var(--edge-lo);
  text-underline-offset: 6px;
  cursor: pointer;
  transition: background-color 120ms;
}
.hero h1 .u:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.hero .lead {
  font: var(--type-body);
}
/* the trace sits under the sentence; in its view, under the subject card */
.tr-map {
  margin-top: 28px;
}
html.mv .nmv {
  display: none;
}
/* the subject card: its own screen, the terminal's navy, one white box round the admin */
.card {
  margin-top: 16px;
  max-width: 520px;
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 18px;
  padding: 16px;
  background: var(--color-term);
  color: var(--color-term-text);
  border: 1px solid var(--edge-k);
  box-shadow: inset 0 0 0 1px var(--color-term-edge);
}
.card .face {
  width: 96px;
  height: 116px;
  border-color: var(--color-term-edge);
}
.card .face img {
  object-position: center 30%;
}
.card dl {
  margin: 0;
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 16px;
  align-content: start;
  font: 500 12px/18px var(--font-mono);
  letter-spacing: 0.06em;
}
.card dt {
  color: var(--color-term-dim);
  text-transform: uppercase;
  font-size: 10px;
  letter-spacing: 0.1em;
}
.card dd {
  margin: 0;
}
.card dd:nth-of-type(2) {
  color: var(--color-term-accent);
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
.posts .tr {
  grid-template-columns: 56px 84px minmax(0, 1fr) 48px;
}
.ell {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.me {
  margin-top: 6px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 200px;
  gap: 48px;
  align-items: start;
}
.admin {
  width: 200px;
  height: 240px;
}
.admin img {
  object-position: center 30%;
}
.bio {
  max-width: 640px;
}
.bio :deep(.lead) {
  margin: 0;
  font: var(--type-title);
  color: var(--color-text);
}
.bio :deep(.facts) {
  margin-top: 16px;
}
.bio :deep(.prose) {
  margin: 20px 0 0;
}
.bio :deep(.prose > :first-child) {
  margin-top: 0;
}
.bio :deep(.find) {
  margin-top: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.bio :deep(.find .lbl) {
  width: 100%;
  margin-bottom: 2px;
}
.bio :deep(.acts) {
  margin-top: 28px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.bio :deep(.acts .note) {
  width: 100%;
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
  /* a post is a two-line row: the title, then its date and length */
  .posts .tr.head {
    display: none;
  }
  .posts .tr {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 12px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .posts .tr .no {
    display: none;
  }
  .posts .tr .t {
    grid-row: 1;
    grid-column: 1;
  }
  .posts .tr time {
    grid-row: 2;
    grid-column: 1;
  }
  .posts .tr .u {
    grid-row: 1 / span 2;
    grid-column: 2;
  }
  .me {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .admin {
    grid-row: 1;
    width: 160px;
    height: 190px;
  }
  .bio :deep(.find .btn),
  .bio :deep(.acts .btn) {
    height: 44px;
  }
}
</style>
