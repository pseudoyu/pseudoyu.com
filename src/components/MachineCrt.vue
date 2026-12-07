<script setup lang="ts">
import type { TermLine } from '~/logics/crt'
import { lowPower, watchBattery } from '~/logics/battery'
import { blockOf, createTerminal } from '~/logics/crt'
import { bootLines, isPhrase, openLines } from '~/logics/crt-extras'
import { spelled, swipeTo, topTopics, yearsOf } from '~/logics/crt-intent'
import { morse } from '~/logics/eggs'
import { nextIntercept, swipeOf } from '~/logics/eggs-more'
import { complete, isFound } from '~/logics/finds'
import { CAMS } from '~/logics/house'
import { openAt } from '~/logics/locate'
import { crtFocus, crtRun, dailyText, jst, machineRecords, onCrt, reducedMotion, terminalOpen, useDaily, useVisitor } from '~/logics/machine'
import { firstBoot } from '~/logics/show'
import { feedLive } from '~/logics/sky'
import { buzz, sfx } from '~/logics/sound'
import { dailyAt } from '../../api/daily/_shared'

// The one glowing thing on the site: a beige CRT with a terminal and three more channels. Every control on it does one
// thing: YEAR and TOPIC tune the archive, the channel buttons switch the picture, SIMULATE picks a record, the lamp says
// whether the visitor is relevant, FULL gives the terminal the whole screen. Everything it shows is real.
// "can you hear me?" (typed here, or anywhere through terminalOpen) also takes the whole screen; esc gives it back.
// `full` is the CRT a page without one mounts just for that, already full
const props = withDefaults(defineProps<{ h?: number, full?: boolean }>(), { h: 290 })
// the first boot's card (ShowFrame), up before the boot text
const card = ref(false)

const router = useRouter()
const records = machineRecords(router.getRoutes())
const { no, number, cls, read, relevant } = useVisitor()
const daily = useDaily()

const root = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const visible = useElementVisibility(root)
const reduce = ref(false)

// ---- the picture ----
const ch = ref(1)
// channel 3's camera, 0..5
const cam = ref(0)
const degaussing = ref(false)
// POWER: off, the tube is dark and only the power key answers
const on = ref(true)
// 'off' while it folds, 'on' while it comes back with a little overshoot
const pwrAnim = ref<'' | 'off' | 'on'>('')

// ---- the terminal: src/logics/crt.ts ----
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const t = setTimeout(() => {
    timers.delete(t)
    fn()
  }, ms)
  timers.add(t)
}
// the first visit's opening is typing: any key, wherever the focus is, shows it whole (crt-extras.ts openLines)
let opening = false
const term = createTerminal({
  records,
  no: number,
  cls,
  read,
  go: p => router.push(p),
  channel(n, c) {
    // a camera by number stays on channel 3; 3 again on channel 3 is the next camera
    if (c == null)
      return hidden(n)
    cam.value = c
    if (ch.value !== 3)
      setCh(3)
  },
  reduce: () => reduce.value,
  hear: said => hear(said),
  bootLines: () => bootLines(records),
  openLines: () => {
    const l = openLines(records)
    opening = l.length > 0
    return l
  },
  phrase: isPhrase,
  blackout: ms => blackout(ms),
})
// the hidden channels: 5, ADMIN NOTES, once relevant or the cipher is broken; 0, the debrief, once every anomaly is found
const notesOpen = computed(() => relevant.value || isFound('cipher') || complete.value)
function hidden(n: number) {
  if (n === 5 && !notesOpen.value)
    return term.type(['CHANNEL 5 IS LOCKED. FINISH THREE RECORDS, OR BREAK THE CIPHER.'], 'd')
  if (n === 0 && !complete.value)
    return term.type(['THERE IS NO CHANNEL 0.'], 'd')
  setCh(n)
}
const { lines, cmd, picks, sel, offered } = term
watch(offered, v => v && (opening = false))

// ---- the prompt: the real input is invisible over the last line; the line draws what is typed, the block on the caret
const scroller = ref<HTMLElement>()
const caret = ref(0)
const focused = ref(false)
function track() {
  requestAnimationFrame(() => {
    const el = input.value
    caret.value = el
      ? (el.selectionDirection === 'backward'
          ? el.selectionStart
          : el.selectionEnd) ?? cmd.value.length
      : 0
  })
}
watch(cmd, track)
// the empty prompt suggests what could be asked, a new one every 4 s until the prompt has the keys; Tab takes it
const GHOSTS = [
  'posts about rsshub',
  '2023',
  '照片',
  'where do you live?',
]
const gi = ref(0)
useIntervalFn(() => {
  if (!focused.value && !reduce.value && visible.value && !cmd.value)
    gi.value = (gi.value + 1) % GHOSTS.length
}, 4000)
// the newest line stays in view unless the visitor has scrolled back; typing brings it back
let stuck = true
// lines above the glass: its top line fades, so a half-cut line never shows
const cut = ref(false)
function onScroll() {
  const s = scroller.value!
  stuck = s.scrollHeight - s.scrollTop - s.clientHeight < 8
  cut.value = s.scrollTop > 0
}
function toEnd() {
  stuck = true
  nextTick(() => {
    const s = scroller.value
    if (!s)
      return
    s.scrollTop = s.scrollHeight
    cut.value = s.scrollTop > 0
  })
}
// a LOCATE answer taller than the glass opens on its question and subject line, the frames under them, once; the rows
// below are a scroll away (openAt). Anything asked after it follows the foot again
let opened: TermLine | null = null
function follow() {
  const ls = lines.value
  if (ls.at(-1)?.p)
    stuck = true
  const at = openAt(ls)
  const s = scroller.value
  if (!stuck || !s)
    return
  if (at < 0 || ls[at] === opened)
    return toEnd()
  const heads = s.querySelectorAll<HTMLElement>('.ln.locus')
  const head = heads[heads.length - 1]
  const el = ls[at].p
    ? head?.previousElementSibling as HTMLElement | null
    : head
  if (!el)
    return toEnd()
  opened = ls[at]
  if (el.offsetTop < s.scrollHeight - s.clientHeight) {
    stuck = false
    s.scrollTop = el.offsetTop
    cut.value = s.scrollTop > 0
  }
  else {
    toEnd()
  }
}
watch([lines, cmd, picks], follow, { deep: true, flush: 'post' })
function onKey(e: KeyboardEvent) {
  if (e.key === 'Tab' && !cmd.value && !e.shiftKey) {
    e.preventDefault()
    cmd.value = GHOSTS[gi.value]
    return
  }
  term.key(e)
  if (!e.metaKey && !e.ctrlKey && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter')) {
    sfx(e.key === 'Enter'
      ? 'key'
      : 'type')
  }
  if (!e.metaKey && !e.ctrlKey && e.key !== 'Shift')
    toEnd()
  track()
}
// lines pasted together run one after another; the last stays at the prompt
function onPaste(e: ClipboardEvent) {
  const ls = (e.clipboardData?.getData('text') ?? '').split(/\r?\n/)
  if (ls.length < 2)
    return
  e.preventDefault()
  ls[0] = cmd.value + ls[0]
  cmd.value = ls.pop()!
  ls.forEach(l => term.submit(l))
}
// a click on the glass shows what is typing at once and gives the prompt the keys, unless it ended a text selection
// a swipe across the glass just changed the channel (below): the tap it ends with types nothing
let swiped = false
function onGlass() {
  if (ch.value !== 1 || swiped)
    return
  term.skip()
  if (getSelection()?.isCollapsed !== false)
    input.value?.focus({ preventScroll: true })
}
// one of the boot's questions, clicked or tapped: asked as if typed
const pickEls = ref<HTMLButtonElement[]>([])
function ask(q: string) {
  term.skip()
  cmd.value = ''
  sel.value = -1
  term.submit(q)
  input.value?.focus({ preventScroll: true })
}
// on the questions themselves the arrows move between them; past either end, back to the prompt
function pickKey(e: KeyboardEvent, i: number) {
  const to = e.key === 'ArrowDown'
    ? i + 1
    : e.key === 'ArrowUp'
      ? i - 1
      : null
  if (to == null)
    return
  e.preventDefault()
  if (to < 0 || to >= picks.value.length)
    input.value?.focus({ preventScroll: true })
  else
    pickEls.value[to]?.focus()
}

