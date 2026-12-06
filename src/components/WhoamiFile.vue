<script setup lang="ts">
import type { VNode } from 'vue'
import projects from 'virtual:projects'
import { found } from '~/logics/finds'
import { machineRecords, reducedMotion, useDaily } from '~/logics/machine'
import { useNow } from '~/logics/now'
import { uptime } from '~/logics/uptime'

// Home's whoami as the Machine keeps it: the subject profile it pulls up on its ADMIN. On the left the capture and
// what it knows (the name blacked out until held or the name's first word is typed, the aliases, where, when last
// seen, the associates); on the right what it heard (Yu's own words, word for word, as an intercepted statement typed
// in on first sight), the simulation of the path that led here (the jobs up to the previous one, never the current),
// the channels it watches and the ones that fund the asset. City level only
const ALIASES = [
  'pseudoyu',
  'pseudo_yu',
  'pseudo.yu',
  'pseudoyulife',
]
// the associates it knows by sight: the partner, then the three cats in the order they came
const ASSOCIATES = [
  ['ASSET · PARTNER', 'Boyi'],
  ['ASSET · CAT', '捏捏'],
  ['ASSET · CAT', '饭饭'],
  ['ASSET · CAT', '团团'],
] as const
// the path taken, lit; under each stage the branches that ran beside it: the projects shipped in that time, a group of
// the projects list (/projects). At HKU the book (its record, the guide's launch, is from 2021, before Yu left in 2022)
const PATH: { role: string, name: string, href?: string, group?: string }[] = [
  {
    role: 'Origin',
    name: 'HKU',
    group: 'Books',
  },
  {
    role: 'Prior',
    name: 'RSS3',
    href: 'https://rss3.io',
    group: 'RSS3',
  },
  {
    role: 'Previously',
    name: 'edgeX Exchange',
    href: 'https://www.edgex.exchange/',
  },
]
const branches = (s: typeof PATH[number]) => (s.group && projects[s.group]) || []
// the simulations it ran, one a day since the first record; counted in Tokyo once the page is here
const records = machineRecords(useRouter().getRoutes())
const mounted = useMounted()
const runs = computed(() => mounted.value
  ? uptime(records).days.toLocaleString('en-US')
  : '·,···')
const NOW = [
  { role: 'Founder', name: 'Web3Insight', href: 'https://github.com/web3insight-ai/web3insight' },
  { role: 'Maintainer', name: 'RSSHub', href: 'https://github.com/DIYgod/RSSHub' },
]
const CHANNELS = [
  {
    name: 'GitHub',
    handle: '@pseudoyu',
    href: 'https://github.com/pseudoyu',
    icon: 'i-ri-github-line',
  },
  {
    name: 'Twitter',
    handle: '@pseudo_yu',
    href: 'https://x.com/pseudo_yu',
    icon: 'i-ri-twitter-x-line',
  },
  {
    name: 'Telegram',
    handle: '@pseudoyulife',
    href: 'https://t.me/s/pseudoyulife',
    icon: 'i-ri-telegram-line',
  },
  {
    name: '哔哩哔哩',
    handle: 'UID 5374948',
    href: 'https://space.bilibili.com/5374948',
    icon: 'i-ri-bilibili-line',
  },
  {
    name: 'YouTube',
    handle: '@pseudoyulife',
    href: 'https://www.youtube.com/@pseudoyulife',
    icon: 'i-ri-youtube-line',
  },
  {
    name: 'Mastodon',
    handle: '@pseudoyu@mas.to',
    href: 'https://mas.to/@pseudoyu',
    icon: 'i-ri-mastodon-line',
  },
  {
    name: 'Instagram',
    handle: '@pseudo.yu',
    href: 'https://www.instagram.com/pseudo.yu',
    icon: 'i-ri-instagram-line',
  },
  {
    name: 'Threads',
    handle: '@pseudo.yu',
    href: 'https://www.threads.net/@pseudo.yu',
    icon: 'i-ri-threads-line',
  },
  {
    name: 'Bluesky',
    handle: '@pseudoyu.bsky.social',
    href: 'https://bsky.app/profile/pseudoyu.bsky.social',
    icon: 'i-ri-bluesky-line',
  },
]
// the voiceprint: the statement's own words, in order, two or so to a bar, each bar as loud as their letters are many
// (read off the slot, so the server draws the same one)
const slots = useSlots()
function textOf(n: unknown): string {
  if (typeof n === 'string')
    return n.replace(/<[^>]+>/g, ' ')
  if (Array.isArray(n))
    return n.map(textOf).join(' ')
  const c = (n as VNode | null)?.children
  if (typeof c === 'string' || Array.isArray(c))
    return textOf(c)
  const slot = (c as { default?: () => unknown } | null)?.default
  return typeof slot === 'function'
    ? textOf(slot())
    : ''
}
const BARS = computed(() => {
  const words = textOf(slots.default?.()).split(/\s+/).filter(w => /\p{L}/u.test(w))
  const n = Math.min(72, words.length)
  const loud = Array.from({ length: n }, (_, i) => {
    const part = words.slice(Math.floor(i * words.length / n), Math.floor((i + 1) * words.length / n))
    return part.reduce((a, w) => a + w.length, 0) / part.length
  })
  const top = Math.max(...loud)
  return loud.map(v => Math.round((0.12 + 0.88 * v / top) * 100) / 100)
})

