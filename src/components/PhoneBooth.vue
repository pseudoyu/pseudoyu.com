<script setup lang="ts">
import { ringing as called, useVisitor } from '~/logics/machine'

// Line 4: a payphone from the same maker as the CRT. Lift the handset and the two lines appear (the two Cal.com
// bookings on /chat); the keypad dials, and a few numbers get an answer. It rings on /chat, and wherever it is once
// the Machine calls (ring(): the visitor went quiet); picking up answers it
const props = defineProps<{ ringing?: boolean }>()
const { no } = useVisitor()
const ringing = computed(() => props.ringing || called.value)

const up = ref(false)
const dialed = ref('')
const lcd = computed(() => {
  if (up.value && !dialed.value)
    return 'CONNECTED'
  const d = dialed.value
  if (!d)
    return ringing.value ? 'RINGING' : '— — — —'
  if (d.slice(-4) === no.value)
    return 'THAT\'S YOU'
  if (d.slice(-3) === '911' || d.slice(-3) === '110')
    return 'NO. ONLY ME'
  if (d === '4')
    return 'LINE 4…'
  return d
})
const state = computed(() => up.value
  ? 'OFF HOOK'
  : ringing.value
    ? 'CALLING'
    : 'ON HOOK')
const ring = computed(() => ringing.value && !up.value && !dialed.value)
function lift() {
  called.value = false
  up.value = !up.value
  dialed.value = ''
}
function press(k: string) {
  dialed.value = (dialed.value + k).slice(-8)
}

