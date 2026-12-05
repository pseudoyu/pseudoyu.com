// The desk's light from the sky over Asakusa (src/logics/sky.ts): where the sun is, mapped into the room so that at
// 15:30 it comes through the window at the top left, and what that makes of the room. After dark the same window lets in
// a cool navy moonlight, so the desk and the edges of things still read. Pure rules, checked without a browser.

export interface RoomSun {
  /** toward the sun from the desk, normalised */
  dir: [number, number, number]
  /** linear RGB */
  color: [number, number, number]
  intensity: number
  /** 0 by day, 1 once the sun is well down: the moon takes the window */
  dark: number
  /** the desk lamp: on as the blue hour comes, full at night */
  lamp: number
}

const R = Math.PI / 180
const MIN = 6e4
const DAY = 864e5
const JST = 9 * 3600e3
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
function smooth(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** the sun's azimuth at 15:30, which the room turns to its window at the top left */
const AZ_1530 = 232
/** the moon: higher than the late sun, through the same window; navy, in linear RGB */
const MOON_EL = 36
const MOON: [number, number, number] = [0.3, 0.42, 0.95]
const MOON_I = 1.5

function toward(az: number, el: number): [number, number, number] {
  const x = Math.cos(az) * Math.cos(el)
  const y = Math.sin(el)
  const z = -Math.sin(az) * Math.cos(el) * 0.6 - 0.08
  const n = Math.hypot(x, y, z)
  return [x / n, y / n, z / n]
}

/**
 * The sun in the room from its elevation and azimuth (degrees, from north, clockwise). The room turns half as fast as
 * the sky, so the window keeps the light on the desk all day: low, amber and from the left late in the afternoon, so
 * long shadows fall to the right; higher, paler and further round toward the front in the morning
 */
export function roomSun(elevation: number, azimuth: number): RoomSun {
  // the long way round is the night side, where nothing lights the desk
  const from = ((azimuth - AZ_1530) % 360 + 540) % 360 - 180
  const az = clamp(-168 - from * 0.5, -205, -115) * R
  const el = clamp(12 + Math.max(0, elevation) * 1.1, 12, 50) * R
  const sun = toward(az, el)
  const moon = toward(-168 * R, MOON_EL * R)
  // warm white high up, amber as it nears the horizon
  const warm = smooth(18, 2, elevation)
  const up = smooth(-1, 6, elevation)
  const dark = smooth(1, -6, elevation)
  // a low sun grazes the desk and would leave it dim: it is made up for, so the panes still read late in the day
  const sunI = 4.2 * up * clamp(0.5 / Math.sin(el), 0.85, 1.5)
  const moonI = MOON_I * dark
  // the colour of whichever gives more light, blended where both do
  const k = moonI / Math.max(1e-6, sunI + moonI)
  const d = sun.map((v, i) => mix(v, moon[i], dark))
  const n = Math.hypot(d[0], d[1], d[2])
  return {
    dir: [d[0] / n, d[1] / n, d[2] / n],
    color: [
      mix(1, MOON[0], k),
      mix(mix(0.9, 0.52, warm), MOON[1], k),
      mix(mix(0.8, 0.22, warm), MOON[2], k),
    ],
    intensity: sunI + moonI,
    dark,
    // switched on, not faded up: it comes on as the page goes dark (sky.ts), at the end of civil dusk
    lamp: elevation < -6
      ? 1
      : 0,
  }
}

/** The morning a rewind runs back to: 08:30 in Tokyo, the last one at least an hour before `t` (ms) */
export function morningOf(t: number) {
  const m = Math.floor((t + JST) / DAY) * DAY - JST + 510 * MIN
  return m > t - 60 * MIN
    ? m - DAY
    : m
}

/** The time a rewind `k` of the way back from `t` shows */
export function rewoundAt(t: number, k: number) {
  return t - k * (t - morningOf(t))
}

/** A new time (minutes) brought within half a day of the one shown, so a dial past midnight glides, not spins a day */
export function nearest(target: number, from: number) {
  return target - Math.round((target - from) / 1440) * 1440
}
