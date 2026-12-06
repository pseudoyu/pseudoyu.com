<script setup lang="ts">
import { useNow } from '~/logics/now'

// The Machine's view of its admin, live from Yu's computers (/api/now): at the desk or away, how many agents are at
// work and of what kind (never on what), the three computers, the song on the line, and the sky over Asakusa.
// Every panel keeps its size from the first paint: nothing moves when the feed comes in, or when it never does
const root = ref<HTMLElement>()
const { now, down } = useNow(root)
const seen = useElementVisibility(root)

const wait = computed(() => down.value ? 'NO SIGNAL' : 'ACQUIRING…')
const jst = (s: number) => new Date(s * 1000).toLocaleTimeString('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })
// heyanpo shows every reading five minutes late
const asOf = computed(() => now.value
  ? `AS OF ${jst(now.value.at - 300)} JST`
  : '')

// five rows of two fill the panel; past that the last box says how many more
const SHOWN = 10
const assets = computed(() => {
  const a = now.value?.agents
  if (!a)
    return null
  const kinds = Object.entries(a.kinds).filter(([, n]) => n > 0)
  const list = kinds.flatMap(([k, n]) => Array.from({ length: n }, () => k.toUpperCase()))
  while (list.length < a.n)
    list.push('AGENT')
  const more = list.length > SHOWN
    ? list.length - SHOWN + 1
    : 0
  return {
    n: a.n,
    tally: kinds.map(([k, n]) => `${k.toUpperCase()} ${n}`).join(' · '),
    chips: (more
      ? list.slice(0, SHOWN - 1)
      : list).map((k, i) => ({
      no: String(i + 1).padStart(2, '0'),
      k,
    })),
    more,
  }
})

const NODES = [
  ['mini', 'MINI', 'box'],
  ['mbp', 'MBP', 'lap'],
  ['arch', 'ARCH', 'lap'],
] as const
const nodes = computed(() => {
  const n = now.value?.nodes
  return n && NODES.map(([key, name, glyph]) => {
    const { on, load, power, up } = n[key]
    // `up` is in hours: days once it has been a day
    const info = on
      ? [
          load?.toUpperCase(),
          power === 'battery'
            ? 'BATTERY'
            : power?.toUpperCase(),
          up == null
            ? ''
            : up < 24
              ? `UP ${up}H`
              : `UP ${Math.floor(up / 24)}D`,
        ]
          .filter(Boolean)
          .join(' · ')
      : ''
    return { name, glyph, on, info: info || '—' }
  })
})

const spotify = (kind: 'track' | 'playlist', id: string) => `https://open.spotify.com/${kind}/${id}`
const likes = computed(() => now.value?.playlists?.likes ?? null)
const lake = computed(() => now.value?.playlists?.lake ?? null)
const sleeves = computed(() => likes.value?.tracks.slice(0, 8).map(t => ({
  ...t,
  href: t.id
    ? spotify('track', t.id)
    : spotify('playlist', likes.value!.id),
})) ?? [])
// the level meter is ours: a row of bars, nothing plays
const BARS = Array.from({ length: 18 }, (_, i) => ({ d: `${(0.42 + ((i * 7) % 5) * 0.09).toFixed(2)}s`, o: `${-((i * 13) % 9) * 0.07}s` }))

const sky = computed(() => {
  const w = now.value?.weather
  if (!w || w.temp == null)
    return null
  const kind = w.kind ?? 'cloudy'
  return {
    temp: `${Math.round(w.temp)}°C`,
    kind: kind === 'clear' && !w.day
      ? 'CLEAR NIGHT'
      : kind.toUpperCase(),
    glyph: kind === 'clear' && !w.day
      ? 'moon'
      : kind,
    next: w.day
      ? `SUNSET ${w.sunset ?? '—'}`
      : `SUNRISE ${w.sunrise ?? '—'}`,
  }
})
const day = computed(() => {
  const d = now.value?.days
  const today = d?.today[0]
  if (today?.en)
    return { when: 'TODAY', en: today.en, url: today.url }
  const next = d?.next[0]
  return next?.en
    ? { when: `NEXT ${next.from?.slice(5) ?? ''}`, en: next.en, url: next.url }
    : null
})
const leaves = computed(() => {
  const l = now.value?.leaves
  return l && {
    trees: l.trees.filter(t => t.tree && t.turned).map(t => `${t.tree!.toUpperCase()} TURNED ${t.turned!.slice(5)}`),
    by: l.by,
    url: l.url,
  }
})
</script>

<template>
  <section ref="root" class="sect watch" :class="{ still: !seen }">
    <div class="lbl">
      Surveillance · The Admin
    </div>
    <h2>The admin, under watch</h2>
    <p class="lead">
      At the desk or away, the agents at work, three computers, the song on the line and the sky over Asakusa.
    </p>
    <div class="grid">
      <div class="win p admin">
        <div class="wbar">
          <span>Admin</span><span class="grow" /><span class="meta">{{ asOf }}</span>
        </div>
        <div class="bd">
          <div class="ph face">
            <img src="/avatar.webp" alt="" width="96" height="116" class="no-preview">
            <span class="bx y ab" :class="{ on: now?.admin?.online }"><b>ADMIN</b></span>
          </div>
          <dl v-if="now?.admin" class="kv">
            <dt>Status</dt>
            <dd>
              <i class="lamp" :class="{ on: now.admin.online }" />
              <b>{{ now.admin.online ? 'ONLINE' : 'AWAY' }}</b>
            </dd>
            <dt>Screen</dt>
            <dd>{{ now.admin.screen == null ? '—' : now.admin.screen ? 'SCREEN ON' : 'SCREEN OFF' }}</dd>
            <dt>Class</dt>
            <dd>ADMIN · ASAKUSA</dd>
          </dl>
          <div v-else class="wait">
            {{ wait }}
          </div>
        </div>
      </div>

      <div class="win p assets">
        <div class="wbar">
          <span>Assets</span><span class="grow" /><span class="meta">{{ assets ? `${assets.n} ACTIVE` : '' }}</span>
        </div>
        <div class="bd">
          <template v-if="assets">
            <template v-if="assets.n">
              <div class="tally">
                {{ assets.tally }}
              </div>
              <ul class="chips">
                <li v-for="c in assets.chips" :key="c.no" class="chip">
                  <b>ASSET {{ c.no }}</b> {{ c.k }}
                </li>
                <li v-if="assets.more" class="chip more">
                  +{{ assets.more }} MORE
                </li>
              </ul>
            </template>
            <div v-else class="wait idle">
              ALL ASSETS IDLE
            </div>
          </template>
          <div v-else class="wait">
            {{ wait }}
          </div>
        </div>
      </div>

      <div class="win p nodes">
        <div class="wbar">
          <span>Nodes</span><span class="grow" /><span class="meta">{{ nodes ? `${nodes.filter(n => n.on).length}/3 ONLINE` : '' }}</span>
        </div>
        <div class="bd">
          <ul v-if="nodes" class="rows">
            <li v-for="n in nodes" :key="n.name" class="node" :class="{ off: !n.on }">
              <svg class="glyph" viewBox="0 0 32 22" aria-hidden="true">
                <template v-if="n.glyph === 'box'">
                  <rect x="2" y="7" width="28" height="10" />
                  <path d="M4 17v2M28 17v2" />
                  <rect x="5" y="11" width="2" height="2" class="led" />
                </template>
                <template v-else>
                  <rect x="6" y="3" width="20" height="13" />
                  <path d="M2 19h28M6 16l-4 3M26 16l4 3" />
                </template>
              </svg>
              <b class="nm">{{ n.name }}</b>
              <span class="st"><i class="lamp" :class="{ on: n.on }" />{{ n.on ? 'ONLINE' : n.on === false ? 'OFFLINE' : 'UNKNOWN' }}</span>
              <span class="dt">{{ n.info }}</span>
            </li>
          </ul>
          <div v-else class="wait">
            {{ wait }}
          </div>
        </div>
      </div>

      <div class="win p audio">
        <div class="wbar">
          <span>Audio intercept</span><span class="grow" /><span class="meta">{{ now?.song ? 'LIVE' : now?.admin ? 'QUIET' : '' }}</span>
        </div>
        <div class="bd">
          <template v-if="now?.admin">
            <div class="line ell" :title="now.song ? `${now.song.title}${now.song.artist ? ` — ${now.song.artist}` : ''}` : undefined">
              <template v-if="now.song">
                <b>NOW ·</b> {{ now.song.title }}<template v-if="now.song.artist">
                  — {{ now.song.artist }}
                </template>
              </template>
              <template v-else>
                SILENCE ON THE LINE
              </template>
            </div>
            <div class="meter" :class="{ on: !!now.song }" aria-hidden="true">
              <i v-for="(b, i) in BARS" :key="i" :style="{ '--d': b.d, '--o': b.o }" />
            </div>
          </template>
          <div v-else class="wait line">
            {{ wait }}
          </div>
          <template v-if="likes">
            <div class="sleeves">
              <a v-for="t in sleeves" :key="t.title + t.href" :href="t.href" target="_blank" rel="noopener" class="sl ph" :title="`${t.title}${t.artist ? ` — ${t.artist}` : ''}`" :aria-label="`${t.title} on Spotify`">
                <img v-if="t.cover" :src="t.cover" alt="" width="56" height="56" loading="lazy" class="no-preview">
              </a>
            </div>
            <p class="cap">
              <a :href="spotify('playlist', likes.id)" target="_blank" rel="noopener">{{ likes.total }} songs the admin kept</a>
              <template v-if="lake">
                · also: <a :href="spotify('playlist', lake.id)" target="_blank" rel="noopener">Lake, the soundtrack</a>
              </template>
            </p>
          </template>
          <div v-else class="sleeves" aria-hidden="true">
            <span v-for="i in 8" :key="i" class="sl ph" />
          </div>
        </div>
      </div>

      <div class="win p sky">
        <div class="wbar">
          <span>Asakusa</span><span class="grow" /><span class="meta">{{ sky ? 'TOKYO · JST' : '' }}</span>
        </div>
        <div class="bd">
          <template v-if="sky">
            <div class="wx">
              <svg class="glyph big" viewBox="0 0 32 32" aria-hidden="true">
                <template v-if="sky.glyph === 'clear'">
                  <circle cx="16" cy="16" r="6" />
                  <path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" />
                </template>
                <path v-else-if="sky.glyph === 'moon'" d="M20 5a11 11 0 1 0 7 17A9 9 0 0 1 20 5z" />
                <template v-else>
                  <path d="M9 21h15a5 5 0 0 0 0-10 7 7 0 0 0-13-1 5.5 5.5 0 0 0-2 11z" />
                  <path v-if="sky.glyph === 'rain'" d="M11 24l-2 4M17 24l-2 4M23 24l-2 4" />
                  <path v-else-if="sky.glyph === 'snow'" d="M11 25v1M17 27v1M23 25v1" />
                  <path v-else-if="sky.glyph === 'storm'" d="M17 22l-3 5h4l-2 4" />
                  <path v-else-if="sky.glyph === 'fog'" d="M6 25h20M9 28h14" />
                </template>
              </svg>
              <div>
                <b class="tp">{{ sky.temp }}</b>
                <span class="dt">{{ sky.kind }} · {{ sky.next }}</span>
              </div>
            </div>
            <ul class="cal">
              <li v-if="day">
                <span class="k">{{ day.when }}</span>
                <a v-if="day.url" :href="day.url" target="_blank" rel="noopener">{{ day.en }}</a><span v-else>{{ day.en }}</span>
              </li>
              <li v-for="t in leaves?.trees" :key="t">
                <span class="k">Leaves</span>{{ t }}
              </li>
            </ul>
            <a v-if="leaves?.trees.length && leaves.url" class="by" :href="leaves.url" target="_blank" rel="noopener">Source: {{ leaves.by ?? 'Japan Meteorological Agency' }}</a>
          </template>
          <div v-else class="wait">
            {{ wait }}
          </div>
        </div>
      </div>
    </div>
    <p class="fine">
      Delayed 5 min · via <a href="https://heyanpo.com" target="_blank" rel="noopener">heyanpo.com</a> · counts only, never what they work on
    </p>
  </section>
</template>

<style scoped>
.grid {
  margin-top: 24px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
/* windows inside the page: they keep their frame where the page's own window goes edge to edge */
.p {
  margin: 0;
  max-width: none;
  min-width: 0;
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
}
.p .bd {
  position: relative;
  height: 200px;
  padding: 14px;
  overflow: hidden;
  font: 500 12px/18px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text);
}
.audio {
  grid-column: span 2;
}
.wait {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--color-text-muted);
  border: 1px dashed var(--edge-lo);
}
.wait.idle {
  color: var(--color-text-secondary);
}
.lamp {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  vertical-align: 0;
  border: 1px solid var(--edge-k);
  background: var(--color-fill-strong);
}
.lamp.on {
  background: var(--color-term-ok);
}
.ell {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* the admin: the face in its box, which breathes while the admin is at the desk */
.admin .bd {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.face {
  width: 96px;
  height: 116px;
  margin-top: 18px;
  overflow: visible;
}
.face img {
  object-position: center 30%;
}
.ab {
  inset: 14% 12% 4% 12%;
}
.ab.on {
  animation: breathe 3.6s ease-in-out infinite;
}
@keyframes breathe {
  50% {
    opacity: 0.4;
  }
}
.kv {
  margin: 18px 0 0;
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 14px;
}
.kv dt {
  font: var(--type-label);
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
}
.kv dd {
  margin: 0;
}
.kv b {
  font-weight: 600;
}

/* assets: one numbered box per agent, tallied by kind */
.tally {
  color: var(--color-text-secondary);
}
.chips {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
}
.chip {
  position: relative;
  height: 22px;
  padding: 0 6px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  --m: var(--mark);
  --o: var(--mark-key);
  background:
    linear-gradient(var(--m), var(--m)) 1px 1px / 6px 2px,
    linear-gradient(var(--m), var(--m)) 1px 1px / 2px 6px,
    linear-gradient(var(--m), var(--m)) calc(100% - 1px) calc(100% - 1px) / 6px 2px,
    linear-gradient(var(--m), var(--m)) calc(100% - 1px) calc(100% - 1px) / 2px 6px,
    linear-gradient(var(--o), var(--o)) 0 0 / 8px 4px,
    linear-gradient(var(--o), var(--o)) 0 0 / 4px 8px,
    linear-gradient(var(--o), var(--o)) 100% 100% / 8px 4px,
    linear-gradient(var(--o), var(--o)) 100% 100% / 4px 8px;
  background-repeat: no-repeat;
  box-shadow: inset 0 0 0 1px var(--edge-lo);
}
.chip b {
  font-weight: 600;
}
.chip.more {
  color: var(--color-text-muted);
}

/* nodes: a glyph, a lamp, the load, the power, days up */
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}
.node {
  height: 52px;
  padding: 0 10px;
  display: grid;
  grid-template-columns: 32px 52px minmax(0, 1fr);
  grid-template-rows: 18px 18px;
  align-content: center;
  column-gap: 12px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
.node .glyph {
  grid-row: span 2;
  align-self: center;
}
.node .nm {
  grid-row: span 2;
  align-self: center;
  font-weight: 600;
}
.node .dt {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.node.off {
  color: var(--color-text-muted);
}
.glyph {
  width: 32px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
}
.glyph .led {
  fill: var(--color-term-ok);
  stroke: none;
}
.node.off .glyph .led {
  fill: var(--color-fill-strong);
}

/* audio: the line, our own level meter, the latest sleeves */
.audio .bd {
  display: flex;
  flex-direction: column;
}
.line {
  height: 18px;
  flex: none;
}
.line b {
  font-weight: 600;
}
.wait.line {
  height: 18px;
  place-items: center start;
  padding-left: 8px;
}
.meter {
  margin-top: 10px;
  height: 22px;
  flex: none;
  display: flex;
  align-items: flex-end;
  gap: 3px;
}
.meter i {
  width: 6px;
  height: 100%;
  background: var(--color-text);
  transform: scaleY(0.08);
  transform-origin: bottom;
}
.meter.on i {
  animation: level var(--d) var(--o) ease-in-out infinite alternate;
}
.watch.still .meter i,
.watch.still .ab {
  animation-play-state: paused;
}
@keyframes level {
  0% {
    transform: scaleY(0.15);
  }
  100% {
    transform: scaleY(1);
  }
}
.sleeves {
  margin-top: 14px;
  display: grid;
  grid-template-columns: repeat(8, 56px);
  gap: 8px;
  flex: none;
}
.sl {
  width: 56px;
  height: 56px;
  display: block;
}
.cap {
  margin: 12px 0 0;
  font-size: 11px;
  color: var(--color-text-secondary);
}
.cap a,
.cal a,
.by,
.fine a {
  color: var(--color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* the sky over Asakusa */
.wx {
  display: flex;
  align-items: center;
  gap: 12px;
}
.glyph.big {
  width: 36px;
  height: 36px;
  flex: none;
}
.tp {
  display: block;
  font: 600 24px/28px var(--font-body);
  letter-spacing: 0;
}
.wx .dt {
  font-size: 11px;
  color: var(--color-text-secondary);
}
.cal {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
}
.cal li {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cal .k {
  display: inline-block;
  min-width: 84px;
  margin-right: 8px;
  font: var(--type-label);
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
}
.by {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 12px;
  font-size: 10px;
  line-height: 16px;
  text-transform: none;
  letter-spacing: 0.02em;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.fine {
  margin-top: 12px;
  font: var(--type-label);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

@media (prefers-reduced-motion: reduce) {
  .ab.on,
  .meter.on i {
    animation: none;
  }
  .meter.on i {
    transform: scaleY(0.6);
  }
}
@media (max-width: 1100px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sky {
    order: 4;
  }
  .audio {
    order: 5;
  }
}
/* one column: the admin and the assets first, as they come */
@media (max-width: 720px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .audio {
    grid-column: auto;
  }
  .sky {
    order: 0;
  }
  .admin .bd {
    height: 166px;
  }
  .audio .bd {
    height: 272px;
  }
  .sleeves {
    grid-template-columns: repeat(4, 56px);
  }
}
/* links in the readouts get a finger's height without moving the lines, on a touch screen of any width */
@media (max-width: 720px), (pointer: coarse) {
  .cap a,
  .cal a {
    display: inline-block;
    padding: 13px 0;
    margin: -13px 0;
  }
  .cal li {
    overflow: visible;
  }
  .by {
    padding-top: 12px;
  }
}
</style>