// About is /#whoami. On home the router's scroller puts a new address at the top (after its own tick, so this waits a
// task), and a second click is the same address to it, so no move at all. So here: when the hash arrives (a link, or the
// terminal's cd about), and on a click to it when it is already the address
function toFile() {
  document.getElementById('whoami')?.scrollIntoView({
    behavior: reducedMotion()
      ? 'auto'
      : 'smooth',
  })
}
const route = useRoute()
watch(() => route.hash, h => h === '#whoami' && setTimeout(toFile))
useEventListener(() => typeof document === 'undefined'
  ? null
  : document, 'click', (e: MouseEvent) => {
  if (route.hash !== '#whoami' || !e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey)
    return
  if ((e.target as Element | null)?.closest?.('a[href="/#whoami"]'))
    toFile()
})

// the match, off the capture's scan: confirmed, as the show prints it, with no figure it could not back
const cap = ref<{ scan: () => void }>()
const scanState = ref<'idle' | 'scan' | 'lock'>('idle')
const verify = computed(() => scanState.value === 'lock'
  ? 'Identity confirmed'
  : scanState.value === 'scan'
    ? 'Verifying identity'
    : 'Identity on file')

// last seen: the newest Daily post, as long ago as it was; dashes until it is in (the server draws those)
const daily = useDaily()
const lastSeen = computed(() => {
  const at = daily.value[0]?.datetime
  if (!at)
    return '--'
  const m = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60_000))
  return m < 60
    ? `${m}m ago`
    : m < 2880
      ? `${Math.round(m / 60)}h ago`
      : `${Math.round(m / 1440)}d ago`
})
// the agents the admin is running: a count, never what they do
const assoc = ref<HTMLElement>()
const { now } = useNow(assoc)
const agents = computed(() => now.value?.agents
  ? String(now.value.agents.n)
  : '--')

// the statement types itself in the first time it comes into sight: its letters are there from the start (nothing
// moves), only painted out by a text highlight that recedes. Already on screen when the page wakes (a cold /#whoami),
// with reduced motion, or where highlights don't exist, it is simply there
const profile = ref<HTMLElement>()
const st = ref<HTMLElement>()
const heard = ref(1)
const caret = ref<{ x: number, y: number, h: number } | null>(null)
const stamp = ref('---------- --:--')
const CPS = 340
let raf = 0
onMounted(() => {
  const el = st.value!
  const box = el.getBoundingClientRect()
  const inSight = box.top < innerHeight && box.bottom > 0
  const nodes: Text[] = []
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const n = walk.currentNode as Text
    if (n.data.trim())
      nodes.push(n)
  }
  const canType = !inSight && !reducedMotion() && 'highlights' in CSS && nodes.length > 0
  const hidden = new Range()
  if (canType) {
    heard.value = 0
    hidden.setStart(nodes[0], 0)
    hidden.setEnd(nodes.at(-1)!, nodes.at(-1)!.length)
    CSS.highlights.set('unheard', new Highlight(hidden))
  }
  const total = nodes.reduce((s, n) => s + n.length, 0)
  function type(t0: number) {
    let left = Math.floor((performance.now() - t0) / 1000 * CPS)
    heard.value = Math.min(1, left / total)
    for (const n of nodes) {
      if (left < n.length) {
        hidden.setStart(n, left)
        const one = new Range()
        one.setStart(n, left)
        one.setEnd(n, left + 1)
        const r = one.getBoundingClientRect()
        const b = el.getBoundingClientRect()
        caret.value = { x: r.left - b.left, y: r.top - b.top, h: r.height }
        raf = requestAnimationFrame(() => type(t0))
        return
      }
      left -= n.length
    }
    CSS.highlights.delete('unheard')
    caret.value = null
  }
  const { stop } = useIntersectionObserver(profile, ([e]) => {
    if (!e?.isIntersecting)
      return
    stop()
    const d = new Date()
    stamp.value = `${d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })} ${d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })}`
    cap.value?.scan()
    if (canType) {
      const t0 = performance.now()
      raf = requestAnimationFrame(() => type(t0))
    }
  }, { threshold: 0.15 })
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  if (typeof CSS !== 'undefined' && 'highlights' in CSS)
    CSS.highlights.delete('unheard')
})
</script>

