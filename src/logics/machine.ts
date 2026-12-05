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

// ---- the visitor ----
const visitorNo = useLocalStorage('machine.visitor', '')
const readPaths = useLocalStorage<string[]>('machine.read', [])

export function useVisitor() {
  const mounted = useMounted()
  onMounted(() => {
    if (!visitorNo.value)
      visitorNo.value = String(1000 + Math.floor(Math.random() * 9000))
  })
  // the server knows nobody: until the page is mounted every visitor is the same blank one
  const read = computed(() => mounted.value
    ? readPaths.value
    : [])
  const relevant = computed(() => read.value.length >= 3)
  return {
    no: computed(() => (mounted.value && visitorNo.value) || '····'),
    cls: computed(() => relevant.value ? 'RELEVANT' : 'IRRELEVANT'),
    relevant,
    read,
  }
}

export function markRead(path: string) {
  const p = path.replace(/\/$/, '')
  if (!readPaths.value.includes(p))
    readPaths.value = [...readPaths.value, p]
}

export function isRead(path: string) {
  return readPaths.value.includes(path.replace(/\/$/, ''))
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
/** Daily times are Yu's, in Hangzhou */
export function cst(dt: string) {
  return new Date(+new Date(dt) + 8 * 3600e3).toISOString()
}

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
