// The site's light runs on the sun over Asakusa, wherever the visitor is: public astronomy, nothing about Yu.
// Every choice is a time in Tokyo (live = now, Paper = 15:30, Screen = 22:00, At = a time picked on the dial); the
// look follows from the sun then: below -6° (civil twilight) the page is Screen. The desk takes the rest (angle,
// colour, golden hour) from `sky`. index.html runs the same formula before paint, so keep the two in step.
import { useLocalStorage } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'

export type Phase = 'night' | 'dawn' | 'day' | 'golden' | 'dusk'
export type SkyMode = 'live' | 'paper' | 'screen' | 'at'
export interface Sky {
  at: Date
  /** the time in Tokyo, HH:MM */
  jst: string
  elevation: number
  azimuth: number
  phase: Phase
  dark: boolean
  sunrise: string
  sunset: string
}

export const ASAKUSA = { lat: 35.712, lon: 139.797 }
const JST = 9 * 3600e3
const DAY = 864e5
const R = Math.PI / 180
/** the looks' fixed times */
export const PINNED = { paper: '15:30', screen: '22:00' } as const
/** sunrise and sunset: the sun's upper edge on the horizon, refraction included */
const RISE = -0.833

/** NOAA's general solar position (fractional year): elevation and azimuth (from north, clockwise), in degrees */
export function sunAt(date: Date, { lat, lon } = ASAKUSA) {
  const t = +date
  const y = new Date(t).getUTCFullYear()
  const doy = Math.floor((t - Date.UTC(y, 0, 1)) / DAY)
  const h = (t % DAY) / 3600e3
  const g = 2 * Math.PI / ((y % 4
    ? 365
    : 366)) * (doy + (h - 12) / 24)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const ha = ((h * 60 + eq + 4 * lon) / 4 - 180) * R
  const la = lat * R
  const cz = Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha)
  const zen = Math.acos(Math.max(-1, Math.min(1, cz)))
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(decl) * Math.cos(la)) / R + 180
  return { elevation: 90 - zen / R, azimuth: (az + 360) % 360 }
}

export function phaseOf(elevation: number, rising: boolean): Phase {
  if (elevation < -6)
    return 'night'
  if (elevation < 0)
    return rising ? 'dawn' : 'dusk'
  if (elevation < 6 && !rising)
    return 'golden'
  return 'day'
}

/** HH:MM in Tokyo */
export function jstOf(date: Date) {
  return new Date(+date + JST).toISOString().slice(11, 16)
}
/** Tokyo's midnight on the day of `date`, as an instant */
function tokyoMidnight(date: Date) {
  return Math.floor((+date + JST) / DAY) * DAY - JST
}

/** sunrise and sunset over Asakusa on the day it is in Tokyo at `date`, as HH:MM JST */
export function sunTimes(date: Date) {
  const day = tokyoMidnight(date)
  const e = (t: number) => sunAt(new Date(t)).elevation - RISE
  const out = { sunrise: '', sunset: '' }
  const step = 15 * 6e4
  for (let t = day; t < day + DAY; t += step) {
    const a = e(t)
    const b = e(t + step)
    if ((a < 0) === (b < 0))
      continue
    let lo = t
    let hi = t + step
    while (hi - lo > 1000) {
      const m = (lo + hi) / 2
      if ((e(m) < 0) === (a < 0))
        lo = m
      else hi = m
    }
    // round to the nearest minute, as almanacs do
    out[a < 0
      ? 'sunrise'
      : 'sunset'] = jstOf(new Date(Math.round(lo / 6e4) * 6e4))
  }
  return out
}

/** the instant a choice stands for: now, or the pinned or picked time on today's date in Tokyo */
export function timeFor(mode: SkyMode, at: string, now: Date) {
  if (mode === 'live')
    return now
  const hm = mode === 'at'
    ? at
    : PINNED[mode]
  const [hh, mm] = hm.split(':').map(Number)
  return new Date(tokyoMidnight(now) + ((hh || 0) * 60 + (mm || 0)) * 6e4)
}

export function replayOf(mode: SkyMode, jst: string) {
  return mode === 'live'
    ? ''
    : `REPLAY ${jst}`
}

/** the next sunrise or sunset over Asakusa after `at`: which, at what time in Tokyo, and how many minutes off */
export function nextTurn(at: Date) {
  const day = tokyoMidnight(at)
  for (const d of [day, day + DAY]) {
    const t = sunTimes(new Date(d))
    for (const [kind, hm] of [
      ['SUNRISE', t.sunrise],
      ['SUNSET', t.sunset],
    ] as const) {
      const when = d + (+hm.slice(0, 2) * 60 + +hm.slice(3, 5)) * 6e4
      if (hm && when > +at) {
        return {
          kind,
          at: hm,
          min: Math.round((when - +at) / 6e4),
        }
      }
    }
  }
  return null
}

export function skyOf(at: Date): Sky {
  const { elevation, azimuth } = sunAt(at)
  const rising = sunAt(new Date(+at + 6e4)).elevation > elevation
  return {
    at,
    jst: jstOf(at),
    elevation,
    azimuth,
    phase: phaseOf(elevation, rising),
    dark: elevation < -6,
    ...sunTimes(at),
  }
}

