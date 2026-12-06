<script setup lang="ts">
import { talks } from '../../data/talks'

function getSlug(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+/g, '-')
}

function isFuture(date: string) {
  return +new Date(date) > Date.now()
}

function daysLeft(date: string) {
  const diff = +new Date(date) - Date.now()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

const LANG: Record<string, string> = { zh: '中文', ja: '日本語' }
// talks and podcast episodes in one table, a band per talk and a row each time it was given
const shown = talks.filter(t => t.presentations.length)
/** The head counts rows, as the table shows them */
const rows = (podcast: boolean) => shown.filter(t => (t.kind === 'podcast') === podcast).reduce((n, t) => n + t.presentations.length, 0)
const given = rows(false)
const episodes = rows(true)
// each time one was given is a tape on file, numbered oldest = 1 as the posts are (R-208), padded to the count's width.
// Its own series: a talk has no post behind it to share the R-number with
const tapes = shown.flatMap(t => t.presentations).sort((a, b) => a.date.localeCompare(b.date))
const tapeNo = new Map(tapes.map((p, i) => [p, `T-${String(i + 1).padStart(String(tapes.length).length, '0')}`]))
</script>

<template>
  <section class="sect">
    <SectHead :no="1" title="Talks and episodes" glyph="talks" :status="`${given} talks · ${episodes} ${episodes === 1 ? 'episode' : 'episodes'}`" />
    <div class="tbl talks">
      <div class="tr head">
        <span>No.</span><span>Date</span><span>Kind</span><span>Event</span><span>Place</span><span class="r">Files</span>
      </div>
      <template v-for="talk in shown" :key="talk.title">
        <div :id="getSlug(talk.title)" class="tr band" :lang="talk.lang" :data-ch="talk.title">
          <span><template v-if="talk.series">{{ talk.series }} · </template>{{ talk.title }}</span>
          <span v-if="talk.lang && LANG[talk.lang]" class="tag quiet">{{ LANG[talk.lang] }}</span>
        </div>
        <div v-if="talk.description" class="tr desc" :lang="talk.lang">
          <span class="sec">{{ talk.description }}</span>
        </div>
        <div v-for="p in talk.presentations" :key="p.date + p.conference" class="tr" :lang="p.lang">
          <span class="no">{{ tapeNo.get(p) }}</span>
          <time class="mono">{{ p.date }}</time>
          <span class="kind">{{ talk.kind === 'podcast' ? 'Podcast' : 'Talk' }}</span>
          <span class="t"><a class="a" :href="p.conferenceUrl" target="_blank" rel="noopener noreferrer">{{ p.conference }}</a></span>
          <span class="sec venue">{{ p.location }}</span>
          <span class="fl">
            <a v-if="p.recording" class="btn sm" :href="p.recording" target="_blank" rel="noopener noreferrer">Watch</a>
            <a v-if="p.listen" class="btn sm" :href="p.listen" target="_blank" rel="noopener noreferrer">Listen</a>
            <a v-if="p.transcript" class="btn sm" :href="p.transcript" target="_blank" rel="noopener noreferrer">Transcript</a>
            <a v-if="p.spa" class="btn sm" :href="p.spa" target="_blank" rel="noopener noreferrer">Slides</a>
            <a v-if="p.pdf" class="btn sm" :href="p.pdf" target="_blank" rel="noopener noreferrer">PDF</a>
            <a v-if="isFuture(p.date)" class="tag" :href="p.conferenceUrl" target="_blank" rel="noopener noreferrer">In {{ daysLeft(p.date) }} days</a>
          </span>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.tr {
  grid-template-columns: 48px 92px 64px minmax(0, 1fr) 140px 200px;
  padding-top: 4px;
  padding-bottom: 4px;
}
.tr.head {
  padding-top: 0;
  padding-bottom: 0;
}
.tr.band {
  grid-template-columns: minmax(0, 1fr) auto;
  text-transform: none;
  letter-spacing: 0.02em;
}
.tr.desc {
  grid-template-columns: minmax(0, 1fr);
  min-height: 26px;
}
.tr .no,
.tr time,
.tr .kind {
  font: 400 12px/20px var(--font-mono);
  color: var(--color-text-muted);
}
.tr .no {
  font-variant-numeric: tabular-nums;
}
.r,
.fl {
  text-align: right;
}
.fl {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 4px;
}
@media (max-width: 720px) {
  .tr:not(.head):not(.band):not(.desc) {
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 2px 12px;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .tr.head {
    display: none;
  }
  .tr .t,
  .tr .venue,
  .fl {
    grid-column: 1 / -1;
  }
  .fl {
    justify-content: flex-start;
    margin-top: 4px;
  }
  .fl .btn {
    height: 44px;
    padding: 0 14px;
  }
}
</style>
