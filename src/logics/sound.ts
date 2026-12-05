import { showFile } from './show'
import { soundOn } from './sound-on'

export { soundOn }

// The site's two sounds, off until the visitor turns them on (remembered): a blip when the frame locks onto something,
// and line 4's ring. Both are synthesised here; a file in the manifest (blip, ring) plays instead. Nothing is fetched
// or played while it is off
let ctx: AudioContext | undefined
const buffers = new Map<string, Promise<AudioBuffer | undefined>>()

function audio() {
  if (!soundOn.value || typeof window === 'undefined' || document.hidden)
    return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended')
    ctx.resume().catch(() => {})
  return ctx
}

function file(url: string, c: AudioContext) {
  if (!buffers.has(url)) {
    buffers.set(url, fetch(url)
      .then(r => r.arrayBuffer())
      .then(b => c.decodeAudioData(b))
      .catch(() => undefined))
  }
  return buffers.get(url)!
}

/** A file from the manifest, if there is one; true if it took the call */
function play(slot: 'blip' | 'ring', c: AudioContext) {
  const url = showFile(slot)
  if (!url)
    return
  const src = c.createBufferSource()
  file(url, c).then((b) => {
    if (!b || !soundOn.value)
      return
    src.buffer = b
    src.connect(c.destination)
    src.start()
  })
  return () => {
    try {
      src.stop()
    }
    catch {}
  }
}

function tone(c: AudioContext, freqs: number[], at: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const g = c.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(vol, at + 0.004)
  g.gain.setValueAtTime(vol, at + dur - 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  g.connect(c.destination)
  const oscs = freqs.map((f) => {
    const o = c.createOscillator()
    o.type = type
    o.frequency.value = f
    o.connect(g)
    o.start(at)
    o.stop(at + dur + 0.02)
    return o
  })
  return oscs
}

let lastBlip = 0
/** The frame locks: a short square blip, a fifth up, at most one in 70 ms */
export function blip() {
  const c = audio()
  if (!c || performance.now() - lastBlip < 70)
    return
  lastBlip = performance.now()
  if (play('blip', c))
    return
  const t = c.currentTime
  tone(c, [1320], t, 0.035, 0.04, 'square')
  tone(c, [1980], t + 0.04, 0.03, 0.03, 'square')
}

/** Line 4: `times` rings, each two short bursts of a two-tone bell, 1.6 s apart (the handset's shake). Returns stop */
export function ringTone(times = 4) {
  const c = audio()
  if (!c)
    return () => {}
  const f = play('ring', c)
  if (f)
    return f
  const t = c.currentTime + 0.02
  const oscs: OscillatorNode[] = []
  for (let i = 0; i < times; i++) {
    for (const d of [0, 0.5])
      oscs.push(...tone(c, [440, 480], t + i * 1.6 + d, 0.4, 0.05))
  }
  return () => oscs.forEach((o) => {
    try {
      o.stop()
    }
    catch {}
  })
}
