<script setup lang="ts">
import { talks } from '../../data/talks'

// Talks as tapes: each spine is one time pseudoyu spoke somewhere. Pick one and it goes into the deck
const tapes = talks
  .flatMap(t => t.presentations.map(p => ({
    title: t.title,
    where: p.location || p.conference,
    date: p.date,
    slug: t.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+/g, '-'),
  })))
  .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  .filter((t, i, all) => all.findIndex(x => x.title === t.title) === i)
  .slice(0, 6)

const inDeck = ref(-1)
const playing = ref(false)
function insert(i: number) {
  inDeck.value = i
  playing.value = true
}
const cur = computed(() => tapes[inDeck.value])
</script>

<template>
  <div class="tapes">
    <div class="spines">
      <button v-for="(t, i) in tapes" :key="t.title" class="spine" :class="{ in: i === inDeck }" :title="t.title" @click="insert(i)">
        <i>'{{ t.date.slice(2, 4) }}</i><span>{{ t.title }}</span>
      </button>
    </div>
    <div class="deck" :class="{ play: playing }">
      <div class="win2">
        <span class="reel" /><span class="reel" />
      </div>
      <RouterLink v-if="cur" class="ttl" :to="`/talks#${cur.slug}`" data-lock="/talks">
        {{ cur.title }} · {{ cur.where }} · {{ cur.date }}
      </RouterLink>
      <div v-else class="ttl">
        INSERT A TAPE
      </div>
      <div class="ctl">
        <button class="btn sm" aria-label="Play" :disabled="!cur" @click="playing = true">
          ▶
        </button>
        <button class="btn sm" aria-label="Stop" @click="playing = false">
          ■
        </button>
        <span class="grow" />
        <span class="vu" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tapes {
  display: flex;
  gap: 14px;
  align-items: flex-end;
}
.spines {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.spine {
  width: 210px;
  max-width: 100%;
  height: 22px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px;
  overflow: hidden;
  background: linear-gradient(#2b2924, #1a1916);
  color: #e2e2df;
  border: 1px solid #000;
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.04em;
  white-space: nowrap;
  text-align: left;
  cursor: pointer;
  transition: transform 160ms;
}
.spine span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.spine i {
  width: 26px;
  height: 12px;
  flex: none;
  background: #f3efe2;
  color: #1d1b17;
  font: normal 600 8px/12px var(--font-mono);
  text-align: center;
}
.spine:hover {
  transform: translateX(10px);
}
.spine.in {
  transform: translateX(22px);
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.deck {
  width: 170px;
  flex: none;
  padding: 10px;
  background: linear-gradient(var(--face-a), var(--face-b));
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
}
.win2 {
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: space-around;
  background: #1a1916;
  border: 1px solid #000;
  box-shadow: inset 0 2px 6px #000;
}
.reel {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 3px solid #e2e2df;
  background: repeating-conic-gradient(#e2e2df 0 20deg, transparent 20deg 60deg);
  opacity: 0.85;
}
.play .reel {
  animation: spin 1.6s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.ttl {
  display: block;
  height: 30px;
  margin-top: 8px;
  overflow: hidden;
  font: 400 10px/14px var(--font-mono);
  color: var(--color-text-secondary);
  text-decoration: none;
}
a.ttl:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.ctl {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
}
.vu {
  display: flex;
  gap: 2px;
  height: 12px;
  align-items: flex-end;
}
.vu i {
  width: 4px;
  height: 2px;
  background: var(--color-ok);
}
.play .vu i {
  animation: vu 0.5s ease-in-out infinite alternate;
}
.play .vu i:nth-child(2n) {
  animation-duration: 0.37s;
}
.play .vu i:nth-child(3n) {
  animation-duration: 0.61s;
}
@keyframes vu {
  to {
    height: 12px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .play .reel,
  .play .vu i {
    animation: none;
  }
  .spine {
    transition: none;
  }
}
</style>
