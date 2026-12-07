// The Machine: the state behind the window. The visitor's Number and what they read stay in this browser
// (localStorage) and are never sent anywhere.
import type { RouteRecordNormalized } from 'vue-router'
import type { DailyPage, DailyPost } from '../../api/daily/_shared'
import { found, isFound } from './finds'
import { jst, jstDay } from './jst'
import { isNumber, issue, placeOf, short } from './number'

export { jst, jstDay }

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
      // in Tokyo's offset, so every list that cuts the date out of it prints the same day
      date: jst(fm.date),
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

/** The top nav, on the desk and in the phone's menu; the rest is reached from home, its whoami, the footer and ⌘K */
export const SECTIONS = [
  ['Blog', '/posts'],
  ['Daily', '/daily'],
  ['Photos', '/photos'],
  ['Media', '/media'],
  ['House', '/house'],
  ['Projects', '/projects'],
  ['About', '/#whoami'],
] as const

export const PAGES = [
  ['Blog', '/posts'],
  ['Notes', '/notes'],
  ['Talks', '/talks'],
  ['Daily', '/daily'],
  ['Projects', '/projects'],
  ['Media', '/media'],
  ['Photos', '/photos'],
  ['Friends', '/friends'],
  ['Chat', '/chat'],
  ['About', '/#whoami'],
  ['House', '/house'],
] as const

