<script setup lang="ts">
// /chat: the payphone the Machine rings, laid out like a page of the theme site: what it is on the left, the one object on
// the right. Each line is one of the Cal.com bookings further down
import { contacted, useVisitor } from '~/logics/machine'

withDefaults(defineProps<{ title?: string }>(), { title: 'Let\'s talk' })
const { no } = useVisitor()
// the caption under the phone follows the handset
const up = ref(false)
</script>

<template>
  <section class="sect not-prose">
    <div class="top">
      <div>
        <div class="crumb">
          <RouterLink to="/">
            ~
          </RouterLink><span aria-hidden="true">/</span><span>chat · LINE 4</span>
        </div>
        <h1>{{ title }}</h1>
        <p class="lead">
          {{ contacted ? 'It rang, so you are here. ' : '' }}Lift the handset, or pick a line below. Both are Cal.com bookings further down this page.
        </p>
        <div class="tbl lines">
          <div class="tr head">
            <span>Line</span><span>Length</span><span>Cost</span>
          </div>
          <a class="tr" href="#约个时间聊聊天" data-lock="cal.com · 10 min"><span>Chat</span><span class="m">10 min</span><span class="m">free</span></a>
          <a class="tr" href="#预约咨询" data-lock="cal.com · 40 min"><span>Consulting</span><span class="m">40 min</span><span class="m">¥200 or $30</span></a>
        </div>
        <div class="analysis mv-only">
          <span><b>LINE 4</b>the one way it reaches you</span>
          <span><b>2</b>lines open</span>
          <span><b>{{ no }}</b>caller, you</span>
        </div>
      </div>
      <div class="stand">
        <PhoneBooth v-model:up="up" listed />
        <div class="capline">
          Pseudoyu · line 4 · {{ up ? 'connected' : 'lift the handset' }}
        </div>
        <span class="an mv-only">Line 4 · rings when you go quiet here</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lines {
  margin-top: 28px;
  max-width: 500px;
}
.lines .tr {
  grid-template-columns: minmax(0, 1fr) 72px 104px;
}
.lines .m {
  font: 400 12px/20px var(--font-mono);
  color: var(--color-text-muted);
}
.lines a.tr:hover .m {
  color: inherit;
}
.analysis {
  margin-top: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 28px;
  font: 400 11px/18px var(--font-mono);
  color: var(--color-text-muted);
}
.analysis b {
  display: block;
  font: 600 15px/22px var(--font-mono);
  color: var(--color-text);
}
.an {
  margin-top: 8px;
  padding: 0 6px;
  font: 500 10px/16px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  background: var(--color-title);
  color: var(--color-title-text);
}
.stand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-left: 64px;
}
.stand .capline {
  margin-top: 14px;
  text-align: center;
}
@media (max-width: 720px) {
  .lines .tr {
    grid-template-columns: minmax(0, 1fr) 56px 88px;
  }
  .stand {
    padding: 8px 0 0 56px;
  }
}
</style>
