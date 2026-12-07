import type { Sfx } from './sfx'
import { machineView, samaritanOn } from './machine'
import { showSounds } from './show'
import { soundOn } from './sound-on'
import { once } from './stale'

export { soundOn }
export type { Sfx }

// The site's sounds: events the pages raise, each played from its file in the manifest (sfx.ts), silent without one.
// On unless the visitor turns them off (remembered), and nothing at all, not even an AudioContext, before their first
// click or key (the browser's rule), in a hidden tab, while off, or while the manifest lists no sound
let armed = false
// the player comes with the first gesture, never in the page's first script; asked again if that load failed
const bank = once(() => import('./sfx'))
if (typeof window !== 'undefined' && showSounds) {
  const arm = (e: Event) => {
    if (!e.isTrusted)
      return
    armed = true
    removeEventListener('pointerdown', arm, true)
    removeEventListener('keydown', arm, true)
    if (soundOn.value)
      bank().catch(() => {})
  }
  addEventListener('pointerdown', arm, true)
  addEventListener('keydown', arm, true)
  // the view and the takeover each have a sound of their own, wherever they are started from
  watch(machineView, v => sfx(v ? 'sweep' : 'unsweep'))
  watch(samaritanOn, v => v && sfx('samaritan'))
}

function open() {
  return showSounds && armed && soundOn.value && typeof window !== 'undefined' && !document.hidden
}

/**
 * One of the machine's sounds: a key, a knob's notch, the tube, the printer, the handset. Rate-limited in sfx.ts, so a
 * call per event is fine; one asked before the player has loaded and that would come late is dropped
 */
export function sfx(name: Sfx) {
  if (!open())
    return
  const at = performance.now()
  bank().then(m => performance.now() - at < 150 && m.play(name), () => {})
}

/**
 * A touch answered in the hand, on a phone that can (ryOS's useVibration; Android, since iOS gives pages no vibration):
 * under the same gates as the sounds, so SOUND off is quiet in the hand too
 */
export function buzz(pattern: number | number[]) {
  if (open() && 'vibrate' in navigator)
    navigator.vibrate(pattern)
}

/** The frame locks onto something */
export function blip() {
  sfx('blip')
}

/** Line 4's ring muted: the key beside the phone on home. Picking up, dialling and every other sound are not its (Yu 12-07) */
export const ringMuted = useLocalStorage('machine.ring-muted', false)
const RING_EVERY = 6000
const RINGS = 6

/**
 * Line 4 rings: once every six seconds, six heard at most, while the tab is in front and the ring isn't muted. Hidden or
 * muted it stops at once; in front again or unmuted it carries on. Returns its stop
 */
export function ringTone() {
  if (typeof window === 'undefined')
    return () => {}
  let stop: (() => void) | undefined
  let heard = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let done = false
  const hush = () => {
    stop?.()
    stop = undefined
  }
  const next = () => {
    clearTimeout(timer)
    if (done || heard >= RINGS)
      return
    if (open() && !ringMuted.value) {
      heard++
      bank().then((m) => {
        if (!done && !document.hidden && !ringMuted.value) {
          stop = m.play('ring')
          buzz([400, 200, 400])
        }
      }, () => {})
    }
    timer = setTimeout(next, RING_EVERY)
  }
  const onShow = () => document.hidden
    ? hush()
    : next()
  document.addEventListener('visibilitychange', onShow)
  const unwatch = watch(ringMuted, m => m
    ? hush()
    : next())
  next()
  return () => {
    done = true
    clearTimeout(timer)
    hush()
    document.removeEventListener('visibilitychange', onShow)
    unwatch()
  }
}
