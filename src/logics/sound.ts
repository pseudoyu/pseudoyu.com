import type { Sfx } from './sfx'
import { machineView, samaritanOn } from './machine'
import { showSounds } from './show'
import { soundOn } from './sound-on'

export { soundOn }
export type { Sfx }

// The site's sounds: events the pages raise, each played from its file in the manifest (sfx.ts), silent without one.
// On unless the visitor turns them off (remembered), and nothing at all, not even an AudioContext, before their first
// click or key (the browser's rule), in a hidden tab, while off, or while the manifest lists no sound
let armed = false
// the player comes with the first gesture, never in the page's first script
let bank: Promise<typeof import('./sfx')> | undefined
if (typeof window !== 'undefined' && showSounds) {
  const arm = (e: Event) => {
    if (!e.isTrusted)
      return
    armed = true
    removeEventListener('pointerdown', arm, true)
    removeEventListener('keydown', arm, true)
    if (soundOn.value)
      bank ??= import('./sfx')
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
  ;(bank ??= import('./sfx')).then(m => performance.now() - at < 150 && m.play(name))
}

/** The frame locks onto something */
export function blip() {
  sfx('blip')
}

/** Line 4 rings; returns its stop */
export function ringTone() {
  if (!open())
    return () => {}
  let stop: (() => void) | undefined
  let hushed = false
  ;(bank ??= import('./sfx')).then((m) => {
    if (!hushed)
      stop = m.play('ring')
  })
  return () => {
    hushed = true
    stop?.()
  }
}