/** the middle of the map round the window (scripts/asakusa-map.ts's box): the overhead feed's id */
export const FEED = { lat: 35.7125, lon: 139.795 }
/** 35.7125N 139.7950E */
export function coordOf(lat: number, lon: number, dp = 4) {
  return `${Math.abs(lat).toFixed(dp)}${lat < 0
    ? 'S'
    : 'N'} ${Math.abs(lon).toFixed(dp)}${lon < 0
    ? 'W'
    : 'E'}`
}

/**
 * The weather heyanpo passes for Asakusa (a WMO code, the cloud cover in %), as the map shows it: rain or snow over
 * the feed, and the HUD's word. Nothing known, nothing shown
 */
export function weatherOf(code: number | null | undefined, cloud?: number | null) {
  if (code == null)
    return { kind: '' as const, word: '' }
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86
  const rain = !snow && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95)
  const pct = cloud == null
    ? null
    : Math.round(Math.min(100, Math.max(0, cloud)))
  const word = code >= 95
    ? 'STORM'
    : snow
      ? 'SNOW'
      : code >= 51 && code <= 57
        ? 'DRIZZLE'
        : rain
          ? 'RAIN'
          : code === 45 || code === 48
            ? 'FOG'
            : pct != null
              ? pct < 10
                ? 'CLEAR'
                : `CLOUD ${pct}%`
              : [
                  'CLEAR',
                  'MAINLY CLEAR',
                  'PARTLY CLOUDY',
                  'OVERCAST',
                ][code] ?? ''
  return {
    kind: snow
      ? 'snow' as const
      : rain ? 'rain' as const : '' as const,
    word,
  }
}

/**
 * something real just happened on the page (the Machine's view came on, a sound played, the set powered up): a camera
 * on the map round the window goes live for a moment (SkyMap.vue)
 */
export const feed = shallowRef(0)
export function feedLive() {
  feed.value++
}

// ---- the state: one choice, kept in the browser ----
const KEY = 'poi-sky'
const browser = typeof window !== 'undefined'
// the old Paper/Screen switch, read once: light → Paper, dark → Screen, auto → live
if (browser && localStorage.getItem(KEY) == null) {
  const old = localStorage.getItem('vueuse-color-scheme')
  if (old) {
    localStorage.setItem(KEY, old === 'light'
      ? 'paper'
      : old === 'dark'
        ? 'screen'
        : 'live')
    localStorage.removeItem('vueuse-color-scheme')
  }
}
export const skyMode = useLocalStorage<SkyMode>(KEY, 'live')
export const skyAt = useLocalStorage(`${KEY}-at`, '12:00')
const now = shallowRef(new Date())
export const sky = computed<Sky>(() => skyOf(timeFor(skyMode.value, skyAt.value, now.value)))
/** the time in Tokyo now, whatever the look: a clock never shows a pinned time */
export const clock = computed(() => jstOf(now.value))
/** a pinned or picked look is a replay of that time and says so: 'REPLAY 22:00'; live, '' */
export const replay = computed(() => replayOf(skyMode.value, sky.value.jst))
/** the three looks, as every picker names them; a picked time shows as its replay */
export const LOOKS = [
  ['live', 'LIVE'],
  ['paper', 'DAY'],
  ['screen', 'NIGHT'],
] as const
/** the sun on a dial's strip is being dragged: the desk follows it closely, and eases once it is let go */
export const skyHeld = ref(false)
/** a time on today's dial, in minutes after Tokyo's midnight: the look follows it */
export function pickAt(minutes: number) {
  const v = Math.max(0, Math.min(1439, Math.round(minutes)))
  skyAt.value = `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
  skyMode.value = 'at'
}
/** a quarter of an hour on or back from the time shown, to whole quarters */
export function stepAt(dir: 1 | -1) {
  const [h, m] = sky.value.jst.split(':').map(Number)
  const cur = h * 60 + m
  pickAt(dir > 0
    ? Math.floor(cur / 15) * 15 + 15
    : Math.ceil(cur / 15) * 15 - 15)
}
/** live mode just crossed -6° with the page open: SkyDial says so */
export const crossing = ref<{ kind: 'SUNSET' | 'SUNRISE', at: string, key: number } | null>(null)

let fade = false
let last = Date.now()
function tick() {
  if (document.visibilityState !== 'visible')
    return
  const was = sky.value.dark
  const open = Date.now() - last < 150e3
  last = Date.now()
  now.value = new Date()
  const is = sky.value
  if (skyMode.value === 'live' && was !== is.dark && open) {
    fade = true
    crossing.value = {
      kind: is.dark ? 'SUNSET' : 'SUNRISE',
      at: is.dark ? is.sunset : is.sunrise,
      key: Date.now(),
    }
  }
}

// one crossfade of the page colours (SkyDial's view-transition rules) when live mode crosses; else at once
function paint(dark: boolean) {
  const el = document.documentElement
  const soft = fade
  fade = false
  if (el.classList.contains('dark') === dark)
    return
  const vt = (document as any).startViewTransition
  if (!soft || !vt || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.classList.toggle('dark', dark)
    return
  }
  el.classList.add('sky-x')
  vt.call(document, () => el.classList.toggle('dark', dark)).finished.finally(() => el.classList.remove('sky-x'))
}

if (browser) {
  // on the minute, while the tab is in front
  setTimeout(() => {
    tick()
    setInterval(tick, 6e4)
  }, 6e4 - Date.now() % 6e4)
  document.addEventListener('visibilitychange', tick)
  watch(() => sky.value.dark, paint, { immediate: true })
}