// a letter typed anywhere on the set but the prompt (a channel button, a knob): the terminal, the letter at its prompt.
// It goes no further, so M or G there is a letter, not the site's shortcut as well (MachineLayer.vue)
function onSetKey(e: KeyboardEvent) {
  if (e.target === input.value || e.key.length !== 1 || e.key === ' ' || e.metaKey || e.ctrlKey || e.altKey)
    return
  e.stopPropagation()
  if (!on.value)
    return
  e.preventDefault()
  if (ch.value !== 1)
    setCh(1)
  cmd.value += e.key
  nextTick(() => input.value?.focus({ preventScroll: true }))
}

function stopAll() {
  timers.forEach(clearTimeout)
  timers.clear()
  term.stop()
}

// ---- the whole screen: same terminal, same commands, bigger glass ----
const big = ref(!!props.full)
// it opens typing what it has to say in about a second and a half; a key or a click shows it all at once
function hear(said = term.heard()) {
  big.value = true
  terminalOpen.value = true
  if (ch.value !== 1)
    setCh(1)
  stopAll()
  term.clear()
  term.type(said, undefined, undefined, 1500)
  nextTick(() => input.value?.focus({ preventScroll: true }))
}
// FULL: the terminal as it is, on the whole screen
function full() {
  big.value = true
  terminalOpen.value = true
  if (ch.value !== 1)
    setCh(1)
  toEnd()
  nextTick(() => input.value?.focus({ preventScroll: true }))
}
function leave() {
  big.value = false
  terminalOpen.value = false
}
watch(terminalOpen, (v) => {
  if (v && !big.value)
    hear()
  else if (!v && big.value)
    big.value = false
})
watch(big, (v) => {
  document.documentElement.style.overflow = v ? 'hidden' : ''
})
useEventListener('keydown', (e: KeyboardEvent) => {
  if (opening && !big.value) {
    opening = false
    term.skip()
  }
  if (!big.value)
    return
  if (e.key === 'Escape')
    leave()
  // Enter in the prompt runs a command, and is the very key that asked "can you hear me?"
  else if (!(e.key === 'Enter' && e.target === input.value))
    term.skip()
})

// ---- channel 2: Daily, as it comes in: every intercept the API sends, newest on top, the glass scrolls past those it
// can't hold ----
const dailyShown = ref(0)
const dailyRows = computed(() => daily.value.map(p => ({
  id: p.id,
  at: jst(p.datetime),
  t: dailyText(p),
})))
function reveal() {
  if (ch.value !== 2)
    return
  if (dailyShown.value < dailyRows.value.length) {
    dailyShown.value++
    sfx('rx')
  }
  later(reveal, reduce.value ? 0 : 70)
}

// ---- channel 3: the house cameras, stills from heyanpo's 3D; on channel 3 already, 3 again is the next one ----
// once a second: useNow's own clock is a frame loop, and it takes no `interval`
const now = useNow({
  scheduler: cb => useIntervalFn(cb, 1000),
})
const camNow = computed(() => CAMS[cam.value])
// channel 2's foot, a TV's NOW and NEXT (ryOS's TV app) as the Machine forecasts: how long since the last intercept,
// and the Tokyo hour the feed speaks in most, with its share (eggs-more's nextIntercept)
const forecast = computed(() => nextIntercept(daily.value.map(p => p.datetime), now.value))
// Tokyo time, whatever the visitor's clock says
const stamp = computed(() => `${jst(now.value.toISOString()).slice(0, 19).replace('T', ' ')} JST`)

// between two pictures the set tunes: a burst of snow, the picture rolling and its brightness dropping out, a quarter
// of a second; the new picture is already under it
const snowing = ref(false)
let tuneT: ReturnType<typeof setTimeout> | undefined
function tune() {
  // the tube coming on has its own way in
  if (pwrAnim.value || !on.value)
    return
  sfx('static')
  if (reduce.value)
    return
  snowing.value = false
  clearTimeout(tuneT)
  requestAnimationFrame(() => {
    snowing.value = true
    tuneT = setTimeout(() => snowing.value = false, 260)
  })
}

let started = false
/** `type`: channel 1 takes the keys; not when a finger swiped there, which would bring up a phone's keyboard */
function setCh(n: number, next = true, type = true) {
  stopAll()
  if (started && (n !== ch.value || (next && n === 3)))
    tune()
  if (next && n === 3 && ch.value === 3)
    cam.value = (cam.value + 1) % CAMS.length
  ch.value = n
  if (n === 1 && type) {
    nextTick(() => {
      if (started)
        input.value?.focus({ preventScroll: true })
    })
  }
  if (n === 2) {
    dailyShown.value = 0
    reveal()
  }
}

function degauss() {
  sfx('degauss')
  degaussing.value = false
  requestAnimationFrame(() => {
    degaussing.value = true
    setTimeout(() => {
      degaussing.value = false
    }, 780)
  })
}
// SIMULATE: `random`, typed for the visitor, the picture wobbling as it starts
function simulate() {
  if (ch.value !== 1)
    setCh(1)
  if (!reduce.value)
    degauss()
  term.skip()
  term.submit('random')
}

// ---- the lamp: lit once the visitor is a person of interest (three records read); the first time, the screen says so ----
const lit = useLocalStorage('machine.lamp', false)
watch(relevant, (v) => {
  if (v && !lit.value) {
    lit.value = true
    term.type([`VISITOR ${no.value} IS NOW A PERSON OF INTEREST. THE LAMP IS LIT.`, 'CHANNEL 5 · ADMIN NOTES · UNLOCKED.'], 'ok')
  }
})
// a minute without a move, the lamp blinks the visitor's number in Morse, once a visit; null when it is not signalling
const blink = ref<boolean | null>(null)
const { idle: still } = useIdle(60_000)
let signalled = false
let blinkT: ReturnType<typeof setTimeout> | undefined
watch(still, (v) => {
  if (!v || signalled || reduce.value || !visible.value || !/\d/.test(no.value))
    return
  signalled = true
  const steps = morse(no.value)
  let i = 0
  const step = () => {
    const s = steps[i++]
    blink.value = s ? s[0] : null
    if (s)
      blinkT = setTimeout(step, s[1])
  }
  step()
})
onUnmounted(() => clearTimeout(blinkT))

// ---- the set: its plate and sticker carry the live record count; POWER folds the picture to a line, then a dot ----
const MODEL = `MM-${records.length}`
const since = records.at(-1)?.date.slice(0, 10) ?? ''
// the last of the phosphor once it is off: a dot in the middle of the dark tube, dying for a second
const ember = ref(false)
function fold() {
  sfx('off')
  pwrAnim.value = reduce.value ? '' : 'off'
  later(() => {
    on.value = false
    pwrAnim.value = ''
    ember.value = !reduce.value
    later(() => ember.value = false, 1100)
  }, reduce.value ? 0 : 300)
}
function power() {
  const was = on.value
  stopAll()
  if (was) {
    if (big.value)
      leave()
    fold()
  }
  else {
    ember.value = false
    sfx('on')
    on.value = true
    pwrAnim.value = reduce.value ? '' : 'on'
    // the channel first: it stops the set's timers, this one too
    if (ch.value !== 1)
      setCh(1)
    later(() => pwrAnim.value = '', 340)
    term.clear()
    term.boot()
    // the set coming on lights the nearest camera on the map round the window
    feedLive()
  }
}
// the picture drops out for a while and comes back by itself, nothing lost (northern lights)
function blackout(ms: number) {
  if (!on.value)
    return
  fold()
  later(() => {
    ember.value = false
    sfx('on')
    on.value = true
    pwrAnim.value = reduce.value ? '' : 'on'
    later(() => pwrAnim.value = '', 340)
  }, ms + (reduce.value ? 0 : 300))
}
// a key on the panel pressed: it clicks going down and coming up (dead or not: it is a key), and a short flash on the
// glass, the way a relay kicks the tube. Enter or space on one has no press: its click sounds it
const KEY = '.key, .ch'
function press(e: PointerEvent) {
  const k = (e.target as Element).closest(KEY)
  if (k && e.button === 0) {
    sfx(k.classList.contains('pwr')
      ? 'latch'
      : 'key')
  }
  kick()
}
function unpress(e: PointerEvent) {
  const k = (e.target as Element).closest(KEY)
  if (k && !k.classList.contains('pwr'))
    sfx('keyUp')
}
function keyed(e: MouseEvent) {
  const k = (e.target as Element).closest(KEY)
  if (k && e.detail === 0) {
    sfx(k.classList.contains('pwr')
      ? 'latch'
      : 'key')
    kick()
  }
}
const flash = ref(false)
function kick() {
  if (reduce.value || !on.value)
    return
  flash.value = true
  // not on the set's own timers: the power key's stopAll would cancel it and leave the glass lit
  setTimeout(() => flash.value = false, 90)
}
// the set leans at most 3° toward a mouse over it, on a critically damped spring, and settles back when it leaves; never
// on touch, under reduced motion or full screen. Written straight to the element: no re-render a frame
const fine = useMediaQuery('(hover: hover) and (pointer: fine)')
const TILT = 3
let tx = 0
let ty = 0
let rx = 0
let ry = 0
let vx = 0
let vy = 0
let tiltRaf = 0
function tiltStep() {
  // stiffness k, damping 2√k: no overshoot, at rest in about 0.4 s
  const k = 90
  const c = 2 * Math.sqrt(k)
  const dt = 1 / 60
  vx += (k * (tx - rx) - c * vx) * dt
  vy += (k * (ty - ry) - c * vy) * dt
  rx += vx * dt
  ry += vy * dt
  const rest = Math.abs(tx - rx) + Math.abs(ty - ry) < 0.005 && Math.abs(vx) + Math.abs(vy) < 0.005
  if (rest) {
    rx = tx
    ry = ty
  }
  const el = root.value
  if (el) {
    el.style.transform = rx || ry
      ? `perspective(1600px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg)`
      : ''
    el.style.setProperty('--sx', `${(-ry * 8).toFixed(1)}px`)
  }
  tiltRaf = rest
    ? 0
    : requestAnimationFrame(tiltStep)
}
function lean(e: PointerEvent) {
  if (!fine.value || reduce.value || big.value || e.pointerType !== 'mouse' || !root.value)
    return
  const r = root.value.getBoundingClientRect()
  const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2))
  const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))
  tx = -ny * TILT
  ty = nx * TILT
  tiltRaf ||= requestAnimationFrame(tiltStep)
}
function settle() {
  tx = 0
  ty = 0
  if (root.value?.style.transform)
    tiltRaf ||= requestAnimationFrame(tiltStep)
}
// full screen stands straight at once
watch(big, (v) => {
  if (!v || !root.value)
    return
  cancelAnimationFrame(tiltRaf)
  tiltRaf = tx = ty = rx = ry = vx = vy = 0
  root.value.style.transform = ''
})
onUnmounted(() => cancelAnimationFrame(tiltRaf))

