<script setup lang="ts">
import { found } from '~/logics/finds'
import { sfx } from '~/logics/sound'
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
  sfx('tape')
  inDeck.value = i
  playing.value = true
  found('audio-intercept')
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
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
  align-items: flex-end;
}
.spines {
  flex: 1 1 190px;
  max-width: 210px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
/* a spine is black plastic like the handset, with a paper sticker for the year */
.spine {
  width: 100%;
  height: 24px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px 0 4px;
  overflow: hidden;
  background: linear-gradient(var(--color-primary-a), var(--color-primary-b));
  color: var(--color-title-dim);
  border: 1px solid var(--color-primary-edge);
  box-shadow: var(--primary-raise);
  font: 400 11px/1 var(--font-mono);
  white-space: nowrap;
  text-align: left;
  cursor: pointer;
  transition: transform 120ms;
}
.spine span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.spine i {
  width: 30px;
  height: 16px;
  flex: none;
  background: var(--color-surface);
  color: var(--color-text);
  font: normal 600 10px/16px var(--font-mono);
  text-align: center;
}
.spine:hover {
  transform: translateX(10px);
}
.spine.in {
  transform: translateX(22px);
  background: var(--color-sel);
  color: var(--color-on-sel);
  border-color: var(--mark-key);
  box-shadow: none;
}
.deck {
  width: 170px;
  flex: none;
  padding: 10px;
  background: linear-gradient(var(--plastic-a), var(--plastic-b));
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
}
.win2 {
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: space-around;
  background: var(--color-title);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: inset 1px 1px var(--color-primary-edge);
}
/* the reels are the one round thing on the deck: they turn */
.reel {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 3px solid var(--color-title-dim);
  background: repeating-conic-gradient(var(--color-title-dim) 0 20deg, transparent 20deg 60deg);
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
  height: 32px;
  margin-top: 8px;
  overflow: hidden;
  font: 400 11px/16px var(--font-mono);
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
@media (max-width: 720px) {
  .spines {
    max-width: none;
    flex-basis: 100%;
  }
  .spine {
    height: 44px;
  }
  .spine.in {
    transform: translateX(12px);
  }
  .ctl .btn {
    min-width: 44px;
    height: 44px;
    padding: 0 14px;
  }
  .deck {
    width: 100%;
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