// the coiled cord, drawn from the lifted handset's mouthpiece down to the socket at the foot of the cradle
function coil(ax: number, ay: number, cx: number, cy: number, bx: number, by: number) {
  const at = (t: number) => [
    (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx,
    (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by,
    2 * (1 - t) * (cx - ax) + 2 * t * (bx - cx),
    2 * (1 - t) * (cy - ay) + 2 * t * (by - cy),
  ]
  let len = 0
  for (let i = 1; i <= 50; i++) {
    const [x0, y0] = at((i - 1) / 50)
    const [x1, y1] = at(i / 50)
    len += Math.hypot(x1 - x0, y1 - y0)
  }
  // one loop every 5px of cord, each drawn as a small circle carried along the curve
  const n = Math.round(len / 5) * 10
  const pts: string[] = []
  for (let i = 0; i <= n; i++) {
    const [x, y, dx, dy] = at(i / n)
    const l = Math.hypot(dx, dy) || 1
    const a = i / 10 * 2 * Math.PI
    const o = Math.sin(a) * 4
    const f = (Math.cos(a) - 1) * 3
    pts.push(`${(x - dy / l * o + dx / l * f).toFixed(1)},${(y + dx / l * o + dy / l * f).toFixed(1)}`)
  }
  return `M${pts.join('L')}`
}
// the handset fills the cradle, so where its mouthpiece ends up depends on the phone's height (taller on a phone, for 44px keys)
const small = useMediaQuery('(max-width: 720px)')
const size = computed(() => small.value
  ? [260, 372]
  : [224, 296])
const cord = computed(() => {
  const [, h] = size.value
  const half = (h - 36) / 2
  const mx = 38 + half * Math.sin(Math.PI / 10) - 64
  const my = 18 + half + half * Math.cos(Math.PI / 10) - 26
  return coil(mx, my, mx - 40, h + 56, 38, h - 16)
})
const KEYS = '123456789*0#'
</script>

<template>
  <div class="booth">
    <div class="phone" :class="{ up, ring }">
      <span class="cradle" aria-hidden="true">
        <i class="hook" /><i class="sock" />
      </span>
      <svg v-if="up" class="cord" :viewBox="`0 0 ${size[0]} ${size[1]}`" aria-hidden="true"><path :d="cord" /></svg>
      <button class="handset" :aria-pressed="up" :aria-label="up ? 'Hang up' : 'Pick up line 4'" :data-lock="up ? 'hang up' : 'pick up line 4'" @click="lift">
        <span class="ear" /><span class="grip" /><span class="mouth" />
      </button>

      <div class="face">
        <div class="lab">
          <span class="name">PSEUDOYU</span>
          <span class="led" :class="{ on: up, blink: ring }" />
        </div>
        <div class="bezel">
          <div class="lcd" aria-live="polite">
            <span class="st"><span>LINE 4</span><span>{{ state }}</span></span>
            <span class="rd" :class="{ blink: ring }">{{ lcd }}</span>
          </div>
        </div>
        <div class="keys">
          <button v-for="k in KEYS" :key="k" class="key" :aria-label="`Dial ${k}`" @click="press(k)">
            {{ k }}
          </button>
        </div>
        <div class="lab foot">
          <span class="coin" aria-hidden="true" />
          <span class="name">LINE <i>4</i></span>
        </div>
      </div>
    </div>
    <div v-if="up" class="tbl call">
      <div class="tr head">
        <span>Line</span><span>Length</span>
      </div>
      <RouterLink class="tr" to="/chat#约个时间聊聊天" data-lock="cal.com · 10 min">
        <span>Chat</span><span class="u">10 min · free</span>
      </RouterLink>
      <RouterLink class="tr" to="/chat#预约咨询" data-lock="cal.com · 40 min">
        <span>Consulting</span><span class="u">40 min</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
/* the case is the CRT's: theme faces, one dark outline, a 2px bevel lit from the top-left */
.booth {
  --case-a: var(--face-a);
  --case-b: var(--face-b);
  --case-c: var(--color-fill-strong);
  --case-hi: var(--edge-hi);
  --case-lo: var(--edge-lo);
  --case-ink: var(--color-text-secondary);
  --w: 224px;
  --h: 296px;
  --key: 28px;
  width: var(--w);
}
.phone {
  position: relative;
  width: var(--w);
  height: var(--h);
  padding: 12px 12px 12px 76px;
  background: linear-gradient(170deg, var(--case-a), var(--case-b) 70%, var(--case-c));
  border: 1px solid var(--edge-k);
  box-shadow:
    inset 2px 2px var(--case-hi),
    inset -2px -2px var(--case-lo);
}
.face {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.lab {
  height: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
}
.lab.foot {
  margin-top: auto;
}
.name {
  font: 600 11px/1 var(--font-mono);
  letter-spacing: 0.2em;
  color: var(--case-ink);
  text-shadow: 0 1px var(--case-hi);
  white-space: nowrap;
}
.name i {
  font-style: normal;
  font-weight: 400;
}
.led {
  width: 8px;
  height: 8px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
}
.led.on,
.led.blink {
  background: var(--color-term-ok);
}
/* the display: the CRT's bezel and navy glass in small, flat, no glow */
.bezel {
  padding: 4px;
  background: linear-gradient(var(--color-primary-a), var(--color-title));
  border: 1px solid var(--color-primary-edge);
  box-shadow: var(--primary-raise);
}
.lcd {
  height: 44px;
  padding: 4px 8px 5px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: var(--color-term);
  border: 1px solid var(--color-term-edge);
  font-family: var(--font-mono);
  color: var(--color-term-text);
  overflow: hidden;
}
.st {
  display: flex;
  justify-content: space-between;
  font: 500 10px/12px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-term-dim);
}
.rd {
  font: 500 15px/20px var(--font-mono);
  letter-spacing: 0.06em;
  text-align: right;
  white-space: nowrap;
}
.blink {
  animation: blink 1s steps(1) infinite;
}
/* the keypad: the theme's button, square digits */
.keys {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.key {
  height: var(--key);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font: 500 13px/1 var(--font-mono);
  color: var(--color-text);
  background-color: var(--color-face);
  background-image: linear-gradient(var(--face-a), var(--face-b));
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
  cursor: pointer;
}
.key:hover {
  background-image: linear-gradient(var(--face-hover-a), var(--face-hover-b));
}
.key:active {
  background-image: none;
  background-color: var(--face-press);
  box-shadow: var(--press);
}
.coin {
  width: 30px;
  height: 6px;
  background: var(--color-title);
  border: 1px solid;
  border-color: var(--well-edge);
}
/* the cradle is a well in the case; the handset is black plastic and rests in it */
.cradle {
  position: absolute;
  left: 12px;
  top: 12px;
  bottom: 12px;
  width: 52px;
  background: var(--color-fill);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
.hook {
  position: absolute;
  left: 13px;
  top: 3px;
  width: 24px;
  height: 4px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
  transition: height 120ms;
}
.up .hook {
  height: 9px;
  background: linear-gradient(var(--face-a), var(--face-b));
  box-shadow: var(--raise);
}
.sock {
  position: absolute;
  left: 19px;
  bottom: 4px;
  width: 12px;
  height: 8px;
  background: var(--color-title);
  border: 1px solid;
  border-color: var(--well-edge);
}
.handset {
  position: absolute;
  left: 15px;
  top: 18px;
  bottom: 18px;
  z-index: 3;
  width: 46px;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: none;
  border: 0;
  cursor: pointer;
  transition: transform 160ms var(--ease-mark, ease-out);
}
.handset > span {
  display: block;
  background: linear-gradient(90deg, var(--color-primary-a), var(--color-primary-b));
  border: 1px solid var(--color-primary-edge);
  box-shadow: var(--primary-raise);
}
.ear,
.mouth {
  position: relative;
  z-index: 1;
  width: 46px;
  height: 44px;
}
.grip {
  width: 26px;
  flex: 1;
  margin: -1px 0;
}
/* speaker and microphone slots */
.ear::after,
.mouth::after {
  content: '';
  position: absolute;
  left: 11px;
  right: 11px;
  top: 14px;
  height: 13px;
  background: repeating-linear-gradient(180deg, var(--desk) 0 1px, transparent 1px 4px);
  opacity: 0.8;
}
/* at night the handset is a raised face with a line round it, not a hole in the cradle */
html.dark .handset > span {
  background: linear-gradient(90deg, var(--face-a), var(--face-b));
  border-color: var(--edge-k);
  box-shadow: inset 1px 1px var(--edge-hi);
}
html.dark :is(.ear, .mouth)::after {
  background: repeating-linear-gradient(180deg, var(--edge-k) 0 1px, transparent 1px 4px);
  opacity: 1;
}
.up .handset {
  transform: translate(-64px, -26px) rotate(-18deg);
  filter: drop-shadow(3px 3px 0 var(--edge-k));
}
/* four rings, then it waits */
.ring .handset {
  animation: ring 1.6s 4;
}
@keyframes ring {
  0%,
  55%,
  100% {
    transform: none;
  }
  60%,
  70%,
  80% {
    transform: rotate(-2deg);
  }
  65%,
  75%,
  85% {
    transform: rotate(2deg);
  }
}
.cord {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.cord path {
  fill: none;
  stroke: var(--color-primary-b);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.call {
  margin-top: 14px;
}
.call .tr {
  grid-template-columns: 1fr auto;
}
.call .u {
  font: 400 12px/20px var(--font-mono);
  color: var(--color-text-muted);
}
.call a.tr:hover .u {
  color: inherit;
}
@media (max-width: 720px) {
  .booth {
    --w: 260px;
    --h: 372px;
    --key: 44px;
  }
  .call .tr {
    min-height: 48px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .blink,
  .ring .handset {
    animation: none;
  }
  .handset,
  .hook {
    transition: none;
  }
}
</style>
