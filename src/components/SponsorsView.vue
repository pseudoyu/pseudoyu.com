<script setup lang="ts">
const sponsors = [
  { name: 'CaiGeen', link: 'https://github.com/CaiGeen', avatar: 'https://avatars.githubusercontent.com/u/9194254?v=4' },
  { name: 'Hyoban', link: 'https://github.com/hyoban', avatar: 'https://avatars.githubusercontent.com/u/38493346?v=4' },
]
</script>

<template>
  <section class="sect">
    <SectHead id="backers" :no="2" title="Backers" glyph="sponsors" />
    <div class="tiers">
      <div class="group">
        <h3>Special Sponsor</h3>
        <a class="logo" href="https://github.com/RSS3-Network" target="_blank" rel="noopener noreferrer" data-lock="RSS3 Network">
          <img src="https://raw.githubusercontent.com/rss3-network/.github/main/content/logo-blue.svg" alt="RSS3 Network">
        </a>
      </div>
      <div class="group">
        <h3>Sponsors</h3>
        <div class="people">
          <a v-for="s in sponsors" :key="s.name" class="who" :href="s.link" target="_blank" rel="noopener noreferrer" :data-lock="s.name">
            <img :src="s.avatar" :alt="s.name" class="ph">
            <span class="lbl">{{ s.name }}</span>
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tiers {
  margin-top: 8px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 32px;
  align-items: stretch;
}
.group {
  padding: 24px 16px 16px;
}
.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 120px;
  padding: 16px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
.logo img {
  width: 220px;
  height: auto;
}
.logo:hover {
  background: var(--color-sel);
}
.people {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
.who {
  display: grid;
  gap: 6px;
  justify-items: start;
}
.who img {
  width: 64px;
  height: 64px;
  display: block;
  border: 1px solid var(--edge-k);
}
.who:hover .lbl {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
@media (max-width: 720px) {
  .tiers {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
}
</style>
