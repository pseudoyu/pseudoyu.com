// The Machine: the state behind the window. The visitor's number and what they read stay in this browser
// (localStorage) and are never sent anywhere.
import type { RouteRecordNormalized } from 'vue-router'
import type { DailyPage, DailyPost } from '../../api/daily/_shared'

export interface MachineRecord {
  path: string
  title: string
  date: string
  type: string
  lang?: string
  duration?: string
  /** R-001 is the oldest record on the site */
  no: number
}

/** Every dated, published post the site has, newest first, numbered oldest = 1 */
export function machineRecords(routes: RouteRecordNormalized[]): MachineRecord[] {
  const list = routes
    .filter(r => (r.path.startsWith('/posts') || r.path.startsWith('/zh') || r.path.startsWith('/notes')) && !r.path.endsWith('.html'))
    .map(r => ({ r, fm: (r.meta.frontmatter || {}) as Record<string, any> }))
    .filter(({ fm }) => fm.date && !fm.draft && !fm.redirect)
    .map(({ r, fm }) => ({
      path: r.path,
      title: String(fm.title || '').trim(),
      date: new Date(fm.date).toISOString(),
      type: String(fm.type || 'blog'),
      lang: fm.lang,
      duration: fm.duration,
      no: 0,
    }))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  list.forEach((p, i) => p.no = list.length - i)
  return list
}

export function recordNo(n: number) {
  return `R-${String(n).padStart(3, '0')}`
}

/** Every section, in the order the status line and `ls` show them */
export const SECTIONS = [
  ['Blog', '/posts'],
  ['Daily', '/daily'],
  ['Projects', '/projects'],
  ['Talks', '/talks'],
  ['Media', '/media'],
  ['Photos', '/photos'],
  ['Chat', '/chat'],
  ['House', '/house'],
] as const

export const PAGES = [
  ['Blog', '/posts'],
  ['Notes', '/notes'],
  ['Talks', '/talks'],
  ['Podcasts', '/podcasts'],
  ['Daily', '/daily'],
  ['Projects', '/projects'],
  ['Media', '/media'],
  ['Photos', '/photos'],
  ['Friends', '/friends'],
  ['Sponsors', '/sponsors-list'],
  ['Chat', '/chat'],
  ['About', '/about'],
  ['House', '/house'],
] as const

/** A page's name by its path, for crumbs and the title strip; anything else shows its path */
export function pageName(path: string) {
  return PAGES.find(([, to]) => to === path)?.[0]
}

/**
 * Icons from the theme's own set (poi-theme themes/icons/machine/icons-classic, MIT; copied into
 * public/icons/machine with its LICENSE), one per page and a few for the rest
 */
const ICONS: Record<string, string> = {
  '/': 'user-desktop',
  '/posts': 'folder-documents',
  '/notes': 'text-x-generic',
  '/talks': 'audio-input-microphone',
  '/podcasts': 'audio-volume-high',
  '/daily': 'network-wireless-hotspot',
  '/projects': 'folder-development',
  '/media': 'folder-videos',
  '/photos': 'folder-pictures',
  '/friends': 'network-workgroup',
  '/sponsors-list': 'preferences-desktop-effects',
  '/chat': 'preferences-desktop-feedback',
  '/about': 'preferences-desktop-user',
  '/house': 'go-home',
  'record': 'text-x-generic',
  'command': 'com.mitchellh.ghostty',
  'rss': 'network-wireless-symbolic',
  'github': 'folder-network',
}
export function iconFor(key: string) {
  const name = ICONS[key]
  return name && `/icons/machine/${name}.svg`
}

/** Four corner marks around a box, as one SVG path: the scan frame the glyphs, skylines and targets share */
export function corners(x: number, y: number, w: number, h: number, l: number) {
  return `M${x} ${y + l} V${y} H${x + l} M${x + w - l} ${y} H${x + w} V${y + l} M${x + w} ${y + h - l} V${y + h} H${x + w - l} M${x + l} ${y + h} H${x} V${y + h - l}`
}