// the Machine notices: the lens over the tube turns to the pointer wherever it is on the page (2.5px at most, nearer
// less), and narrows while it is on the set. A frame per move, none when nothing moves
const eye = ref<HTMLElement>()
let eyeRaf = 0
let px = 0
let py = 0
function look() {
  eyeRaf = 0
  const el = eye.value
  if (!el)
    return
  const r = el.getBoundingClientRect()
  const dx = px - r.left - r.width / 2
  const dy = py - r.top - r.height / 2
  const d = Math.hypot(dx, dy) || 1
  const k = Math.min(1, d / 240) * 2.5
  el.style.setProperty('--ex', `${(dx / d * k).toFixed(2)}px`)
  el.style.setProperty('--ey', `${(dy / d * k).toFixed(2)}px`)
}
useEventListener('pointermove', (e: PointerEvent) => {
  if (!fine.value || reduce.value || big.value || !visible.value || e.pointerType !== 'mouse')
    return
  px = e.clientX
  py = e.clientY
  eyeRaf ||= requestAnimationFrame(look)
}, { passive: true })
onUnmounted(() => cancelAnimationFrame(eyeRaf))

// the glass lives while it is on, on screen, in a tab that is seen, motion is welcome and the battery isn't saving
// itself: a faint flicker, a bar of light rolling down it, the cursor breathing while the keys are elsewhere. All CSS,
// and none of it otherwise
const tab = useDocumentVisibility()
onMounted(watchBattery)
const alive = computed(() => on.value && visible.value && tab.value === 'visible' && !reduce.value && !lowPower.value)
// and it prints with a faint relay tick, a character at a time
const printed = computed(() => lines.value.reduce((n, l) => n + (l.t?.length ?? 0), 0))
watch(printed, (n, was) => {
  if (n > was && on.value && ch.value === 1 && visible.value)
    sfx('tick')
})

// ---- the knobs: YEAR over the years with records, TOPIC over the eight commonest topics, each with ALL at the start.
// A click turns one notch (round to ALL after the last), or drag up or down, the wheel, or the keys; they click from notch
// to notch, and the screen tunes to what they point at ----
const YEARS = yearsOf(records)
const TOPICS = topTopics(records)
const yi = ref(0)
const ti = ref(0)
const yearAt = computed(() => yi.value
  ? YEARS[yi.value - 1]
  : null)
const topicAt = computed(() => ti.value
  ? TOPICS[ti.value - 1]
  : null)
let tuning: ReturnType<typeof setTimeout> | undefined
// after the knob comes to rest, so a turn through five notches prints one answer
function retune() {
  if (ch.value !== 1)
    setCh(1)
  clearTimeout(tuning)
  tuning = setTimeout(() => {
    term.skip()
    term.tune(yearAt.value, topicAt.value)
  }, reduce.value ? 0 : 220)
}
function knob(at: Ref<number>, last: number) {
  const set = (v: number) => {
    const x = Math.max(0, Math.min(last, Math.round(v)))
    if (x === at.value || !on.value)
      return
    at.value = x
    sfx('detent')
    retune()
  }
  let y0 = 0
  let v0 = 0
  // a press that doesn't travel is a click: one notch on
  let dragged = false
  // a notch every 40px of wheel, however finely the trackpad reports it; every 24px of drag
  let spun = 0
  const KEYS: Record<string, () => number> = {
    ArrowUp: () => at.value + 1,
    ArrowRight: () => at.value + 1,
    ArrowDown: () => at.value - 1,
    ArrowLeft: () => at.value - 1,
    PageUp: () => at.value + 3,
    PageDown: () => at.value - 3,
    Home: () => 0,
    End: () => last,
  }
  return {
    pointerdown(e: PointerEvent) {
      y0 = e.clientY
      v0 = at.value
      dragged = false;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      e.preventDefault()
    },
    pointermove(e: PointerEvent) {
      if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId))
        return
      if (Math.abs(y0 - e.clientY) > 6)
        dragged = true
      if (dragged)
        set(v0 + (y0 - e.clientY) / 24)
    },
    pointerup(e: PointerEvent) {
      if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId) || dragged)
        return
      set(at.value >= last
        ? 0
        : at.value + 1)
    },
    wheel(e: WheelEvent) {
      e.preventDefault()
      spun += e.deltaY
      while (Math.abs(spun) >= 40) {
        set(at.value - Math.sign(spun))
        spun -= Math.sign(spun) * 40
      }
    },
    keydown(e: KeyboardEvent) {
      const to = KEYS[e.key]
      if (!to)
        return
      set(to())
      e.preventDefault()
    },
  }
}
const ky = knob(yi, YEARS.length)
const kt = knob(ti, TOPICS.length)
function angle(i: number, last: number) {
  return `${(last
    ? i / last
    : 0) * 270 - 135}deg`
}
/** A knob's range: a tick at each notch, round its 270° of travel */
function ticks(last: number) {
  return Array.from({ length: last + 1 }, (_, i) => {
    const a = ((last
      ? i / last
      : 0) * 270 - 135) * Math.PI / 180
    const [s, c] = [
      Math.sin(a),
      -Math.cos(a),
    ]
    return `M${(s * 23).toFixed(1)} ${(c * 23).toFixed(1)}L${(s * 27).toFixed(1)} ${(c * 27).toFixed(1)}`
  }).join('')
}

function focusTerm() {
  if (!root.value || !visible.value)
    return false
  if (ch.value !== 1)
    setCh(1)
  root.value.scrollIntoView({
    block: 'center',
    behavior: reduce.value ? 'auto' : 'smooth',
  })
  input.value?.focus({ preventScroll: true })
  return true
}
// a command from ⌘K: on the terminal, in view, and run as if typed here
function take() {
  const r = crtRun.value
  if (!r)
    return false
  crtRun.value = null
  if (ch.value !== 1)
    setCh(1)
  if (!big.value) {
    root.value?.scrollIntoView({
      block: 'center',
      behavior: reduce.value ? 'auto' : 'smooth',
    })
  }
  // what it is still typing shows at once: the command does not wait behind it
  term.skip()
  term.run(r.cmd)
  nextTick(() => input.value?.focus({ preventScroll: true }))
  return true
}
watch(crtRun, take)
let off: (() => void) | undefined
onMounted(() => {
  reduce.value = reducedMotion()
  // the full one opens on what it was opened for: a command, or "can you hear me?"
  if (!props.full)
    firstBoot(card, term.boot)
  started = true
  if (!props.full)
    crtFocus.value = focusTerm
  off = onCrt((ls, c) => {
    if (ch.value !== 1)
      return
    // F5: at midnight the scrollback goes, and one line says so
    if (c === 'wipe') {
      term.clear()
      return term.type(ls, 'd')
    }
    term.type(ls, c)
  })
  if (!take() && big.value)
    hear()
})
onUnmounted(() => {
  stopAll()
  clearTimeout(tuning)
  clearTimeout(tuneT)
  off?.()
  if (big.value)
    document.documentElement.style.overflow = ''
  if (crtFocus.value === focusTerm)
    crtFocus.value = null
})