<template>
  <div ref="profile" class="pf">
    <div class="wbar">
      <span>Profile · Admin</span>
      <span class="grow" />
      <span class="meta vf" :class="{ ok: scanState === 'lock' }">{{ verify }}</span>
      <span class="meta subj">Admin 001</span>
    </div>
    <div class="bd">
      <div class="left">
        <AdminScan ref="cap" @state="(s: 'idle' | 'scan' | 'lock') => scanState = s" />
        <dl class="id">
          <dt>Designation</dt>
          <dd><span class="tg">ADMIN</span></dd>
          <dt>True name</dt>
          <dd class="nm">
            <RedactBar :lines="['Access denied', 'I protect admin']" label="True name" word="pseudo" @open="found('declassified')" />
          </dd>
          <dt>Aliases</dt>
          <dd>
            <span class="als">{{ ALIASES.join(' · ') }}</span>
            <span class="aside">Pseudo-, every one of them</span>
          </dd>
          <dt>Status</dt>
          <dd class="mono">
            ACTIVE
          </dd>
          <dt>Location</dt>
          <dd class="mono">
            ASAKUSA, TOKYO
          </dd>
          <dt>Last seen</dt>
          <dd class="mono">
            <RouterLink class="a seen" to="/daily">
              {{ lastSeen.toUpperCase() }} · DAILY
            </RouterLink>
          </dd>
          <dt>Threat</dt>
          <dd class="mono">
            NONE
          </dd>
          <dt>Relevance</dt>
          <dd class="mono">
            ALWAYS
          </dd>
          <dt>Mail</dt>
          <dd class="mono ml">
            pseudoyu<span i-carbon-at />connect.hku.hk
          </dd>
        </dl>
        <div ref="assoc" class="blk">
          <div class="hd">
            <span>Known associates</span>
          </div>
          <div class="asc">
            <div class="bxs">
              <span v-for="[tag, name] in ASSOCIATES" :key="name" class="bx"><b>{{ tag }}</b>{{ name }}</span>
            </div>
            <dl class="id">
              <dt>Agents</dt>
              <dd class="mono">
                {{ agents }} RUNNING
              </dd>
              <dt>Friends</dt>
              <dd class="mono">
                <RouterLink class="a" to="/friends">
                  ON FILE
                </RouterLink>
              </dd>
            </dl>
          </div>
        </div>
      </div>

      <div class="right">
        <div class="blk">
          <div class="hd">
            <span>Intercepted statement</span><span class="r">{{ stamp }} JST</span>
          </div>
          <div class="vp" aria-hidden="true">
            <span class="who">VOICEPRINT · ADMIN</span>
            <svg :viewBox="`0 0 ${BARS.length * 4} 24`" preserveAspectRatio="none" focusable="false">
              <rect v-for="(v, i) in BARS" :key="i" :x="i * 4" :y="12 - v * 11" width="2.4" :height="v * 22" :class="{ on: i / BARS.length < heard }" />
            </svg>
          </div>
          <div ref="st" class="st">
            <slot />
            <span v-if="caret" class="caret" aria-hidden="true" :style="{ transform: `translate(${caret.x}px, ${caret.y}px)`, height: `${caret.h}px` }" />
          </div>
        </div>

        <div class="blk">
          <div class="hd">
            <span>Prior identities</span><span class="r" title="One a day since R-001">Simulations run {{ runs }} · taken 1</span>
          </div>
          <ol class="tree">
            <li v-for="s in PATH" :key="s.name">
              <span class="role">{{ s.role }}</span>
              <a v-if="s.href" class="nd" :href="s.href" target="_blank" rel="noopener">{{ s.name }}</a>
              <span v-else class="nd">{{ s.name }}</span>
              <span v-for="a in branches(s)" :key="a" class="alt" title="Shipped beside it, from the projects list"><span>{{ a }}</span></span>
            </li>
            <li class="fork">
              <template v-for="(s, i) in NOW" :key="s.name">
                <span class="role">{{ s.role }}</span>
                <a class="nd" :class="{ n2: i }" :href="s.href" target="_blank" rel="noopener">{{ s.name }}</a>
              </template>
            </li>
          </ol>
          <p class="chess">
            More games of chess than atoms in the universe. One was played
          </p>
        </div>

        <div class="blk">
          <div class="hd">
            <span>Known channels</span><span class="r">{{ CHANNELS.length }} tapped</span>
          </div>
          <ul class="chs">
            <li v-for="(c, i) in CHANNELS" :key="c.href">
              <a class="ch" :href="c.href" target="_blank" rel="noopener">
                <span class="ic" :class="c.icon" />
                <span class="cn">{{ c.name }}</span>
                <span class="no">CH {{ String(i + 1).padStart(2, '0') }}</span>
                <span class="hn">{{ c.handle }}</span>
                <span class="tp"><i />TAPPED</span>
              </a>
            </li>
          </ul>
        </div>

        <div class="blk">
          <div class="hd">
            <span>Asset support</span>
          </div>
          <slot name="support" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* the profile: a window inside the page, as the record under it is */
