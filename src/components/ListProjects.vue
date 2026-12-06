<script setup lang="ts">
const props = defineProps<{ projects: Record<string, any[]> }>()

function slug(name: string) {
  return name.toLowerCase().replace(/[\s\\/]+/g, '-')
}
// the numbers row: counted from the list itself
const all = computed(() => Object.values(props.projects).flat())
const numbers = computed(() => {
  const hosts = all.value.map(p => host(p.link))
  return [
    ['Projects', all.value.length],
    ['Groups', Object.keys(props.projects).length],
    ['On GitHub', hosts.filter(h => h === 'github.com').length],
    ['Own sites', new Set(hosts.filter(h => h !== 'github.com')).size],
  ] as const
})
function host(link: string) {
  try {
    const u = new URL(link)
    return u.hostname.replace(/^www\./, '')
  }
  catch {
    return link
  }
}
</script>

<template>
  <section class="sect">
    <SectHead :no="1" title="By the numbers" glyph="numbers" />
    <dl class="nums">
      <div v-for="[k, v] in numbers" :key="k">
        <dt>{{ k }}</dt>
        <dd><CountUp :value="v" /></dd>
      </div>
    </dl>
  </section>
  <section class="sect">
    <SectHead :no="2" title="Built" glyph="projects" :status="`${all.length} projects`" />
    <div class="tbl projects">
      <div class="tr head">
        <span>Name</span><span>What it is</span><span class="u">Where</span>
      </div>
      <template v-for="key in Object.keys(projects)" :key="key">
        <div :id="slug(key)" class="tr band" :data-ch="key">
          <span>{{ key }}</span><span>{{ projects[key].length }}</span>
        </div>
        <a
          v-for="item in projects[key]" :key="item.name"
          class="tr" :href="item.link" target="_blank" rel="noopener" :data-lock="host(item.link)"
        >
          <span class="nm">{{ item.name }}</span>
          <span class="sec" v-html="item.desc" />
          <span class="u">{{ host(item.link) }}</span>
        </a>
      </template>
    </div>
  </section>
  <section class="sect">
    <SectHead :no="3" title="Support" glyph="sponsors" />
    <SponsorButtons />
    <p class="files">
      <a class="a" href="https://github.com/pseudoyu" target="_blank">All of it on GitHub</a>
    </p>
  </section>
</template>

<style scoped>
.nums {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
.nums > div {
  padding: 10px 12px 12px;
}
.nums > div + div {
  box-shadow: inset 1px 0 var(--hair);
}
.nums dt {
  font: var(--type-label);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.nums dd {
  margin: 4px 0 0;
  font: 500 28px/32px var(--font-mono);
  letter-spacing: -0.02em;
  color: var(--color-text);
}
.tr {
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.4fr) 200px;
}
.tr.band {
  grid-template-columns: minmax(0, 1fr) auto;
}
@media (max-width: 720px) {
  .nums {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .nums > div:nth-child(3) {
    box-shadow: inset 0 1px var(--hair);
  }
  .nums > div:nth-child(4) {
    box-shadow:
      inset 1px 0 var(--hair),
      inset 0 1px var(--hair);
  }
  .nums dd {
    font-size: 24px;
    line-height: 28px;
  }
  .tr:not(.head):not(.band) {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .tr.head,
  .tr .u {
    display: none;
  }
  .nm {
    font: 400 15px/20px var(--font-body);
  }
}
@media (pointer: coarse) {
  .files .a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
}
</style>
