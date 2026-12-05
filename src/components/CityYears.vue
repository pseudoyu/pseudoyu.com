<script setup lang="ts">
// The cities, in order, as the home trace runs them: one skyline each. Only the city and its place in the order: no
// years, no employer, no title, nothing a reader could line up with a work history
const CITIES = [
  { city: 'hku', name: 'Hong Kong' },
  { city: 'beijing', name: 'Beijing' },
  { city: 'sf', name: 'San Francisco' },
  { city: 'singapore', name: 'Singapore' },
  { city: 'tokyo', name: 'Tokyo' },
] as const
</script>

<template>
  <section class="sect">
    <SectHead id="cities" :no="2" title="Cities, in order" status="City level" />
    <ol class="cities">
      <li v-for="(c, i) in CITIES" :key="c.city" class="glyph-host" :class="{ now: i === CITIES.length - 1 }">
        <p><b>{{ String(i + 1).padStart(2, '0') }}<template v-if="i === CITIES.length - 1"> · now</template></b><span>{{ c.name }}</span></p>
        <CitySkyline :city="c.city" />
      </li>
    </ol>
  </section>
</template>

<style scoped>
/* the cells share hairlines: a 1px gap over the rule colour */
.cities {
  margin: 0;
  padding: 1px;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 1px;
  background: var(--hair);
  border: 1px solid;
  border-color: var(--well-edge);
}
li {
  display: grid;
  align-content: space-between;
  gap: 16px;
  padding: 10px 12px 12px;
  background: var(--color-surface);
}
p {
  display: grid;
  gap: 2px;
}
p b {
  font: 500 13px/18px var(--font-mono);
  color: var(--color-text);
}
p span {
  font: var(--type-label);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.now p b::after {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-left: 8px;
  vertical-align: 2px;
  background: var(--color-text);
}
@media (max-width: 1100px) {
  .cities {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  li:last-child {
    grid-column: 1 / -1;
  }
  li:last-child .scene {
    width: min(100%, 360px);
    justify-self: end;
  }
}
@media (max-width: 720px) {
  .cities {
    grid-template-columns: minmax(0, 1fr);
  }
  li {
    grid-template-columns: 104px minmax(0, 1fr);
    align-items: end;
  }
  li:last-child .scene {
    width: auto;
    justify-self: stretch;
  }
}
</style>