.pf {
  margin-top: 6px;
  background: var(--color-bg);
  border: 1px solid var(--edge-k);
  box-shadow:
    var(--raise),
    2px 2px 0 var(--win-drop);
}
.wbar .grow {
  flex: 1;
}
/* the verdict's room is its longest wording (22 letters, mono, spaced), so the bar never moves */
.vf {
  min-width: calc(22 * (1ch + 0.06em));
  text-align: right;
}
.vf.ok {
  color: var(--bar-text);
}
.bd {
  padding: 24px;
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 32px 40px;
  align-items: start;
}
.left,
.right {
  min-width: 0;
  display: grid;
  gap: 28px;
  align-content: start;
}
.left {
  gap: 20px;
}
/* a block's head: a mono label on a hairline, its reading on the right */
.hd {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 6px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--hair);
  font: 600 11px/16px var(--font-mono);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-text);
}
.hd .r {
  font-weight: 500;
  color: var(--color-text-muted);
  white-space: nowrap;
}
/* a ledger: each line on a hairline, the label in the site's sans and muted, the value in mono, so the two columns
   never read as one run of capitals */
.id {
  margin: 0;
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  column-gap: 16px;
  font: var(--type-data);
}
.id dt,
.id dd {
  padding: 3px 0;
  border-top: 1px solid var(--hair);
}
.id dt:first-of-type,
.id dt:first-of-type + dd {
  border-top: 0;
}
.id dt {
  font: 500 11px/20px var(--font-body);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.id dd {
  margin: 0;
  min-width: 0;
}
.mono {
  font: 500 12px/20px var(--font-mono);
  letter-spacing: 0.06em;
}
.tg {
  padding: 0 6px;
  font: 600 11px/18px var(--font-mono);
  letter-spacing: 0.1em;
  background: var(--mark);
  color: #0a0a0a;
}
.als {
  display: block;
  font: 500 12px/20px var(--font-mono);
}
.aside {
  display: block;
  font: 400 11px/16px var(--font-mono);
  color: var(--color-text-muted);
}
.ml {
  letter-spacing: 0;
  overflow-wrap: anywhere;
}
.ml [i-carbon-at] {
  vertical-align: -2px;
}
.seen {
  font: inherit;
  letter-spacing: inherit;
}
/* the associates the Machine knows by sight: Boyi and the three cats */
.asc {
  display: grid;
  gap: 14px;
}
/* each in its identity box, a row of them, as wide as the longest tag so all four match */
/* a box's label hangs 16px over it, all of its margin: rows wrapped under one another keep 8px clear of the box above */
.bxs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}
.asc .id {
  grid-template-columns: 72px minmax(0, 1fr);
}
/* as wide as its label at least, so the label never hangs past it */
.bx {
  position: relative;
  margin-top: 16px;
  min-width: 116px;
  padding: 8px 14px;
  text-align: center;
  font: 600 15px/20px var(--font-body);
  color: var(--color-text);
  --m: var(--mark);
  --l: 8px;
  --t: 2px;
  border: 1px solid color-mix(in srgb, var(--mark) 70%, transparent);
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 0 0 / var(--t) var(--l),
    linear-gradient(var(--m), var(--m)) 100% 0 / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 100% 0 / var(--t) var(--l),
    linear-gradient(var(--m), var(--m)) 0 100% / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 0 100% / var(--t) var(--l),
    linear-gradient(var(--m), var(--m)) 100% 100% / var(--l) var(--t),
    linear-gradient(var(--m), var(--m)) 100% 100% / var(--t) var(--l);
  background-repeat: no-repeat;
}
.bx b {
  position: absolute;
  left: -1px;
  bottom: calc(100% + 2px);
  padding: 0 4px;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  background: var(--mark);
  color: #0a0a0a;
}

