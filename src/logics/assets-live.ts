import type { MaybeElementRef } from '@vueuse/core'
import type { Ref } from 'vue'
import type { Asset, Roster } from './assets'
import { StorageSerializers } from '@vueuse/core'
import { byKind, counts, fake, order, step } from './assets'
import { jstDay } from './jst'
import { useNow } from './now'

// The assets as the panel and channel 4 both show them: one roster for the site, kept for the day in this browser so
// the numbers hold across visits. An asset that comes in is fresh for a moment (its box locks on); one that stops
// stays in its place a little longer, released, then goes
const FRESH = 1200
const GONE = 2400

export interface Item extends Asset {
  fresh: boolean
  gone: boolean
}

const kept = useLocalStorage<Roster | null>('machine.assets', null, { serializer: StorageSerializers.object })
// dev only: fake counts, so every density can be seen without the feed (?assets=30, or assets('claude:5,pi:2') in the
// console); its numbers live in memory and never touch the kept roster
const pretend = ref<Record<string, number> | null>(null)
const mem = ref<Roster | null>(null)
function valid(r: Roster | null) {
  return r && Array.isArray(r.live) && typeof r.next === 'number'
    ? r
    : null
}
const roster = computed({
  get: () => pretend.value
    ? mem.value
    : valid(kept.value),
  set: (r) => {
    if (pretend.value)
      mem.value = r
    else
      kept.value = r
  },
})
const fresh = ref(new Set<number>())
const gone = ref<Asset[]>([])
/** The asset last questioned in the panel; the Machine boxes it in yellow */
export const questioned = ref<number | null>(null)
/**
 * The last asset released while the page was open (its work done): the desk's mini acknowledges it once. Never one
 * that stopped while nobody was watching, so the first count after the page opens says nothing
 */
export const released = shallowRef<{ no: number, k: string, n: number, key: number } | null>(null)
let primed = false

let started = false
function start(want: Ref<Record<string, number> | null>) {
  started = true
  if (import.meta.env.DEV) {
    const spec = new URLSearchParams(location.search).get('assets')
    if (spec != null)
      pretend.value = fake(spec)
    ;(window as any).assets = (s: string | number) => {
      pretend.value = fake(String(s))
    }
  }
  watch(() => pretend.value ?? want.value, (w) => {
    if (!w)
      return
    const t = Date.now()
    const { r, came, went } = step(roster.value, w, jstDay(t), t)
    roster.value = r
    if (came.length) {
      fresh.value = new Set([
        ...fresh.value,
        ...came.map(a => a.no),
      ])
      setTimeout(() => {
        const s = new Set(fresh.value)
        came.forEach(a => s.delete(a.no))
        fresh.value = s
      }, FRESH)
    }
    if (went.length) {
      gone.value = [
        ...gone.value,
        ...went,
      ]
      setTimeout(() => gone.value = gone.value.filter(a => !went.includes(a)), GONE)
      if (went.some(a => a.no === questioned.value))
        questioned.value = null
      if (primed) {
        released.value = {
          no: went[went.length - 1].no,
          k: went[went.length - 1].k,
          n: went.length,
          key: t,
        }
      }
    }
    primed = true
  }, { immediate: true })
}

// one hour in six, an empty board gets the rarer line
const RARE = 'NOTHING RUNNING. EVEN I WAIT SOMETIMES.'

export function useAssets(el: MaybeElementRef) {
  const { now, down } = useNow(el)
  const want = computed(() => counts(now.value?.agents))
  if (typeof window !== 'undefined' && !started)
    effectScope(true).run(() => start(want))
  const ready = computed(() => !!pretend.value || !!want.value)
  const list = computed<Item[]>(() => ready.value
    ? [
        ...(roster.value?.live ?? []).map(a => ({
          ...a,
          fresh: fresh.value.has(a.no),
          gone: false,
        })),
        ...gone.value.map(a => ({ ...a, fresh: false, gone: true })),
      ].sort(byKind)
    : [])
  const n = computed(() => roster.value?.live.length ?? 0)
  /** by kind, in the site's order, with the released ones still counted in their group's place */
  const kinds = computed(() => {
    const m = new Map<string, Item[]>()
    for (const a of list.value) {
      m.set(a.k, [
        ...(m.get(a.k) ?? []),
        a,
      ])
    }
    return [...m].map(([k, items]) => ({ k, items, n: items.filter(a => !a.gone).length })).sort((a, b) => order(a.k) - order(b.k) || a.k.localeCompare(b.k))
  })
  const tally = computed(() => kinds.value.filter(g => g.n).map(g => `${g.k.toUpperCase()} ${g.n}`).join(' · '))
  /** numbers given out today, the day's census */
  const seen = computed(() => (roster.value?.next ?? 1) - 1)
  const idle = computed(() => {
    const h = new Date(Date.now() + 9 * 3600e3).getUTCHours()
    return h % 6 === 3
      ? RARE
      : 'ALL ASSETS IDLE'
  })
  return {
    ready,
    down,
    list,
    n,
    kinds,
    tally,
    seen,
    idle,
  }
}

export const pad = (no: number) => String(no).padStart(2, '0')
