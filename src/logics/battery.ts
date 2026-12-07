import { shallowRef } from 'vue'
import { saving } from '../three/desk/quality'

interface Battery extends EventTarget {
  level: number
  charging: boolean
}

/** The battery is saving itself (quality.ts `saving`): the desk starts still and the CRT's glass stops flickering */
export const lowPower = shallowRef(false)

let asked: Promise<void> | undefined
/** Starts listening to the battery, once; resolves when its first reading is in, or at once where there is none */
export function watchBattery() {
  const nav = typeof navigator === 'undefined'
    ? undefined
    : navigator as Navigator & { getBattery?: () => Promise<Battery> }
  return asked ??= (nav?.getBattery?.() ?? Promise.reject(new Error('no battery')))
    .then((b) => {
      const read = () => lowPower.value = saving(b)
      read()
      b.addEventListener('levelchange', read)
      b.addEventListener('chargingchange', read)
    })
    .catch(() => {})
}
