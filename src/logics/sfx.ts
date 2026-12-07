import type { Sound } from './show'
import { fresh, wake } from './audio'
import { showFile } from './show'
import { soundOn } from './sound-on'

// The site's sounds are files only, from the slots in show-manifest.json (public/assets/show/README.md); an event whose
// slot is empty is silent. A file is fetched the first time its event plays. An event played again sooner than its
// gap is dropped, and no more than six play at once, so a knob spun fast or a screen typing never piles into noise.
// Loaded by sound.ts once the visitor has clicked or pressed a key, and only if the manifest lists a sound
export type Sfx
  = | 'key' | 'keyUp' | 'latch' | 'detent' | 'static' | 'on' | 'off' | 'degauss' | 'tick' | 'type' | 'rx'
    | 'press' | 'feed' | 'tear' | 'paper' | 'lift' | 'hangup' | 'dtmf' | 'tape' | 'sweep' | 'unsweep' | 'samaritan'
    | 'blip' | 'ring'

// how loud they play, of the file's own level: everything at 40% (Yu 12-06, it was too loud at full), the taps and
// switches that come in runs (keys, knobs, channel changes, a feed typing in) lower still and cut shorter
const LEVEL = 0.4
const SOFT = 0.25
const SOFT_SET = new Set<Sfx>([
  'key',
  'keyUp',
  'latch',
  'detent',
  'static',
  'tick',
  'type',
  'rx',
  'blip',
  'sweep',
  'unsweep',
  'press',
  'dtmf',
])
// and some say nothing at all: the ones that come on their own, again and again (a relay tick a character, a blip each
// row of the feed or each thing the frame locks on, a key's release after its press). Restraint: a sound answers
// something the visitor did, once (Yu 12-06)
const OFF = new Set<Sfx>(['tick', 'rx', 'blip', 'keyUp'])
// a sound cut short fades over its last 25 ms, so the cut makes no click
const FADE = 0.025

// each event: its slot, the least ms between two of it, and the longest it plays, in seconds (the file may be longer)
const SLOT: Record<Sfx, [Sound, number, number]> = {
  on: ['boot-sound', 400, 1.5],
  tick: ['type', 38, 0.05],
  sweep: ['scan', 200, 0.25],
  unsweep: ['unscan', 200, 0.2],
  static: ['tune', 120, 0.08],
  samaritan: ['samaritan-sound', 2000, 1.5],
  blip: ['blip', 70, 0.3],
  ring: ['ring', 1000, 3],
  key: ['press', 40, 0.06],
  keyUp: ['release', 40, 0.05],
  latch: ['latch', 120, 0.1],
  detent: ['knob', 28, 0.05],
  off: ['power-off', 400, 0.5],
  degauss: ['degauss', 900, 1.5],
  type: ['keystroke', 30, 0.05],
  rx: ['intercept', 210, 0.06],
  press: ['desk-press', 60, 0.1],
  feed: ['printer-feed', 300, 0.8],
  tear: ['printer-tear', 300, 0.3],
  paper: ['print', 150, 0.3],
  lift: ['handset-up', 250, 0.8],
  hangup: ['handset-down', 250, 0.3],
  dtmf: ['dtmf', 60, 0.15],
  tape: ['tape', 250, 0.6],
}
const last = new Map<Sfx, number>()
let voices = 0
const MAX_VOICES = 6

let ctx: AudioContext | undefined
const buffers = new Map<string, Promise<AudioBuffer | undefined>>()
function load(url: string, c: AudioContext) {
  if (!buffers.has(url)) {
    buffers.set(url, fetch(url)
      .then(r => r.arrayBuffer())
      .then(b => c.decodeAudioData(b))
      .catch(() => undefined))
  }
  return buffers.get(url)!
}

/** Plays the event's file, if its slot has one and the gates are open; returns its stop */
export function play(name: Sfx) {
  const [slot, gap, max] = SLOT[name]
  const url = showFile(slot)
  if (!url || OFF.has(name) || !soundOn.value || document.hidden || voices >= MAX_VOICES)
    return
  const now = performance.now()
  if (now - (last.get(name) ?? -1e9) < gap)
    return
  last.set(name, now)
  // a context iOS has closed is replaced, and the files decoded for it go with it
  const c = ctx = fresh(ctx, () => {
    buffers.clear()
    return new AudioContext()
  })
  const src = c.createBufferSource()
  let stopped = false
  voices++
  setTimeout(() => voices--, max * 1000 + 30)
  // asked while it was away, a sound is dropped, not kept to play late in a heap with the rest; one iOS won't let
  // resume is let go, so the next key makes a new one
  Promise.all([
    load(url, c),
    wake(c),
  ]).then(([b, up]) => {
    if (!up && ctx === c && c.state === 'interrupted') {
      ctx = undefined
      c.close().catch(() => {})
    }
    if (!b || !up || stopped || !soundOn.value)
      return
    src.buffer = b
    const vol = c.createGain()
    const level = SOFT_SET.has(name)
      ? SOFT
      : LEVEL
    const t = c.currentTime
    const end = t + Math.min(max, b.duration)
    vol.gain.setValueAtTime(level, t)
    if (b.duration > max) {
      vol.gain.setValueAtTime(level, Math.max(t, end - FADE))
      vol.gain.linearRampToValueAtTime(0, end)
    }
    src.connect(vol).connect(c.destination)
    src.start()
    src.stop(end)
  })
  return () => {
    stopped = true
    try {
      src.stop()
    }
    catch {}
  }
}
