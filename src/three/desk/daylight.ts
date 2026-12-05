// The desk's light from the sky over Asakusa (src/logics/sky.ts): where the sun is, mapped into the room so that at
// 15:30 it comes through the window at the top left, and what that makes of the room. Pure rules, checked without a
// browser.

export interface RoomSun {
  /** toward the sun from the desk, normalised */
  dir: [number, number, number]
  /** linear RGB */
  color: [number, number, number]
  intensity: number
  /** 0 by day, 1 once the sun is well down: the CRT's glow takes the room */
  dark: number
  /** the desk lamp, on only at night */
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
  const x = Math.cos(az) * Math.cos(el)
  const y = Math.sin(el)
  const z = -Math.sin(az) * Math.cos(el) * 0.6 - 0.08
  const n = Math.hypot(x, y, z)
  // warm white high up, amber as it nears the horizon
  const warm = smooth(18, 2, elevation)
  const up = smooth(-1, 6, elevation)
  return {
    dir: [x / n, y / n, z / n],
    color: [
      1,
      mix(0.9, 0.52, warm),
      mix(0.8, 0.22, warm),
    ],
    // a low sun grazes the desk and would leave it dim: it is made up for, so the panes still read late in the day
    intensity: 4.2 * up * clamp(0.5 / Math.sin(el), 0.85, 1.5),
    dark: smooth(1, -6, elevation),
    lamp: smooth(-4, -8, elevation),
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