/** A page's name as the terminal lists it: its path less the slash; the admin's file, on home, is whoami */
export function dirOf(to: string) {
  return to.replace(/^\/#?/, '')
}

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
  '/daily': 'network-wireless-hotspot',
  '/projects': 'folder-development',
  '/media': 'folder-videos',
  '/photos': 'folder-pictures',
  '/friends': 'network-workgroup',
  '/chat': 'preferences-desktop-feedback',
  '/#whoami': 'preferences-desktop-user',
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
/** Their Number (number.ts): the page and the Tokyo hour and day this browser first came by */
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

/**
 * The visitor's ladder, the show's promotion: watched, then a person of interest, then an asset (knows about the
 * Machine), then the analog interface. RELEVANT is not on it: in the show a relevant number is a threat. Nothing stores
 * the class (it comes from the reading and the cipher each time), and the anomaly for the second step keeps its id
 * 'relevant', so a visitor from before keeps both
 */
export const CLASSES = [
  'IRRELEVANT',
  'PERSON OF INTEREST',
  'ASSET',
  'ANALOG INTERFACE',
] as const
/** The class where a cell has room for ten letters (the status bar, the CRT's lamp): the second step as its initials */
export const CLASS_TAGS = [
  'IRRELEVANT',
  'POI',
  'ASSET',
  'ANALOG INTERFACE',
] as const

/** 0 irrelevant; 1 a person of interest after three records read; 2 an asset after ten; 3 an analog interface once the book cipher is broken */
function levelOf(read: string[], solved: boolean) {
  return solved
    ? 3
    : read.length >= 10
      ? 2
      : read.length >= 3
        ? 1
        : 0
}

export function useVisitor() {
  const mounted = useMounted()
  const router = useRouter()
  onMounted(() => {
    // the first contact; a visitor from before the Number (four random digits) is issued one from here and now
    if (!isNumber(visitorNo.value))
      wipeVisitor(router.currentRoute.value.path, machineRecords(router.getRoutes()))
    const today = jstDay()
    if (!visitDays.value.includes(today))
      visitDays.value = [...visitDays.value, today]
  })
  // the server knows nobody: until the page is mounted every visitor is the same blank one
  const read = computed(() => mounted.value
    ? readPaths.value
    : [])
  const level = computed(() => mounted.value
    ? levelOf(readPaths.value, isFound('cipher'))
    : 0)
  const number = computed(() => mounted.value && isNumber(visitorNo.value)
    ? visitorNo.value
    : '')
  return {
    /** the short form, its last four: what the status bar has room for */
    no: computed(() => number.value
      ? short(number.value)
      : '····'),
    /** the whole Number, NNN-NN-NNNN; empty until the page is mounted */
    number,
    cls: computed(() => CLASSES[level.value]),
    /** the class short enough for the status bar */
    tag: computed(() => CLASS_TAGS[level.value]),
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
/**
 * whether line 4 may ring by itself when the visitor goes quiet: off until they switch it on beside the phone (Yu
 * 12-07). Picking up, dialling and every other sound are not this switch's
 */
export const ringsOn = useLocalStorage('machine.rings-on', false)
export function ring(here = '') {
  if (!ringsOn.value || !claimContact())
    return false
  ringing.value = true
  if (here !== '/')
    say('INCOMING · LINE 4', 0, '/')
  return true
}

/** A new Number, from the page open now and this hour: the first contact, and the midnight wipe (the reading kept) */
export function wipeVisitor(path: string, records: MachineRecord[]) {
  visitorNo.value = issue(placeOf(path, records), new Date())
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

// ---- the channel rail beside long pages ----
/** A page whose channels are not its section heads (media's kinds) lists them here while it is open */
export const channels = shallowRef<{ label: string, to: string, on: boolean }[] | null>(null)
/** The sections the rail found on this page, and the one across the middle of the screen */
export const railItems = shallowRef<{ id: string, label: string, no: string }[]>([])
export const railCur = ref('')
/**
 * Rails beside a record's text that are mounted; while there is one, the desk's stays away (a count: the next
 * record's mounts before the last one's unmount hook runs)
 */
export const railSide = ref(0)

// ---- the layers ----
export const machineView = ref(false)
export const paletteOpen = ref(false)
export const terminalOpen = ref(false)
/** The CRT on the home page registers here: ⌘K hands it the keyboard when it is on screen */
export const crtFocus = shallowRef<(() => boolean) | null>(null)
/** A command ⌘K hands to the CRT, the only terminal: the home one runs it, any other page opens one full to run it */
export const crtRun = shallowRef<{ cmd: string } | null>(null)
export function toCrt(cmd: string) {
  crtRun.value = { cmd }
  if (!crtFocus.value)
    terminalOpen.value = true
}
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

// god mode: the page marked at once; its labels (god.ts, a layer of them over every link on screen) come with their file
let godLabels: Promise<typeof import('./god')> | undefined
export function god(on: boolean) {
  if (typeof document === 'undefined')
    return
  document.documentElement.classList.toggle('god', on)
  if (on)
    found('god')
  ;(godLabels ??= import('./god')).then(m => m.labels(on))
}

let samTimer: ReturnType<typeof setTimeout> | undefined
/** How long Samaritan holds the site (H4), unless ice-9 ends it sooner */
export const SAM_MS = 10000
export const samaritanOn = ref(false)
export function samaritan() {
  samaritanOn.value = true
  document.documentElement.classList.add('sam')
  crtSay(['SAMARITAN ONLINE. THIS VISITOR IS FLAGGED.'])
  say('SAMARITAN · ACTIVE', SAM_MS)
  clearTimeout(samTimer)
  samTimer = setTimeout(() => {
    document.documentElement.classList.remove('sam')
    samaritanOn.value = false
    say('THE MACHINE IS BACK ONLINE', 12000)
    crtSay(['RESTORED. THOSE TEN SECONDS WERE NOT ME.'], 'ok')
  }, SAM_MS)
}
/** `ice-9` typed while Samaritan rules: it ends there; false when it was not running */
export function iceNine() {
  if (!samaritanOn.value)
    return false
  clearTimeout(samTimer)
  document.documentElement.classList.remove('sam')
  samaritanOn.value = false
  found('ice-9')
  say('ICE-9 · THE MACHINE IS BACK ONLINE', 8000)
  crtSay(['ICE-9 DEPLOYED. THE MACHINE IS BACK ONLINE.'], 'ok')
  return true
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