// ---- the visitor ----
const visitorNo = useLocalStorage('machine.visitor', '')
/** records read to the end */
const readPaths = useLocalStorage<string[]>('machine.read', [])
/** records opened, finished or not */
const openedPaths = useLocalStorage<string[]>('machine.opened', [])
/** the Tokyo days this browser came by */
const visitDays = useLocalStorage<string[]>('machine.days', [])

const norm = (path: string) => path.replace(/\/$/, '')

/** A numbered series ("周报 #87 - …"): the part before the number */
export function seriesOf(r: MachineRecord) {
  return r.title.match(/^([^#]+)#\d/)?.[1].trim().toLowerCase()
}

/** Its day turns over at midnight in Tokyo */
export function jstDay(d = new Date()) {
  return jst(d.toISOString()).slice(0, 10)
}

export const CLASSES = ['IRRELEVANT', 'RELEVANT', 'ASSET'] as const

/** 0 irrelevant; 1 relevant after three records read; 2 an asset after a whole series read or three days back */
function levelOf(read: string[], days: string[], records: MachineRecord[]) {
  const done = new Set(read)
  const series = new Map<string, MachineRecord[]>()
  for (const r of records) {
    const s = seriesOf(r)
    if (s) {
      series.set(s, [
        ...(series.get(s) || []),
        r,
      ])
    }
  }
  if (days.length >= 3 || [
    ...series.values(),
  ].some(l => l.length > 1 && l.every(r => done.has(norm(r.path))))) {
    return 2
  }
  return read.length >= 3
    ? 1
    : 0
}

export function useVisitor() {
  const mounted = useMounted()
  const records = machineRecords(useRouter().getRoutes())
  onMounted(() => {
    if (!visitorNo.value)
      visitorNo.value = String(1000 + Math.floor(Math.random() * 9000))
    const today = jstDay()
    if (!visitDays.value.includes(today))
      visitDays.value = [...visitDays.value, today]
  })
  // the server knows nobody: until the page is mounted every visitor is the same blank one
  const read = computed(() => mounted.value
    ? readPaths.value
    : [])
  const level = computed(() => mounted.value
    ? levelOf(readPaths.value, visitDays.value, records)
    : 0)
  return {
    no: computed(() => (mounted.value && visitorNo.value) || '····'),
    cls: computed(() => CLASSES[level.value]),
    level,
    relevant: computed(() => level.value >= 1),
    asset: computed(() => level.value >= 2),
    read,
  }
}

export function markRead(path: string) {
  const p = norm(path)
  if (!readPaths.value.includes(p))
    readPaths.value = [...readPaths.value, p]
}

export function markOpened(path: string) {
  const p = norm(path)
  if (!openedPaths.value.includes(p))
    openedPaths.value = [...openedPaths.value, p]
}

export function isRead(path: string) {
  return readPaths.value.includes(norm(path))
}

// ---- its predictions: from the record's length and this visitor's own history, nothing else ----
export function minutes(r: MachineRecord) {
  return Number.parseInt(r.duration || '') || undefined
}

/**
 * The chance this visitor reads a record to the end. Their finish rate (finished / opened, starting from 1 in 2)
 * holds for a record of the length they usually open; each minute more or less is one more or less chance to stop.
 */
export function pFinish(r: MachineRecord, records: MachineRecord[]) {
  if (isRead(r.path))
    return 1
  const seen = new Set([
    ...openedPaths.value,
    ...readPaths.value,
  ])
  const rate = (readPaths.value.length + 1) / (seen.size + 2)
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1)
  const opened = records.filter(x => seen.has(norm(x.path))).map(minutes).filter(m => m !== undefined)
  const typical = mean(opened.length
    ? opened
    : records.map(minutes).filter(m => m !== undefined)) || 1
  return rate ** ((minutes(r) ?? typical) / typical)
}

export interface Pick {
  record: MachineRecord
  /** pFinish of the record */
  p: number
  /** one line on why, in capitals */
  reason: string
  /** every unread record it weighed, best first */
  ranked: MachineRecord[]
}

/**
 * The record it would hand this visitor next: unread, most likely to be finished, weighted up by how many read
 * records are like it (same series, or same kind and language). The same answer every time until they read more.
 */
export function pickNext(records: MachineRecord[]): Pick | undefined {
  const done = new Set(readPaths.value)
  const finished = records.filter(r => done.has(norm(r.path)))
  const scored = records
    .filter(r => !done.has(norm(r.path)))
    .map((r) => {
      const s = seriesOf(r)
      const like = finished.filter(f => s
        ? seriesOf(f) === s
        : f.type === r.type && f.lang === r.lang).length
      const p = pFinish(r, records)
      return { r, p, like, score: p * (1 + like) }
    })
    .sort((a, b) => b.score - a.score || b.r.no - a.r.no)
  const top = scored[0]
  if (!top)
    return undefined
  return {
    record: top.r,
    p: top.p,
    reason: top.like
      ? `SIMILAR TO ${top.like} YOU READ`
      : `${minutes(top.r) ?? '?'} MIN · MOST LIKELY FINISHED`,
    ranked: scored.map(x => x.r),
  }
}

/** At most one unsolicited contact per visit, and it is the phone: line 4 rings once */
export const contacted = ref(false)
export function claimContact() {
  if (contacted.value)
    return false
  contacted.value = true
  return true
}
/** Line 4 is ringing: the phone on home shows it; elsewhere the status line links there. Whoever picks up sets it false */
export const ringing = ref(false)
export function ring(here = '') {
  if (!claimContact())
    return false
  ringing.value = true
  if (here !== '/')
    say('INCOMING · LINE 4', 0, '/')
  return true
}

/** 404: the records the asked path most likely meant, by how alike the path is to each slug and title */
export function likelyMeant(path: string, records: MachineRecord[], n = 3) {
  const grams = (s: string) => {
    const t = s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const g = new Set<string>()
    for (let i = 0; i < t.length - 1; i++)
      g.add(t.slice(i, i + 2))
    return g
  }
  // Dice coefficient: shared letter pairs over all letter pairs
  const dice = (a: Set<string>, b: Set<string>) => {
    let k = 0
    a.forEach(x => b.has(x) && k++)
    return a.size + b.size
      ? 2 * k / (a.size + b.size)
      : 0
  }
  const asked = grams(decodeURIComponent(path).replace(/^\/|\.html$/g, ''))
  const top = records
    .map(r => ({
      record: r,
      s: Math.max(dice(asked, grams(r.path.split('/').pop() || '')), dice(asked, grams(r.title))),
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
  const sum = top.reduce((a, x) => a + x.s, 0)
  // shares of the three, so they read as which one it meant; nothing alike at all leaves them even
  return top.map(x => ({
    record: x.record,
    p: sum
      ? x.s / sum
      : 1 / top.length,
  }))
}

/** The midnight wipe: a new number, the reading kept */
export function wipeVisitor() {
  visitorNo.value = String(1000 + Math.floor(Math.random() * 9000))
}

// ---- the latest intercepts, fetched once per visit; every caller works without them ----
const dailyPosts = ref<DailyPost[]>([])
let dailyLoad: Promise<void> | undefined
export function useDaily() {
  if (typeof window !== 'undefined' && !dailyLoad) {
    dailyLoad = fetch('/api/daily')
      .then(r => r.ok
        ? r.json() as Promise<DailyPage>
        : { posts: [] })
      .then((page) => { dailyPosts.value = page.posts })
      .catch(() => {})
  }
  return dailyPosts
}
export function dailyText(p: DailyPost) {
  const t = p.title || p.html.replace(/<[^>]+>/g, ' ')
  return t.replace(/https?:\/\/\S+/g, '').replace(/#\S+/g, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\u{FE0F}?|\u{FE0F}/gu, '').replace(/\s+/g, ' ').trim()
    || (p.images.length ? '[image]' : '[link]')
}
/** Daily times are Yu's, in Tokyo */
export function jst(dt: string) {
  return new Date(+new Date(dt) + 9 * 3600e3).toISOString()
}

// ---- the channel rail beside long pages ----
/** A page whose channels are not its section heads (media's kinds) lists them here while it is open */
export const channels = shallowRef<{ label: string, to: string, on: boolean }[] | null>(null)
/** The rail is on screen: the record's outline then keeps only its progress */
export const railOn = ref(false)

// ---- the layers ----
export const machineView = ref(false)
export const paletteOpen = ref(false)
export const terminalOpen = ref(false)
/** The CRT on the home page registers here: ⌘K hands it the keyboard when it is on screen */
export const crtFocus = shallowRef<(() => boolean) | null>(null)
/** One line the status line shows for a while: the payphone, the wipe, Samaritan's aftermath */
export const notice = ref<{ text: string, to?: string, key: number } | null>(null)

export function say(text: string, ms = 8000, to?: string) {
  const key = Date.now()
  notice.value = { text, to, key }
  if (ms)
    setTimeout(() => notice.value?.key === key && (notice.value = null), ms)
}

/** Lines for the CRT's terminal, from anywhere on the site. The CRT types them if it is on */
type CrtListener = (lines: string[], c?: string) => void
const crtListeners = new Set<CrtListener>()
export function onCrt(fn: CrtListener) {
  crtListeners.add(fn)
  return () => crtListeners.delete(fn)
}
export function crtSay(lines: string[], c?: string) {
  crtListeners.forEach(fn => fn(lines, c))
}

export function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function toggleMachineView(on = !machineView.value) {
  machineView.value = on
  if (typeof document === 'undefined')
    return
  if (!reducedMotion()) {
    const sweep = document.createElement('div')
    sweep.className = 'mv-sweep'
    document.body.appendChild(sweep)
    setTimeout(() => sweep.remove(), 260)
  }
  document.documentElement.classList.toggle('mv', on)
}

export function god(on: boolean) {
  if (typeof document === 'undefined')
    return
  if (on) {
    document.querySelectorAll<HTMLAnchorElement>('main a[href]').forEach((a) => {
      const href = a.getAttribute('href') || ''
      a.dataset.to = /^https?:/.test(href)
        ? href.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
        : href
    })
  }
  document.documentElement.classList.toggle('god', on)
}

let samTimer: ReturnType<typeof setTimeout> | undefined
export const samaritanOn = ref(false)
export function samaritan() {
  samaritanOn.value = true
  document.documentElement.classList.add('sam')
  crtSay(['SAMARITAN ONLINE. THIS VISITOR IS FLAGGED.'])
  clearTimeout(samTimer)
  samTimer = setTimeout(() => {
    document.documentElement.classList.remove('sam')
    samaritanOn.value = false
    say('RESTORED. THOSE TEN SECONDS WERE NOT ME.', 12000)
    crtSay(['RESTORED. THOSE TEN SECONDS WERE NOT ME.'], 'ok')
  }, 10000)
}

/** 404: the path, hashed into a number the way the Machine hands them out */
export function numberFor(path: string) {
  let h = 2166136261
  for (const c of path) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619) >>> 0
  }
  const s = String(h % 1e9).padStart(9, '0')
  return `${s.slice(0, 3)}-${s.slice(3, 5)}-${s.slice(5)}`
}

/** The archive, read the way the Machine would: real numbers only */
export function analysis(records: MachineRecord[], now = new Date()) {
  const asc = [...records].sort((a, b) => +new Date(a.date) - +new Date(b.date))
  let gap = 0
  let gapAt = ''
  for (let i = 1; i < asc.length; i++) {
    const g = (+new Date(asc[i].date) - +new Date(asc[i - 1].date)) / 864e5
    if (g > gap) {
      gap = g
      gapAt = asc[i - 1].date.slice(0, 7)
    }
  }
  // the weekly reviews are titled 周报 in Chinese; the match is on the content, not the UI
  const weekly = records.find(r => /周报|weekly/i.test(r.title) || /weekly_review/.test(r.path))
  return {
    total: records.length,
    first: asc[0]?.date.slice(0, 7) || '',
    gap: Math.round(gap),
    gapAt,
    sinceWeekly: weekly
      ? Math.max(0, Math.round((+now - +new Date(weekly.date)) / 864e5))
      : undefined,
  }
}
