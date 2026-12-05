// How the desk moves a value toward the state it was given: heyanpo's critically damped spring, and the detents of a
// knob. Pure maths, checked without a browser.

/** A value chasing its target, with the speed it has now */
export interface Spring { value: number, vel: number, target: number }

export const spring = (value: number): Spring => ({ value, vel: 0, target: value })

/**
 * One step of a critically damped spring: it leaves rest gently, follows a moving target, never overshoots, and a
 * jump settles in about 2.5 × `smoothTime` seconds. Says whether it is still moving
 */
export function stepSpring(s: Spring, smoothTime: number, dt: number): boolean {
  if (s.value === s.target && s.vel === 0)
    return false
  const eps = 1e-3 * Math.max(1, Math.abs(s.target))
  if (dt <= 0)
    return true
  const omega = 2 / Math.max(1e-4, smoothTime)
  const x = omega * dt
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = s.value - s.target
  const temp = (s.vel + omega * change) * dt
  let vel = (s.vel - omega * temp) * exp
  let out = s.target + (change + temp) * exp
  if ((s.target - s.value > 0) === (out > s.target)) {
    out = s.target
    vel = 0
  }
  s.value = out
  s.vel = vel
  if (Math.abs(out - s.target) < eps && Math.abs(vel) < eps * 10) {
    s.value = s.target
    s.vel = 0
    return false
  }
  return true
}

/** Sets a spring's target; `now` puts the value there at once (reduced motion) */
export function aim(s: Spring, target: number, now = false) {
  s.target = target
  if (now) {
    s.value = target
    s.vel = 0
  }
}

/** A knob with `n` stops between 0 and 1: the stop nearest to where the hand has turned it */
export function detent(raw: number, n: number) {
  const v = Math.min(1, Math.max(0, raw))
  return n > 1
    ? Math.round(v * (n - 1)) / (n - 1)
    : v
}

/** The stop index of a value on a knob of `n` stops */
export function stopOf(v: number, n: number) {
  return Math.round(Math.min(1, Math.max(0, v)) * (n - 1))
}

/** 0 to 1 and back to 0 over `ms`, eased at both ends: a press, a bell's swing */
export function pulse(t: number, ms: number) {
  if (t <= 0 || t >= ms)
    return 0
  return Math.sin(Math.PI * t / ms)
}

/** A bell's shake: fast, fading, `hz` swings a second for `ms` */
export function shake(t: number, ms: number, hz = 18) {
  if (t <= 0 || t >= ms)
    return 0
  return Math.sin(t / 1000 * hz * Math.PI * 2) * (1 - t / ms)
}