const CH_NAMES = ['TERM', 'DAILY', 'CAMS', 'ASSETS']
const CH_SAYS = [
  'the terminal: ask it anything',
  'the Daily feed as it comes in',
  'the house cameras; again for the next',
  'the admin\'s running agents',
]
// the four, then the hidden ones once they open
const NOTES_CH = { n: 5, name: 'NOTES', says: 'the admin\'s notes on building this' }
const DEBRIEF_CH = { n: 0, name: 'DEBRIEF', says: 'everything you found' }
const CHANS = computed(() => {
  const list = CH_NAMES.map((name, i) => ({ n: i + 1, name, says: CH_SAYS[i] }))
  if (notesOpen.value)
    list.push(NOTES_CH)
  if (complete.value)
    list.push(DEBRIEF_CH)
  return list
})
// channel 4 and its live feed load when it is first tuned in, never in the first script
const AssetsScreen = defineAsyncComponent(() => import('./AssetsScreen.vue'))
// so do 5 and 0, with the notes and the list of anomalies
const NotesScreen = defineAsyncComponent(() => import('./NotesScreen.vue'))

// ---- a finger across the glass changes channel, as ryOS swipes between windows on a phone (swipeTo): a knob's notch,
// and while it moves the picture leans up to 10px the way it will go. Down the glass stays the scrollback's ----
const slide = ref(0)
let from: [number, number, number] | undefined
let finger = -1
function swipeDown(e: PointerEvent) {
  swiped = false
  if (e.pointerType !== 'touch' || !on.value || pwrAnim.value)
    return
  finger = e.pointerId
  from = [e.clientX, e.clientY, e.timeStamp]
}
function swipeMove(e: PointerEvent) {
  if (e.pointerId !== finger || !from)
    return
  const dx = e.clientX - from[0]
  const dy = e.clientY - from[1]
  slide.value = reduce.value || Math.abs(dy) > Math.abs(dx)
    ? 0
    : Math.max(-10, Math.min(10, dx / 4))
}
function swipeUp(e: PointerEvent) {
  if (e.pointerId !== finger || !from)
    return
  const n = e.type === 'pointerup'
    ? swipeTo(CHANS.value.map(c => c.n), ch.value, swipeOf(e.clientX - from[0], e.clientY - from[1], e.timeStamp - from[2]))
    : null
  finger = -1
  from = undefined
  slide.value = 0
  if (n === null)
    return
  swiped = true
  sfx('detent')
  buzz(8)
  setCh(n, true, false)
}
</script>

<template>
  <div
    ref="root" class="crt" :class="{ full: big }" :role="big ? 'dialog' : undefined" :aria-label="big ? 'Its terminal' : undefined"
    @click="big && term.skip()" @keydown="onSetKey" @pointermove="lean" @pointerleave="settle"
  >
    <i v-for="s in ['tl', 'tr', 'bl', 'br']" :key="s" class="screw" :class="`at-${s}`" aria-hidden="true" />
    <i class="vent l" aria-hidden="true" /><i class="vent r" aria-hidden="true" />
    <div class="head">
      <span class="id">
        <span class="plate" :data-lock="`in service since ${since}`">MACHINE MONITOR <b>· {{ MODEL }}</b></span>
        <span class="sticker">PROPERTY OF THE ADMIN · NO. {{ records.length }}</span>
      </span>
      <i class="slots" aria-hidden="true" />
      <span ref="eye" class="eye" aria-hidden="true"><i /></span>
      <span class="tally" role="img" :aria-label="relevant ? 'Person of interest: lit, you have read three records' : 'Person of interest: off until you read three records'" :data-lock="blink !== null ? `signalling visitor ${no}` : relevant ? 'lit: you are a person of interest' : 'read three records to light it'">
        <span class="led" :class="{ on: blink ?? relevant }" /><span>POI</span>
      </span>
    </div>
    <div class="bezel">
      <div
        class="glass" :class="{ degauss: degaussing, flash, dark: !on, tune: snowing, alive, sliding: slide, [`pwr-${pwrAnim}`]: pwrAnim }" :style="{ '--glass-h': `${props.h}px`, '--slide': `${slide}px` }"
        :data-lock="on && ch === 1 && !focused && !big ? 'click to type' : undefined"
        @pointerdown="swipeDown" @pointermove="swipeMove" @pointerup="swipeUp" @pointercancel="swipeUp"
      >
        <div class="pic">
          <div class="in" @click="onGlass">
            <ShowFrame v-if="card" moment="boot" />
            <template v-if="ch === 1">
              <div ref="scroller" class="scroll" :class="{ cut }" @scroll.passive="onScroll">
                <!-- only once it has lines: an empty one at the foot would move up as the boot fills it (a layout shift) -->
                <div v-if="lines.length" class="out" aria-live="polite">
                  <template v-for="(l, i) in lines" :key="i">
                    <RouterLink v-if="l.to" :to="l.to" class="ln hit" @click.stop>
                      {{ l.t }}
                    </RouterLink>
                    <a v-else-if="l.href" :href="l.href" class="ln hit" target="_blank" rel="noopener" @click.stop>
                      {{ l.t }}
                    </a>
                    <button v-else-if="l.more" class="ln hit unshown" @click.stop="term.more(l)">
                      {{ l.t }}
                    </button>
                    <LocateStrip v-else-if="l.strip" :frames="l.strip" :name="l.t" />
                    <component :is="blockOf(l.block.kind)" v-else-if="l.block && blockOf(l.block.kind)" :data="l.block.data" />
                    <div v-else class="ln" :class="[l.c, { locus: l.head }]">
                      <span v-if="l.p" class="p">&gt;# </span>{{ l.p ? l.t : spelled(l.t) }}<span v-if="l.bar" class="d">  {{ l.bar }}</span>
                    </div>
                  </template>
                </div>
                <div v-if="picks.length && !cmd" class="picks" :class="{ wait: !offered }" role="group" aria-label="Ask one of these">
                  <button
                    v-for="(q, i) in picks" :key="q" ref="pickEls" class="ln pick" :class="{ sel: i === sel }"
                    @click.stop="ask(q)" @keydown="pickKey($event, i)"
                  >
                    <span class="p">▸ </span>{{ q }}
                  </button>
                </div>
                <label class="ln inp" :class="{ idle: !focused }">
                  <span aria-hidden="true"><span class="p">&gt;# </span>{{ cmd.slice(0, caret) }}<span class="cur">{{ cmd[caret] ?? ' ' }}</span>{{ cmd.slice(caret + 1) }}<span v-if="!cmd" class="ghost">{{ GHOSTS[gi] }}</span></span>
                  <input
                    ref="input" v-model="cmd" aria-label="Ask it in plain words" :placeholder="GHOSTS[gi]" maxlength="200" enterkeyhint="go"
                    spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off"
                    @keydown="onKey" @keyup="track" @pointerup="track" @select="track" @paste="onPaste"
                    @focus="focused = true; track()" @blur="focused = false"
                  >
                </label>
              </div>
            </template>
            <template v-else-if="ch === 2">
              <div class="d chead">
                CH 2 · INTERCEPTS · @pseudoyulife
              </div>
              <div class="scroll from-top">
                <RouterLink v-for="r in dailyRows.slice(0, dailyShown)" :key="r.id" :to="dailyAt(r.id)" class="ln icp">
                  <span class="d">{{ r.at.slice(5, 10) }} {{ r.at.slice(11, 16) }}</span>  {{ r.t.slice(0, 160) }}
                </RouterLink>
                <RouterLink v-if="dailyRows.length && dailyShown >= dailyRows.length" to="/daily" class="ln icp more">
                  &gt;# tail -f daily · older intercepts
                </RouterLink>
                <div v-if="!dailyRows.length" class="ln d">
                  NO SIGNAL. THE CHANNEL IS QUIET.
                </div>
              </div>
              <div v-if="forecast" class="d cfoot" :aria-label="`Last intercept ${forecast.ago} ago. Next most likely between ${forecast.from} and ${forecast.to} Tokyo time, ${forecast.p} percent`">
                LAST {{ forecast.ago }} AGO · NEXT {{ forecast.from.slice(0, 2) }}–{{ forecast.to.slice(0, 2) }} JST · P {{ forecast.p }}%
              </div>
            </template>
            <template v-else-if="ch === 3">
              <ShowFrame :key="cam" moment="grid" :ms="120" :n="camNow.n" />
              <div class="cam" :style="{ backgroundImage: `url(${camNow.src})` }" />
              <div class="tint" />
              <div class="hud">
                <span>CAM 0{{ camNow.n }} · {{ camNow.room }}</span><span class="rec">REC</span>
              </div>
              <span v-for="b in camNow.boxes" :key="b.t" class="box" :class="{ y: b.asset, r: b.x + b.w > 85 }" :style="{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }"><b>{{ b.t }}</b></span>
              <div class="hud bot">
                <span>{{ stamp }}</span><span>{{ camNow.n }}/{{ CAMS.length }} · 3 FOR NEXT</span>
              </div>
            </template>
            <NotesScreen v-else-if="ch === 5 || ch === 0" :ch="ch" />
            <AssetsScreen v-else />
          </div>
        </div>
        <i class="roll" aria-hidden="true" />
        <i v-if="snowing" class="snow" aria-hidden="true" />
        <i v-if="ember" class="ember" aria-hidden="true" />
        <i class="streak" aria-hidden="true" />
      </div>
    </div>
    <div class="panel" :class="{ dead: !on }" @pointerdown="press" @pointerup="unpress" @click="keyed">
      <span class="knobs">
        <span class="knob" :data-lock="`year: ${yearAt ?? 'all years'} · click for the next`">
          <svg class="ticks" viewBox="-30 -30 60 60" aria-hidden="true"><path :d="ticks(YEARS.length)" /></svg>
          <span
            class="dial" tabindex="0" role="slider" aria-label="Year: tunes the archive to one year" aria-valuemin="0" :aria-valuemax="YEARS.length"
            :aria-valuenow="yi" :aria-valuetext="yearAt ? String(yearAt) : 'All years'" :style="{ '--a': angle(yi, YEARS.length) }" v-on="ky"
          />
          <span>YEAR</span>
        </span>
        <span class="knob" :data-lock="`topic: ${topicAt ?? 'all topics'} · click for the next`">
          <svg class="ticks" viewBox="-30 -30 60 60" aria-hidden="true"><path :d="ticks(TOPICS.length)" /></svg>
          <span
            class="dial" tabindex="0" role="slider" aria-label="Topic: tunes the archive to one topic" aria-valuemin="0" :aria-valuemax="TOPICS.length"
            :aria-valuenow="ti" :aria-valuetext="topicAt ?? 'All topics'" :style="{ '--a': angle(ti, TOPICS.length) }" v-on="kt"
          />
          <span>TOPIC</span>
        </span>
      </span>
      <span class="grow" />
      <span class="seg chs" role="group" aria-label="Channel">
        <button
          v-for="c in CHANS" :key="c.n" class="ch" :class="{ on: ch === c.n }" :aria-pressed="ch === c.n"
          :aria-label="`Channel ${c.n}, ${c.name}: ${c.says}`" :data-lock="`channel ${c.n}: ${c.says}`" @click="on && setCh(c.n)"
        >
          <b>{{ c.n }}</b><span>{{ c.name }}</span>
        </button>
      </span>
      <button class="key sim" aria-label="Simulate: let it pick a record for you" data-lock="simulate: let it pick a record for you" @click="on && simulate()">
        SIMULATE
      </button>
      <button class="key" aria-label="Full: the terminal on the whole screen, esc to return" data-lock="full: the terminal on the whole screen" @click="on && full()">
        FULL
      </button>
      <button class="key pwr" :aria-pressed="on" :aria-label="on ? 'Power: turn the set off' : 'Power: turn the set on'" :data-lock="on ? 'power: turn the set off' : 'power: turn it back on'" @click="power">
        <i class="pl" :class="{ on }" aria-hidden="true" />PWR
      </button>
    </div>
    <button v-if="big" class="esc" @click="leave">
      esc
    </button>
  </div>