/* the statement: a voiceprint strip, then the words as heard */
.vp {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.who {
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
}
.vp svg {
  width: 100%;
  height: 24px;
  display: block;
}
.vp rect {
  fill: color-mix(in srgb, var(--color-text) 28%, transparent);
}
.vp rect.on {
  fill: var(--color-text);
}
.st {
  position: relative;
  padding-left: 14px;
  border-left: 2px solid var(--color-text);
}
.st :slotted(.lead) {
  margin: 0;
  font: var(--type-title);
  color: var(--color-text);
}
.st :slotted(.prose) {
  margin: 14px 0 0;
  max-width: 40.8em; /* 68 Plex digits, in em so the measure stays put when Plex arrives */
}
.st :slotted(.prose > :first-child) {
  margin-top: 0;
}
.caret {
  position: absolute;
  left: 0;
  top: 0;
  width: 0.55em;
  background: var(--color-text);
  pointer-events: none;
}

/* the path: the stages taken in a lit line, each with the branches that ran beside it under it */
.tree {
  --gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 var(--gap);
}
.tree li {
  position: relative;
  display: grid;
  align-content: start;
  gap: 4px;
}
.role {
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.nd {
  position: relative;
  height: 32px;
  padding: 0 10px;
  display: flex;
  align-items: center;
  font: 500 12.5px/1 var(--font-mono);
  color: var(--color-term-text);
  background: var(--color-term);
  border: 1px solid var(--edge-k);
  text-decoration: none;
  white-space: nowrap;
}
.alt > span {
  overflow: hidden;
  text-overflow: ellipsis;
}
a.nd:hover {
  background: var(--color-term-edge);
}
/* the lit line into each stage, at the node's middle (the role label and gap above it: 16 + 4 + 16) */
.tree li + li::before {
  content: '';
  position: absolute;
  top: 36px;
  left: calc(-1 * var(--gap));
  width: var(--gap);
  border-top: 2px solid var(--color-text);
}
/* the second branch taken: down from the line (36px) to the node under's middle (92px) */
.fork .n2 {
  overflow: visible;
}
.fork .n2::after {
  content: '';
  position: absolute;
  right: calc(100% + 1px);
  bottom: calc(50% - 1px);
  width: calc(var(--gap) / 2);
  height: 57px;
  border-left: 2px solid var(--color-text);
  border-bottom: 2px solid var(--color-text);
}
.alt {
  position: relative;
  margin: 4px 0 0 14px;
  height: 26px;
  padding: 0 8px;
  display: flex;
  align-items: center;
  font: 400 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  border: 1px dashed var(--edge-lo);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.alt::before {
  content: '';
  position: absolute;
  right: calc(100% + 1px);
  bottom: 50%;
  width: 8px;
  height: 22px;
  border-left: 1px dashed var(--edge-lo);
  border-bottom: 1px dashed var(--edge-lo);
}
.chess {
  margin: 12px 0 0;
  font: 400 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

/* the channels: a tile each, its handle and that it is watched */
.chs {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.ch {
  height: 52px;
  padding: 0 10px;
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  grid-template-rows: 20px 16px;
  align-content: center;
  column-gap: 8px;
  color: var(--color-text);
  text-decoration: none;
  background: var(--color-surface);
  border: 1px solid var(--edge-lo);
  transition: border-color 120ms;
}
.ch:hover {
  border-color: var(--edge-k);
}
.ic {
  align-self: center;
  width: 16px;
  height: 16px;
}
.cn {
  font: 500 13.5px/20px var(--font-body);
}
.no,
.tp {
  font: 500 10px/16px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  text-align: right;
}
.no {
  line-height: 20px;
}
.hn {
  grid-column: 2;
  font: 400 11px/16px var(--font-mono);
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tp i {
  display: inline-block;
  width: 5px;
  height: 5px;
  margin: 0 5px 1px 0;
  background: var(--color-text);
}

/* the sponsors, as the asset's support lines */
.blk :slotted(.acts) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.blk :slotted(.acts .note) {
  width: 100%;
  margin: 0;
  max-width: 40.8em;
}

/* 961 to 1100 the capture column narrows; under that the capture and its rows sit beside the rest until a phone */
@media (max-width: 1100px) {
  .bd {
    grid-template-columns: 280px minmax(0, 1fr);
    gap: 32px 28px;
  }
}
/* from 900 down the profile stacks: the capture and what the Machine knows first, then the rest at full width; while
   there is room, the capture sits beside its rows */
@media (max-width: 900px) {
  .bd {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (min-width: 600px) and (max-width: 900px) {
  .left {
    grid-template-columns: minmax(0, 280px) minmax(0, 1fr);
    gap: 20px 28px;
  }
  .left > :first-child {
    grid-row: span 2;
  }
}
/* where the column is narrow, the path runs down instead of across, and the channels go two abreast */
.right .blk {
  container-type: inline-size;
}
@container (width < 600px) {
  .tree {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding-left: 18px;
    border-left: 2px solid var(--color-text);
    margin-left: 5px;
  }
  .tree li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    padding-bottom: 12px;
  }
  .tree li:last-child {
    padding-bottom: 0;
  }
  .tree .role {
    flex-basis: 100%;
  }
  .tree li::before,
  .tree li + li::before {
    content: '';
    position: absolute;
    top: 36px;
    left: -18px;
    width: 18px;
    border-top: 2px solid var(--color-text);
  }
  .alt {
    margin: 0;
  }
  .alt::before,
  .fork .n2::after {
    display: none;
  }
  .fork .n2::before {
    content: '';
    position: absolute;
    top: calc(50% - 1px);
    right: calc(100% + 1px);
    width: 18px;
    border-top: 2px solid var(--color-text);
  }
  .chs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
/* two abreast on a phone a tile is too narrow for the handle beside TAPPED: the handle takes the whole line (the block's
   head already says all nine are tapped) */
@container (width < 440px) {
  .ch .tp {
    display: none;
  }
  .hn {
    grid-column: 2 / span 2;
  }
}
@media (max-width: 720px) {
  .bd {
    padding: 16px;
  }
  .left :deep(.cap-w) {
    max-width: 420px;
  }
  .subj {
    display: none;
  }
}
@media (pointer: coarse) {
  .id .a,
  .tree a.nd,
  .ch {
    min-height: 44px;
  }
  .id .a {
    display: inline-flex;
    align-items: center;
  }
  .id dd:has(.rdw) {
    min-height: 44px;
    display: flex;
    align-items: center;
  }
  .blk :slotted(.acts .btn) {
    height: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ch {
    transition: none;
  }
}
</style>

<style>
/* the statement's letters not yet heard: there, so nothing moves, only not painted */
::highlight(unheard) {
  color: transparent;
  text-decoration-color: transparent;
}
</style>
