// How much the desk asks of the machine, heyanpo's way: a tier to start on from what the device looks fit for, one
// step down when frames stay slow, and whether there is a desk at all. Pure rules, checked without a browser.

/** 2 a desktop, 1 a phone or a weak laptop, 0 what is left when even that is slow */
export type Tier = 0 | 1 | 2

export interface Quality {
  /** the most device pixels per CSS pixel */
  dpr: number
  /** the sun's shadow map */
  shadow: number
  /** the desk lamp casts a shadow too */
  lampShadow: boolean
  /** splat motes in the air */
  dust: number
  /** the rewind's warp, a second pass over the picture */
  warp: boolean
}

export const QUALITY: Record<Tier, Quality> = {
  2: {
    dpr: 2,
    shadow: 2048,
    lampShadow: true,
    dust: 400,
    warp: true,
  },
  1: {
    dpr: 1.75,
    shadow: 1024,
    lampShadow: false,
    dust: 160,
    warp: false,
  },
  0: {
    dpr: 1.25,
    shadow: 1024,
    lampShadow: false,
    dust: 0,
    warp: false,
  },
}

export interface Device {
  width: number
  height: number
  /** the main pointer is a finger */
  coarse: boolean
  cores?: number
  /** gigabytes, where the browser says */
  memory?: number
}

/** The tier a device starts on: a small or touch screen is a phone, few cores or little memory a weak machine */
export function pickTier(d: Device): Tier {
  const cores = d.cores ?? 8
  const memory = d.memory ?? 8
  if (cores <= 2 || memory <= 2)
    return 0
  const phone = d.coarse || Math.min(d.width, d.height) < 600
  return phone || cores <= 4 || memory <= 4
    ? 1
    : 2
}

export interface Env extends Device {
  webgl: boolean
  saveData: boolean
  reduced: boolean
  /** the battery is saving (`saving`) */
  lowPower: boolean
}

/**
 * A battery saving itself, ryOS's way (useBatterySaver there): under 20% and off the charger. Only Chromium says; Safari
 * and Firefox don't, and that counts as not saving
 */
export function saving(b?: { level: number, charging: boolean }) {
  return !!b && !b.charging && b.level < 0.2
}

/**
 * What the home shows: the live desk, one still picture of it (reduced motion or a battery saving: no dust, no warp,
 * nothing moving by itself), or the DOM objects as they are (no WebGL, Save-Data, a weak device)
 */
export function deskMode(e: Env): 'live' | 'still' | 'none' {
  if (!e.webgl || e.saveData)
    return 'none'
  if ((e.cores ?? 8) <= 2 || (e.memory ?? 8) <= 2)
    return 'none'
  return e.reduced || e.lowPower
    ? 'still'
    : 'live'
}

/** A frame is slow when it takes more than twice what was asked, against a 60 Hz screen at best */
export const isSlow = (gap: number, wanted: number) => gap > Math.max(wanted, 1000 / 60) * 2 + 4

export interface Watchdog {
  frame: (gap: number, wanted: number, now: number) => void
  rest: (now: number) => void
}

/**
 * Watches the frames and calls `step` when most of the last `of` were slow (26 of 40). After a step, and for `settle`
 * ms after mounting, it looks away: shaders are compiling
 */
export function createWatchdog(step: () => void, o: { of?: number, slow?: number, settle?: number } = {}): Watchdog {
  const of = o.of ?? 40
  const limit = o.slow ?? 26
  const settle = o.settle ?? 1500
  let seen: boolean[] = []
  let quietUntil = 0
  return {
    frame(gap, wanted, now) {
      // a quarter second is a pause (another tab, a long task), not a slow frame
      if (now < quietUntil || !(gap > 0) || gap > 250)
        return
      seen.push(isSlow(gap, wanted))
      if (seen.length > of)
        seen.shift()
      if (seen.length < of || seen.filter(Boolean).length < limit)
        return
      seen = []
      quietUntil = now + settle
      step()
    },
    rest(now) {
      seen = []
      quietUntil = now + settle
    },
  }
}

export const stepDown = (t: Tier): Tier => Math.max(0, t - 1) as Tier