</template>

<style scoped>
/* the case is the hardware's plastic (poi.css --plastic-*), so the dark look and Samaritan follow on their own. A 1980s
   control-room monitor of our own drawing: two-step bevel, screws, vents, the tube in a dark hood, a recessed panel */
.crt {
  --glow: 1;
  --case-a: var(--plastic-a);
  --case-b: var(--plastic-b);
  --case-c: var(--plastic-c);
  --case-hi: var(--plastic-hi);
  --case-lo: var(--color-plastic-edge);
  --case-ink: var(--color-text-secondary);
  --sx: 0px;
  position: relative;
  width: 100%;
  container-type: inline-size;
  padding: 10px 18px 12px;
  background: linear-gradient(170deg, var(--case-a), var(--case-b) 70%, var(--case-c));
  border: 1px solid var(--edge-k);
  box-shadow:
    inset 1px 1px var(--case-hi),
    inset 3px 3px color-mix(in srgb, var(--case-hi) 45%, transparent),
    inset -1px -1px var(--case-lo),
    inset -3px -3px color-mix(in srgb, var(--case-lo) 45%, transparent),
    3px 3px 0 var(--edge-k);
  transform-origin: 50% 60%;
}
/* four screw heads, one in each corner, slotted at odd angles */
.screw {
  position: absolute;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, var(--case-hi), var(--case-c));
  box-shadow:
    0 0 0 1px var(--case-lo),
    inset -1px -1px var(--case-lo);
}
.screw::after {
  content: '';
  position: absolute;
  left: 1px;
  right: 1px;
  top: 3px;
  height: 1px;
  background: var(--case-lo);
  transform: rotate(var(--r, 30deg));
}
.screw.at-tl {
  left: 6px;
  top: 6px;
}
.screw.at-tr {
  right: 6px;
  top: 6px;
  --r: -50deg;
}
.screw.at-bl {
  left: 6px;
  bottom: 6px;
  --r: 80deg;
}
.screw.at-br {
  right: 6px;
  bottom: 6px;
  --r: 10deg;
}
/* louvres down both sides, beside the tube */
.vent {
  position: absolute;
  top: 30%;
  height: 34%;
  width: 6px;
  background: repeating-linear-gradient(180deg, var(--case-lo) 0 1px, var(--case-hi) 1px 2px, transparent 2px 6px);
  opacity: 0.8;
}
.vent.l {
  left: 7px;
}
.vent.r {
  right: 7px;
}
/* the strip over the tube: the model plate and its sticker, the top vent slots, the tally lamp */
.head {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 34px;
  margin-bottom: 8px;
}
.id {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}
.plate {
  padding: 2px 6px;
  font: 600 10px/12px var(--font-mono);
  letter-spacing: 0.16em;
  white-space: nowrap;
  color: var(--color-term-text);
  background: linear-gradient(var(--color-primary-a), var(--color-title));
  box-shadow:
    inset 1px 1px var(--color-primary-edge),
    0 1px var(--case-hi);
}
.plate b {
  font-weight: 600;
  color: var(--color-title-dim);
}
/* a paper label stuck on a little crooked; its type at the 10px floor, closer set to keep its width */
.sticker {
  padding: 1px 4px;
  font: 500 10px/11px var(--font-mono);
  letter-spacing: 0.02em;
  white-space: nowrap;
  color: var(--color-text-secondary);
  background: var(--face-a);
  border: 1px solid var(--case-lo);
  transform: rotate(-0.6deg);
}
.slots {
  flex: 1;
  align-self: stretch;
  margin: 6px 0;
  background: repeating-linear-gradient(90deg, var(--case-lo) 0 2px, var(--case-hi) 2px 3px, transparent 3px 9px);
  opacity: 0.55;
}
.tally {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
/* the lens over the tube, in a ring of the case: its iris turns to the pointer and narrows while it is on the set */
.eye {
  position: relative;
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: radial-gradient(circle at 40% 35%, #26324c, #05070c 70%);
  border: 1px solid var(--edge-k);
  box-shadow:
    0 0 0 2px var(--case-c),
    0 0 0 3px var(--case-lo),
    inset 0 0 3px rgba(0, 0, 0, 0.8);
}
.eye i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px;
  border-radius: 50%;
  background: radial-gradient(circle, #9db8ff 0 28%, #2d4a9a 60%, #0b1530);
  box-shadow: 0 0 4px rgba(120, 160, 255, 0.55);
  transform: translate(var(--ex, 0), var(--ey, 0));
  transition:
    transform 160ms ease-out,
    scale 240ms ease-out;
}
.eye::after {
  content: '';
  position: absolute;
  left: 3px;
  top: 2px;
  width: 4px;
  height: 3px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
}
.crt:hover .eye i {
  scale: 0.6;
}
.bezel {
  padding: 12px;
  background: linear-gradient(var(--color-primary-a), var(--color-title));
  border: 1px solid;
  border-color: var(--well-edge);
  /* the seam where the face meets the tube hood: a dark line, lit on its lower lip */
  box-shadow:
    inset 1px 1px var(--color-primary-edge),
    inset 3px 3px rgba(0, 0, 0, 0.35),
    0 0 0 1px var(--case-lo),
    0 2px 0 1px var(--case-hi);
}
/* the glass keeps a 5:3 picture as the set grows, never under the page's height for it, never over 440px */
.glass {
  position: relative;
  /* one height per breakpoint, not one that follows the width: the set's box is known before it loads, so a placeholder
     can hold it (MachineHome loads it later) */
  height: 356px;
  overflow: hidden;
  border-radius: 18px / 22px;
  background: radial-gradient(120% 130% at 50% 45%, #13265a 0%, var(--color-term) 55%, #060d22 100%);
  box-shadow:
    inset 0 0 0 2px var(--desk),
    inset 0 0 40px rgba(0, 0, 0, 0.75),
    inset 0 0 6px 2px rgba(0, 0, 0, 0.6);
  color: var(--color-term-text);
}
html.sam .glass {
  background: radial-gradient(120% 130% at 50% 45%, #1a1d1c 0%, var(--color-term) 60%, #050605 100%);
}
.in {
  position: absolute;
  inset: 0;
  padding: 16px 20px;
  font: 400 14px/21px var(--font-mono);
  text-shadow:
    0 0 calc(7px * var(--glow, 1)) rgba(236, 228, 207, calc(0.6 * var(--glow, 1))),
    0 0 1px rgba(236, 228, 207, 0.7);
  transition: filter 120ms;
}
/* a hover warms the phosphor a little; a key on the panel kicks it */
.glass:hover .in {
  filter: brightness(1.05);
}
.glass.flash .in {
  filter: brightness(1.35);
  transition: none;
}
/* alive: the phosphor flickers now and then, faintly */
.glass.alive .in {
  animation: flicker 6.1s steps(1) infinite;
}
@keyframes flicker {
  0%,
  100% {
    opacity: 1;
  }
  37% {
    opacity: 0.96;
  }
  38% {
    opacity: 1;
  }
  71% {
    opacity: 0.975;
  }
  72% {
    opacity: 1;
  }
  73% {
    opacity: 0.965;
  }
  74% {
    opacity: 1;
  }
}
/* and a bar of brighter light rolls down it, the way a tube beats with the mains */
.roll {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
}
.roll::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 22%;
  background: linear-gradient(transparent, rgba(236, 228, 207, 0.035) 40%, rgba(236, 228, 207, 0.055) 50%, transparent);
  transform: translateY(-100%);
}
.alive .roll::before {
  animation: roll 9s linear infinite;
}
@keyframes roll {
  to {
    transform: translateY(460%);
  }
}
.dark .roll {
  display: none;
}
/* between channels: snow over the picture as it rolls and its light drops out and comes back */
.glass.tune .pic {
  animation: tune 260ms steps(7) both;
}
@keyframes tune {
  0% {
    transform: translateY(0);
    filter: brightness(0.3);
  }
  30% {
    transform: translateY(-14%);
    filter: brightness(1.7) contrast(1.4);
  }
  60% {
    transform: translateY(5%);
    filter: brightness(0.7);
  }
  100% {
    transform: none;
    filter: none;
  }
}
.snow {
  position: absolute;
  inset: -40px;
  z-index: 2;
  pointer-events: none;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.3' numOctaves='1' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .92 0 0 0 0 .9 0 0 0 0 .84 0 0 0 2.2 -.9'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E")
    0 0 / 140px;
  mix-blend-mode: screen;
  animation: snow 260ms steps(5) both;
}
@keyframes snow {
  0% {
    opacity: 0.95;
    transform: translate(0, 0);
  }
  40% {
    opacity: 0.7;
    transform: translate(-23px, 17px);
  }
  70% {
    opacity: 0.4;
    transform: translate(11px, -29px);
  }
  100% {
    opacity: 0;
    transform: translate(-7px, 9px);
  }
}
/* off: the last of the phosphor, a dot in the middle of the dark tube that takes a second to die */
.ember {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 2;
  width: 8px;
  height: 8px;
  margin: -4px;
  border-radius: 50%;
  background: #fff;
  box-shadow:
    0 0 12px 6px rgba(236, 228, 207, 0.75),
    0 0 48px 18px rgba(120, 150, 255, 0.25);
  pointer-events: none;
  animation: ember 1100ms ease-out both;
}
@keyframes ember {
  0% {
    opacity: 1;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(0.3);
  }
}
.glass::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  background: repeating-linear-gradient(180deg, rgba(0, 0, 0, 0) 0 2px, rgba(0, 0, 0, 0.28) 2px 3px);
}
/* the tube bulges: a falloff to the corners, a soft rim */
.glass::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  border-radius: inherit;
  background:
    radial-gradient(70% 45% at 30% 12%, rgba(255, 255, 255, 0.07), transparent 60%),
    radial-gradient(130% 120% at 50% 50%, transparent 52%, rgba(0, 0, 0, 0.6) 100%);
}
/* one diagonal reflection on the glass; it slides against the set's lean */
.streak {
  position: absolute;
  inset: -10% -20%;
  z-index: 5;
  pointer-events: none;
  background: linear-gradient(
    118deg,
    transparent 34%,
    rgba(255, 255, 255, 0.07) 40%,
    rgba(255, 255, 255, 0.02) 47%,
    transparent 53%
  );
  transform: translateX(var(--sx));
}
/* off: a dark tube, the phosphor unlit; on the way off the picture folds to a line, then a dot; on the way back it
   overshoots a little */
.glass.dark .pic {
  visibility: hidden;
}
.glass.dark {
  background: radial-gradient(120% 130% at 50% 45%, #0c0e12 0%, #060708 60%, #020203 100%);
}
.glass.pwr-off .pic {
  animation: pwr-off 300ms ease-in forwards;
}
.glass.pwr-on .pic {
  animation: pwr-on 320ms ease-out;
}
@keyframes pwr-off {
  0% {
    transform: none;
    filter: none;
  }
  55% {
    transform: scale(1, 0.006);
    filter: brightness(3);
  }
  100% {
    transform: scale(0.004, 0.006);
    filter: brightness(4);
  }
}
@keyframes pwr-on {
  0% {
    transform: scale(0.004, 0.006);
    filter: brightness(4);
  }
  40% {
    transform: scale(1, 0.006);
    filter: brightness(2.5);
  }
  75% {
    transform: scale(1, 1.04);
    filter: brightness(1.2);
  }
  100% {
    transform: none;
    filter: none;
  }
}
.pic {
  position: absolute;
  inset: 0;
  transform-origin: 50% 50%;
  /* the lean of a swipe across the glass: with the finger while it moves, back in 120ms */
  translate: var(--slide, 0) 0;
  transition: translate 120ms var(--ease-mark);
}
.glass.sliding .pic {
  transition: none;
}
/* a finger across the glass is the channel's (a swipe), down it is the scrollback's */
.glass {
  touch-action: pan-y pinch-zoom;
}
.p {
  color: var(--color-term-accent);
}
.d {
  color: var(--color-term-dim);
}
.ok {
  color: var(--color-term-text);
}
/* lines never shrink once the screen is full: the oldest scroll off the top instead of piling onto each other */
.ln {
  flex: none;
  min-height: 21px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
/* the scrollback: wheel or finger, no bar; the lines sit on the prompt until they fill the glass. Past either end the
   page scrolls on, so a set that fills a phone never traps it */
.scroll {
  position: absolute;
  inset: 16px 20px 14px;
  overflow: hidden auto;
  scrollbar-width: none;
  display: flex;
  flex-direction: column;
}
.scroll::-webkit-scrollbar {
  display: none;
}
/* whatever comes first (the lines, else the picks, else the prompt alone) takes the room above, so the prompt is on the
   foot from the first paint and the boot's lines come in above it instead of pushing it down (a layout shift) */
.scroll:not(.from-top) > :first-child {
  margin-top: auto;
}
.scroll.cut {
  mask-image: linear-gradient(transparent, #000 1lh);
}
.scroll.from-top {
  top: 40px;
  bottom: 16px;
  /* the lines run off the foot of the glass like paper out of the printer: a fade, never a half-cut line */
  mask-image: linear-gradient(#000 calc(100% - 1.5lh), transparent);
}
.icp.more {
  animation: none;
  margin-top: 0.5lh;
  margin-bottom: 1.5lh;
  opacity: 0.7;
}
@keyframes rx {
  from {
    clip-path: inset(0 100% 0 0);
  }
}
.chead,
.cfoot {
  font-size: 11px;
  letter-spacing: 0.1em;
}
/* the forecast at the glass's foot; the intercepts fade out above it */
.cfoot {
  position: absolute;
  left: 20px;
  right: 20px;
  bottom: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.scroll.from-top:has(~ .cfoot) {
  bottom: 36px;
}
/* one intercept per line, cut at the glass like a teleprinter, and printed in from the left as it comes */
.icp {
  animation: rx 200ms steps(6) both;
  display: block;
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.icp:hover {
  background: var(--color-term-accent);
  color: var(--color-on-sel);
  text-shadow: none;
}
.icp:hover .d {
  color: inherit;
}
/* the prompt is the last line; the input lies unseen over it, after the "># ", and takes the clicks and keys */
.inp {
  position: relative;
  display: block;
  cursor: text;
}
.inp input {
  position: absolute;
  top: 0;
  left: 3ch;
  right: 0;
  width: calc(100% - 3ch);
  height: 100%;
  padding: 0;
  background: none;
  border: 0;
  outline: none;
  font: inherit;
  letter-spacing: inherit;
  color: transparent;
  caret-color: transparent;
  opacity: 0;
}
/* the block cursor is its focus: solid and blinking on the caret, hollow and still when the keys are elsewhere */
.cur {
  background: var(--color-term-accent);
  color: var(--color-term);
  text-shadow: none;
  box-shadow: 0 0 8px var(--color-term-accent);
  animation: cur 1.06s steps(1) infinite;
}
/* the block blinks, the letter under it stays */
@keyframes cur {
  50% {
    background: none;
    color: var(--color-term-text);
    box-shadow: none;
  }
}
.idle .cur {
  background: none;
  color: inherit;
  box-shadow: inset 0 0 0 1px var(--color-term-accent);
  animation: none;
}
/* the hollow one breathes while the glass is alive, waiting */
.alive .idle .cur {
  animation: breathe 2.6s ease-in-out infinite;
}
@keyframes breathe {
  50% {
    opacity: 0.35;
  }
}
.hud {
  position: absolute;
  z-index: 2;
  left: 14px;
  right: 14px;
  top: 10px;
  display: flex;
  justify-content: space-between;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.1em;
}
.hud.bot {
  top: auto;
  bottom: 12px;
}
/* recording is routine, not a threat: the picture's own ink */
.rec {
  color: var(--color-term-text);
}
.rec::before {
  content: '● ';
  animation: blink 1s steps(1) infinite;
}
.cam {
  position: absolute;
  inset: 0;
  background: center / cover;
  filter: grayscale(1) contrast(1.35) brightness(0.8);
}
.tint {
  position: absolute;
  inset: 0;
  background: var(--color-term);
  mix-blend-mode: multiply;
  opacity: 0.9;
}
.box {
  position: absolute;
  border: 1px solid rgba(236, 228, 207, 0.8);
}
.box.y {
  border: 0;
}
.box.y::before {
  content: '';
  position: absolute;
  inset: 0;
  --m: var(--mark);
  background:
    linear-gradient(var(--m), var(--m)) 0 0 / 10px 2px,
    linear-gradient(var(--m), var(--m)) 0 0 / 2px 10px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 10px 2px,
    linear-gradient(var(--m), var(--m)) 100% 0 / 2px 10px,
    linear-gradient(var(--m), var(--m)) 0 100% / 10px 2px,
    linear-gradient(var(--m), var(--m)) 0 100% / 2px 10px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 10px 2px,
    linear-gradient(var(--m), var(--m)) 100% 100% / 2px 10px;
  background-repeat: no-repeat;
}
.box b {
  position: absolute;
  left: -1px;
  bottom: calc(100% + 2px);
  padding: 1px 5px;
  font: 500 10px/12px var(--font-mono);
  letter-spacing: 0.08em;
  white-space: nowrap;
  background: var(--color-term-text);
  color: var(--color-term);
  text-shadow: none;
}
/* a box at the picture's right edge hangs its tag leftward, inside the picture */
.box.r b {
  left: auto;
  right: -1px;
}
.box.y b {
  /* under her: above, it would sit on the sofa's tag */
  top: calc(100% + 2px);
  bottom: auto;
  background: var(--mark);
  color: var(--color-on-sel);
}
.glass.degauss .pic {
  animation: degauss 760ms ease-out;
}
@keyframes degauss {
  0% {
    filter: hue-rotate(0) saturate(1);
    transform: skewX(0) scale(1);
  }
  15% {
    filter: hue-rotate(140deg) saturate(4);
    transform: skewX(4deg) scale(1.03);
  }
  35% {
    filter: hue-rotate(-90deg) saturate(3);
    transform: skewX(-3deg) scale(0.99);
  }
  60% {
    filter: hue-rotate(40deg) saturate(2);
    transform: skewX(1.5deg);
  }
  100% {
    filter: none;
    transform: none;
  }
}

/* the control panel sits in a recess under the tube, behind a hairline hinge */
.panel {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding: 8px 10px;
  background: linear-gradient(var(--case-c), var(--case-b));
  border-top: 1px solid var(--case-lo);
  box-shadow:
    0 -2px 0 -1px var(--case-hi),
    inset 1px 2px 2px rgba(0, 0, 0, 0.14),
    inset -1px -1px var(--case-hi);
}
.knobs {
  display: flex;
  gap: 12px;
}
.knob {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  touch-action: none;
}
/* the knob's notches, round it while the pointer or the keys are on it */
.ticks {
  position: absolute;
  left: 50%;
  top: 17px;
  width: 56px;
  height: 56px;
  margin: -28px 0 0 -28px;
  fill: none;
  stroke: var(--case-ink);
  stroke-width: 1.5;
  opacity: 0;
  transition: opacity 120ms;
  pointer-events: none;
}
.knob:hover .ticks,
.knob:focus-within .ticks {
  opacity: 1;
}
.dial {
  --a: 0deg;
  position: relative;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, var(--plastic-hi), var(--plastic-b) 55%, var(--plastic-c));
  border: 1px solid var(--edge-k);
  box-shadow:
    0 2px 0 var(--case-lo),
    inset 1px 1px var(--case-hi),
    inset -1px -2px var(--case-lo);
  transform: rotate(var(--a));
  /* each notch: it carries a little past and settles back, the way a detent catches */
  transition:
    transform 220ms cubic-bezier(0.3, 1.9, 0.55, 1),
    scale 120ms;
  cursor: grab;
}
.dial:active {
  cursor: grabbing;
  scale: 0.96;
}
/* the finger's 44px round a smaller knob */
.dial::before {
  content: '';
  position: absolute;
  inset: -6px;
}
.dial::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 3px;
  width: 2px;
  height: 11px;
  margin-left: -1px;
  background: var(--color-text);
}
.dial:focus-visible {
  outline: none;
  box-shadow:
    0 2px 0 var(--case-lo),
    0 0 0 2px var(--color-sel),
    0 0 0 4px var(--mark-key);
}
.knob > span:last-child,
.tally > span:last-child,
.ch span {
  font: 500 10px/1 var(--font-mono);
  letter-spacing: 0.12em;
  color: var(--case-ink);
  white-space: nowrap;
}
.grow {
  flex: 1;
}
/* each channel a key with its name printed under the number */
.chs.seg > .ch {
  position: relative;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  min-width: 42px;
  height: 40px;
  padding: 0 5px;
}
.ch b {
  font: 600 12px/1 var(--font-mono);
}
.ch span {
  font-size: 10px;
  letter-spacing: 0;
  color: inherit;
}
.chs.seg > .on::before {
  position: absolute;
  top: 3px;
  left: 3px;
}
/* the set's own keys: its plastic, raised; pressed, one pixel down on a shorter shadow */
.key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 44px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--edge-k);
  background: linear-gradient(var(--plastic-a), var(--plastic-b));
  box-shadow:
    inset 1px 1px var(--case-hi),
    inset -1px -1px var(--case-lo),
    0 2px 0 var(--case-lo);
  font: 600 10px/1 var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-text);
  cursor: pointer;
}
.key:hover {
  background: linear-gradient(var(--plastic-hi), var(--plastic-a));
}
/* the keys travel: 2px down to the bottom of their stroke at once, back up on release with a little bounce. The
   channels interlock, like an old set's: the one on stays down, and pressing another pops it back out */
.key,
.chs.seg > .ch {
  transition:
    transform 200ms cubic-bezier(0.3, 1.9, 0.55, 1),
    box-shadow 120ms;
}
.chs.seg > .ch.on {
  transform: translateY(1px);
}
.key:active,
.chs.seg > .ch:active {
  transform: translateY(2px);
  box-shadow:
    inset 1px 1px var(--case-lo),
    0 0 0 var(--case-lo);
  transition: none;
}
/* power latches: in while the set is on, out when it is off */
.key.pwr[aria-pressed='true'] {
  transform: translateY(1px);
  box-shadow:
    inset 1px 1px var(--case-lo),
    inset -1px -1px var(--case-hi),
    0 1px 0 var(--case-lo);
}
.key:focus-visible {
  outline: 2px solid var(--color-sel);
  outline-offset: 1px;
}
/* the power key's own pilot light: lit while the set is on */
.pl {
  width: 6px;
  height: 6px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
}
.pl.on {
  background: var(--color-text);
}
/* off, the panel's other controls are dead to the touch; only power answers */
.panel.dead :is(.ch, .sim, .key:not(.pwr), .dial) {
  cursor: default;
  opacity: 0.7;
}
.led {
  width: 10px;
  height: 10px;
  background: var(--color-fill-strong);
  border: 1px solid var(--edge-k);
  box-shadow: inset 1px 1px rgba(0, 0, 0, 0.25);
}
.led.on {
  background: var(--color-text);
  box-shadow: none;
}
/* a set too narrow for the sticker beside the plate keeps the plate */
@container (max-width: 520px) {
  .sticker {
    display: none;
  }
  .slots {
    margin: 10px 0;
  }
}
/* the narrowest phones: the knobs and keys close up so the panel keeps its two rows, and the set its height */
@container (max-width: 320px) {
  .knobs {
    gap: 4px;
  }
  /* over the phone rules further down */
  .crt .panel {
    padding-inline: 4px;
    column-gap: 4px;
  }
  .key {
    padding: 0 5px;
    letter-spacing: 0.04em;
  }
}
/* a record the screen names: the line opens it */
.hit {
  display: block;
  color: var(--color-term-text);
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* +K MORE: a row that shows the rest of a list where it stands */
.unshown {
  width: 100%;
  padding: 0;
  font: inherit;
  letter-spacing: inherit;
  text-align: left;
  color: var(--color-term-dim);
  background: none;
  border: 0;
  cursor: pointer;
}
.hit:hover,
.hit:focus-visible,
.pick:hover,
.pick:focus-visible,
.pick.sel {
  outline: none;
  background: var(--color-term-accent);
  color: var(--color-on-sel);
  text-shadow: none;
}
.hit:hover .p,
.pick:hover .p,
.pick:focus-visible .p,
.pick.sel .p {
  color: inherit;
}
/* the boot's questions: real buttons, a line each */
.picks {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
/* their rows are there while the boot types; the buttons show (and take focus) once it has asked */
.picks.wait {
  visibility: hidden;
}
.pick {
  display: flex;
  align-items: center;
  padding: 0 6px 0 0;
  font: inherit;
  letter-spacing: inherit;
  text-align: left;
  color: var(--color-term-text);
  background: none;
  border: 0;
  cursor: pointer;
}
.ghost {
  color: var(--color-term-dim);
  opacity: 0.7;
}
/* the whole screen: no case, no knobs, the glass edge to edge, the type at reading size */
.crt.full {
  position: fixed;
  inset: 0;
  height: 100dvh;
  z-index: 1100;
  padding: 0;
  background: #050505;
  border: 0;
  box-shadow: none;
}
.full .bezel {
  height: 100%;
  padding: 0;
  background: none;
  border: 0;
  box-shadow: none;
}
.full .glass {
  height: 100%;
  border-radius: 0;
}
.full :is(.panel, .head, .screw, .vent, .streak) {
  display: none;
}
.full .in {
  padding: 12vh 8vw;
  font-size: clamp(14px, 1.7vw, 20px);
  line-height: 1.8;
  letter-spacing: 0.06em;
}
.full .ln {
  min-height: 1.8em;
}
.full .scroll {
  inset: 12vh 8vw;
}
.full .scroll.from-top {
  inset: calc(12vh + 3em) 8vw 12vh;
}
.full .cfoot {
  left: 8vw;
  right: 8vw;
  bottom: calc(12vh - 2.5em);
}
.esc {
  position: absolute;
  right: 20px;
  bottom: 16px;
  z-index: 5;
  min-width: 44px;
  height: 32px;
  padding: 0 10px;
  font: 500 12px/1 var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-term-dim);
  background: none;
  border: 1px solid var(--color-term-edge);
  cursor: pointer;
}
.esc:hover {
  color: var(--color-term-text);
}
.esc:focus-visible {
  outline: 2px solid var(--mark);
  outline-offset: 2px;
}
@media (max-width: 640px) {
  .crt {
    padding: 6px 12px 8px;
  }
  .vent {
    display: none;
  }
  .head {
    height: 30px;
    margin-bottom: 6px;
  }
  .bezel {
    padding: 8px;
  }
  .glass {
    height: var(--glass-h, 290px);
  }
  .panel {
    padding: 8px;
  }
  .in {
    font-size: 12px;
    line-height: 18px;
    padding: 12px 14px;
  }
  .scroll {
    inset: 12px 14px 10px;
  }
  /* 16px or iOS zooms the page when the prompt takes focus; the input is unseen, the line keeps the glass's size */
  .inp input {
    font-size: 16px;
  }
  /* a finger's size, each question a line of its own */
  .pick {
    min-height: 44px;
  }
  /* two rows by design: the knobs, SIMULATE, FULL and power; the channels across underneath */
  .panel {
    flex-wrap: wrap;
    gap: 10px 8px;
  }
  .dial {
    width: 36px;
    height: 36px;
  }
  .dial::before {
    inset: -4px;
  }
  .chs {
    order: 2;
    width: 100%;
  }
  /* six channels and 10px names still fit a 375px phone */
  .chs.seg > .ch {
    flex: 1;
    flex-direction: row;
    gap: 4px;
    height: 44px;
    padding-inline: 3px;
  }
  .key {
    height: 44px;
  }
  .crt.full {
    padding: 0;
  }
  .full .bezel {
    padding: 0;
  }
  .full .in {
    font-size: 14px;
  }
  .esc {
    height: 44px;
  }
}
/* a desk with a finger: the questions and keys at 44px too, and so is every line that opens something and the prompt */
@media (pointer: coarse) {
  .pick {
    min-height: 44px;
  }
  /* a boot row is on the glass empty from the first frame and typed into: it is a thumb tall before its first letter,
     or it grows when the letters come and moves the lines above it (a layout shift) */
  .hit,
  .icp {
    min-height: 44px;
    line-height: 44px;
  }
  /* with every line of a long boot (the cipher's) the 44px questions leave it a pixel taller than a tablet's glass:
     the lines start a little higher, so the first one isn't scrolled under the fade */
  .scroll:not(.from-top) {
    top: 10px;
  }
  .inp {
    display: flex;
    align-items: center;
    min-height: 44px;
  }
  .chs.seg > .ch,
  .key {
    min-height: 44px;
    min-width: 44px;
  }
}
/* a key is never narrower than its word (its 44px floor let the flex row squeeze SIMULATE under its letters); where the
   set shares a tablet's row with the headline, the panel's spacing gives way instead */
.key,
.chs.seg > .ch {
  flex: none;
}
@media (min-width: 921px) and (max-width: 1099px) {
  .panel {
    gap: 4px;
    padding: 8px;
  }
  .knobs {
    gap: 6px;
  }
  .key {
    padding: 0 5px;
    letter-spacing: 0.04em;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cur,
  .rec::before,
  .pic,
  .in,
  .icp,
  .roll::before {
    animation: none !important;
  }
  .snow,
  .ember {
    display: none;
  }
  .key,
  .chs.seg > .ch,
  .dial,
  .eye i {
    transition: none;
  }
}
</style>
