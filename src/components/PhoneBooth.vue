<script setup lang="ts">
import { useVisitor } from '~/logics/machine'

// Line 4: a payphone. Lift the handset and the two lines appear (the two Cal.com bookings on /chat);
// the keypad dials, and a few numbers get an answer
const props = defineProps<{ ringing?: boolean }>()
const { no } = useVisitor()

const up = ref(false)
const dialed = ref('')
const lcd = computed(() => {
  if (up.value && !dialed.value)
    return 'CONNECTED'
  const d = dialed.value
  if (!d)
    return '— — — —'
  if (d.slice(-4) === no.value)
    return 'THAT\'S YOU'
  if (d.slice(-3) === '911' || d.slice(-3) === '110')
    return 'NO. ONLY ME'
  if (d === '4')
    return 'LINE 4…'
  return d
})
function lift() {
  up.value = !up.value
  dialed.value = ''
}
function press(k: string) {
  dialed.value = (dialed.value + k).slice(-8)
}
</script>

<template>
  <div class="booth">
    <div class="phone" :class="{ up }">
      <span v-if="props.ringing && !up" class="ring">LINE 4 · RINGING</span>
      <button class="handset" :aria-pressed="up" :aria-label="up ? 'Hang up' : 'Pick up'" @click="lift" />
      <span class="cord" />
      <span class="coin" />
      <div class="top">
        LINE 4
      </div>
      <div class="lcd" aria-live="polite">
        {{ lcd }}
      </div>
      <div class="keys">
        <button v-for="k in '123456789*0#'" :key="k" :aria-label="`Dial ${k}`" @click="press(k)">
          {{ k }}
        </button>
      </div>
    </div>
    <div v-if="up" class="call">
      <RouterLink class="tr" to="/chat#约个时间聊聊天" data-lock="cal.com · 10 min">
        <span>Chat · 10 min</span><span class="u">free</span>
      </RouterLink>
      <RouterLink class="tr" to="/chat#预约咨询" data-lock="cal.com · 40 min">
        <span>Consulting</span><span class="u">40 min</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.booth {
  padding-left: 40px;
}
.phone {
  position: relative;
  width: 150px;
  height: 230px;
  padding: 14px 16px;
  background: linear-gradient(90deg, #4b4f52, #6d7275 40%, #43474a);
  border: 1px solid #1c1e20;
  box-shadow: inset 1px 1px #8b9194;
}
.top {
  padding: 4px 0;
  font: 600 9px/1 var(--font-mono);
  letter-spacing: 0.2em;
  color: #e2e2df;
  text-align: center;
  background: #1c1e20;
}
.lcd {
  margin: 10px 0 8px;
  height: 22px;
  padding: 0 6px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  overflow: hidden;
  white-space: nowrap;
  background: #9aa67b;
  box-shadow: inset 1px 1px #5c6448;
  font: 500 12px/1 var(--font-mono);
  letter-spacing: 0.08em;
  color: #23281a;
}
.keys {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}
.keys button {
  height: 20px;
  font: 600 11px/1 var(--font-mono);
  color: #1d1b17;
  background: linear-gradient(#e9e5da, #c6c0b0);
  border: 1px solid #1c1e20;
  box-shadow: inset 1px 1px #fff;
  cursor: pointer;
}
.keys button:hover {
  background: #f2e02a;
}
.keys button:active {
  box-shadow: inset 1px 1px #8c8471;
  transform: translateY(1px);
}
.coin {
  position: absolute;
  right: 8px;
  top: 40px;
  width: 4px;
  height: 22px;
  background: #111;
  box-shadow: 1px 0 #8b9194;
}
.handset {
  position: absolute;
  left: -22px;
  top: 24px;
  z-index: 2;
  width: 26px;
  height: 150px;
  padding: 0;
  background: linear-gradient(90deg, #1c1e20, #3a3e41 50%, #1c1e20);
  border: 1px solid #000;
  cursor: pointer;
  transform-origin: 50% 20%;
  transition: transform 380ms cubic-bezier(0.2, 0.9, 0.3, 1);
}
.handset::before,
.handset::after {
  content: '';
  position: absolute;
  left: -6px;
  width: 36px;
  height: 30px;
  background: inherit;
  border: 1px solid #000;
}
.handset::before {
  top: -4px;
}
.handset::after {
  bottom: -4px;
}
.handset:hover,
.handset:focus-visible {
  outline: none;
  box-shadow:
    0 0 0 2px var(--color-sel),
    0 0 0 3px var(--mark-key);
}
.up .handset {
  transform: translate(-40px, -16px) rotate(-28deg);
}
.cord {
  position: absolute;
  left: -6px;
  bottom: 18px;
  width: 18px;
  height: 40px;
  border-left: 2px dotted #1c1e20;
  border-bottom: 2px dotted #1c1e20;
}
.ring {
  position: absolute;
  left: -60px;
  top: -8px;
  z-index: 3;
  padding: 3px 6px;
  font: 600 10px/1 var(--font-mono);
  letter-spacing: 0.1em;
  background: var(--color-sel);
  color: var(--color-on-sel);
  white-space: nowrap;
  animation: shake 1.2s infinite;
}
@keyframes shake {
  0%,
  60%,
  100% {
    transform: none;
  }
  65% {
    transform: rotate(-4deg);
  }
  70% {
    transform: rotate(4deg);
  }
  75% {
    transform: rotate(-3deg);
  }
  80% {
    transform: rotate(2deg);
  }
}
.call {
  width: 190px;
  margin-top: 12px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
  padding: 1px;
}
.call .tr {
  grid-template-columns: 1fr auto;
  min-height: 28px;
  padding: 0 8px;
  font: 400 12px/18px var(--font-body);
}
@media (prefers-reduced-motion: reduce) {
  .ring {
    animation: none;
  }
  .handset {
    transition: none;
  }
}
</style>
