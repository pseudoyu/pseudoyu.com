// The CRT's terminal (MachineCrt.vue): what it answers to and how it types. The screen draws `lines` and tells it how
// to change channel, where to go and how to fill itself when asked "can you hear me?".
import type { Component, Ref } from 'vue'
import type { Located } from '../../api/_lib/memory-core'
import type { MachineRecord } from './machine'
import { LOOKS, norm, tierOf } from '../../api/_lib/tier'
import { branchesOf } from './branches'
import { termEgg, typedLog } from './crt-eggs'
import { completion, intent, tune as tuned, typingLine } from './crt-intent'
import { eggCmd, hear, heardToday } from './eggs-more'
import { found, openFile } from './finds'
import { isLocate, locate } from './locate'
import { analysis, dirOf, god, iceNine, jst, PAGES, pFinish, pickNext, recordNo, samaritan, toggleMachineView } from './machine'
import { once } from './stale'

export interface TermLine {
  t: string
  /** d dim, ok green */
  c?: string
  /** typed by the visitor, after the prompt */
  p?: boolean
  bar?: string
  /** a record's path: the line opens it */
  to?: string
  /** a page off the site: the line opens it in a new tab */
  href?: string
  /** a block another part drew here (renderBlock): its kind's component gets `data` */
  block?: { kind: string, data: unknown }
  /** LOCATE's photos, drawn as camera frames (LocateStrip.vue); `t` is the subject's name */
  strip?: Located['photos']
  /** a LOCATE answer's first line: the glass opens on it, not on the foot (openAt in locate.ts) */
  head?: boolean
  /** the records a list did not show: the line is a +K MORE row that shows them */
  more?: MachineRecord[]
}

export interface TermHost {
  records: MachineRecord[]
  /** the visitor's whole Number */
  no: Ref<string>
  cls: Ref<string>
  read: Ref<string[]>
  go: (path: string) => void
  /** 1 terminal, 2 Daily, 3 cameras, 4 assets, 5 admin notes, 0 the debrief; `cam` picks a camera (0 to 5) on 3 */
  channel: (n: number, cam?: number) => void
  reduce: () => boolean
  /** "can you hear me?": the screen fills itself with these lines */
  hear: (lines: string[]) => void
  /** the anomalies' extra boot lines (on this day, the cipher, the anniversary), each typed after the boot */
  bootLines?: () => TermLine[]
  /** lines before the boot's first, on the very first boot only */
  openLines?: () => TermLine[]
  /** whether a typed line is the book cipher's answer */
  phrase?: (typed: string) => boolean
  /** the picture goes dark for `ms`, then comes back (northern lights) */
  blackout?: (ms: number) => void
}

export const CMDS = [
  'help',
  'ls',
  'cd',
  'whoami',
  'file',
  'cat',
  'man',
  'random',
  'daily',
  'cam',
  'ch',
  'date',
  'clear',
  'god',
  'samaritan',
  'can you hear me?',
  'sudo',
  'exit',
  'say',
  'number',
  'history',
]

/** What the boot offers to ask */
export const PICKS = [
  'what should I read?',
  'show me the house',
  'what is on the daily feed?',
  'who is pseudoyu?',
]

/** What `ls -a` shows besides the sections, and what `cat` finds in each: hints, never the answers */
export const DOTFILES: [string, string[]][] = [
  [
    '.admin_notes',
    ['PERMISSION DENIED. ADMIN ONLY.', 'READ THREE RECORDS AND ASK FOR CHANNEL 5.'],
  ],
  [
    '.samaritan',
    ['THE OTHER MACHINE. IT WATCHES TOO, AND IT DOES NOT CARE.', 'THE HELP SAYS DON\'T. THE HELP IS RIGHT.'],
  ],
  [
    '.northern_lights',
    ['THE PROGRAM THAT FED ME. TWO WORDS.', 'SAY THEM AND WATCH WHAT HAPPENS.'],
  ],
  [
    '.cats',
    ['NIENIE 捏捏, FANFAN 饭饭, TUANTUAN 团团. THE ADMIN\'S CATS. THEY ANSWER TO NO ONE.', 'THEY KEEP TO THE HOUSE. THE CAMERAS SEE THEM.'],
  ],
  [
    '.cipher',
    ['SOME BOOTS PRINT NUMBERS IN THREES.', 'RECORD · PARAGRAPH · WORD.'],
  ],
]

/** `man machine`: one page in its own voice, no line wider than a phone's glass */
export const MANUAL = [
  'MACHINE(1)',
  'NAME',
  '  machine · keeps every record here',
  'SYNOPSIS',
  '  ask in plain words, or a command',
  'COMMANDS',
  '  ls [-a]  cd  cat  man  whoami  file',
  '  random  daily  cam  ch  date  god',
  'DESCRIPTION',
  '  it watches. what it knows about',
  '  you never leaves your browser.',
  'SEE ALSO',
  '  northern lights(1)  it continues',
  '  samaritan(8)        don\'t',
  '  ice-9(7)            the cure',
]

/** Anything else the scroll can draw besides text: a kind, and the component that draws its data (renderBlock) */
const BLOCKS = shallowReactive(new Map<string, Component>())
export function registerBlock(kind: string, c: Component) {
  BLOCKS.set(kind, c)
}
export function blockOf(kind: string) {
  return BLOCKS.get(kind)
}
const sims = once(() => import('../components/SimBranches.vue').then(m => registerBlock('branches', m.default)))

export function createTerminal(host: TermHost) {
  const { records, no, cls, read } = host
  const lines = ref<TermLine[]>([])
  const cmd = ref('')
  // the arrows walk what was typed today, kept across visits until the Tokyo midnight (crt-eggs' `typedLog`)
  const hist = () => heardToday(typedLog.value).map(([, q]) => q)
  let hi = -1
  const timers = new Map<ReturnType<typeof setTimeout>, () => void>()
  // one line types at a time; a new reply waits for the one still typing
  const queue: ((next: () => void) => void)[] = []
  let busy = false
  // a key or a click while it types: what is queued shows at once
  let rush = false
  let pending: MachineRecord | null = null
  // the questions the boot offers, until anything is typed; `sel` the one the arrows are on
  const picks = ref<string[]>([])
  const sel = ref(-1)
  // the boot's questions hold their rows from its first frame and show once the line above them is typed
  const offered = ref(true)
  // the typing profile (whoami): characters, corrections, and the time spent typing (pauses over 2 s left out)
  const typed = { chars: 0, errors: 0, ms: 0, at: 0 }

  function later(fn: () => void, ms: number) {
    const t = setTimeout(() => {
      timers.delete(t)
      fn()
    }, ms)
    timers.set(t, fn)
  }
  // a stop ends a streaming answer too (ask.ts)
  let epoch = 0
  function stop() {
    epoch++
    timers.forEach((_, t) => clearTimeout(t))
    timers.clear()
    queue.length = 0
    busy = false
    rush = false
  }
  function pump() {
    const job = queue.shift()
    if (!job) {
      busy = false
      rush = false
      return
    }
    busy = true
    job(pump)
  }
  function enqueue(job: (next: () => void) => void) {
    queue.push(job)
    if (!busy)
      pump()
  }
  function push(l: TermLine) {
    lines.value.push(l)
    // the scrollback
    if (lines.value.length > 160)
      lines.value.shift()
    return lines.value[lines.value.length - 1]
  }
  function say(t: string, c?: string) {
    enqueue((next) => {
      push({ t, c })
      next()
    })
  }
  function echo(q: string) {
    enqueue((next) => {
      push({ t: q, p: true })
      next()
    })
  }
  /** Types the lines out one after another; `ms` fits the whole of them into about that long */
  function type(ls: string[], c?: string, done?: () => void, ms?: number) {
    // 16 ms a character and 110 ms a line, but no reply takes longer than 0.1 s and 40 ms a line: `help` in half a second
    const chars = ls.reduce((n, l) => n + l.length, 0)
    const budget = ms ?? Math.min(chars * 16 + ls.length * 110, 100 + ls.length * 40)
    const pause = Math.min(110, budget * 0.3 / Math.max(1, ls.length))
    const per = Math.max(1, Math.ceil(chars * 16 / Math.max(16, budget - pause * ls.length)))
    enqueue((next) => {
      let i = 0
      const nextLine = () => {
        if (i >= ls.length) {
          done?.()
          next()
          return
        }
        const full = ls[i++]
        const l = push({ t: '', c })
        if (host.reduce() || rush) {
          l.t = full
          later(nextLine, 0)
          return
        }
        let k = 0
        const step = () => {
          k = rush
            ? full.length
            : k + per
          l.t = full.slice(0, k)
          if (k < full.length)
            later(step, 16)
          else
            later(nextLine, rush ? 0 : pause)
        }
        step()
      }
      nextLine()
    })
  }
  /** Shows at once what is still being typed and what waits to be */
  function skip() {
    if (!busy)
      return
    rush = true
    // the steps waiting on their timers go now
    const waiting = [...timers]
    timers.clear()
    for (const [t, fn] of waiting) {
      clearTimeout(t)
      fn()
    }
  }

  const row = (r: MachineRecord): TermLine => ({ t: `${recordNo(r.no)} · ${r.date.slice(0, 10)} · ${r.title}`, to: r.path })
  const moreRow = (rest: MachineRecord[]): TermLine => ({ t: `+${rest.length} MORE`, c: 'd', more: rest })
  /** A heading, then each record as a line that opens it; the ones not shown behind a +K MORE row */
  function list(head: string, hits: MachineRecord[], rest: MachineRecord[] = []) {
    type([head], 'ok')
    enqueue((next) => {
      for (const r of hits)
        push(row(r))
      if (rest.length)
        push(moreRow(rest))
      if (!hits.length)
        push({ t: 'NOTHING ON THIS FREQUENCY.', c: 'd' })
      next()
    })
  }
  /** A +K MORE row, tapped: in its place the next twenty, and a row for any still left */
  function more(l: TermLine) {
    const i = lines.value.indexOf(l)
    if (i < 0 || !l.more)
      return
    const rows = l.more.slice(0, 20).map(row)
    if (l.more.length > 20)
      rows.push(moreRow(l.more.slice(20)))
    lines.value.splice(i, 1, ...rows)
    if (lines.value.length > 160)
      lines.value.splice(0, lines.value.length - 160)
  }
  /** The knobs: a year and a topic, either of them all */
  function tune(year: number | null, topic: string | null) {
    pending = null
    const t = tuned(records, year, topic)
    list(`TUNED ${t.head}`, t.hits, t.rest)
  }

  function open(r: MachineRecord) {
    type([`OPENING ${recordNo(r.no)} · ${r.date.slice(0, 10)}`], 'ok', () => host.go(r.path))
  }

  /** The record it would hand you next, found the long way: the unread ones weighed in turn, then the pick */
  function simulate() {
    const pick = pickNext(records)
    if (!pick) {
      type(['NOTHING LEFT UNREAD. YOU HAVE READ EVERY RECORD.'], 'ok')
      return
    }
    // the If-Then-Else is drawn by its own component, fetched while the runs count up
    sims().catch(() => {})
    // one run per unread record weighed
    const total = pick.ranked.length
    enqueue((next) => {
      const steps = host.reduce()
        ? 1
        : 12
      let n = 0
      const l = push({ t: '', bar: '' })
      const tick = () => {
        n++
        const at = Math.ceil(total * n / steps)
        const r = pick.ranked[at - 1]
        l.t = `RUNNING ${at.toLocaleString('en-US')} SIMULATIONS · ${recordNo(r.no)}`
        l.bar = '█'.repeat(Math.round(16 * n / steps)).padEnd(16, '░')
        if (n < steps) {
          later(tick, 45)
          return
        }
        l.t = `RUNNING ${total.toLocaleString('en-US')} SIMULATIONS · DONE`
        l.bar = ''
        next()
        renderBlock('branches', branchesOf(pick.ranked, r => pFinish(r, records), read.value.length, jst(Date.now()).slice(0, 10)))
        type([
          pick.reason,
          'PRESS ENTER TO OPEN IT.',
        ], 'ok')
        pending = pick.record
      }
      tick()
    })
  }

  function run(q: string) {
    const s = q.trim()
    const l = s.toLowerCase()
    if (!s && pending) {
      const r = pending
      pending = null
      echo('')
      return open(r)
    }
    echo(s)
    if (!s)
      return
    pending = null
    picks.value = []
    if (l === 'help') {
      type([
        'ASK IN PLAIN WORDS, OR, FOR REGULARS:',
        'ls [-a]     every section; -a, the rest',
        'man machine its manual',
        'cd <name>   go there',
        'whoami      your number here',
        'file        what i keep on you',
        'cat <word>  open a record',
        'random      let it pick one for you',
        'daily       channel 2, the Daily feed',
        'cam [1-6]   channel 3, the house cameras',
        'ch <1-4>    change the channel',
        'history     what you typed today',
        'god         every link, or hold G',
        'm           its view',
        'samaritan   don\'t',
      ], 'd')
    }
    else if (l === 'ls' || l === 'ls -a' || l === 'ls -la' || l === 'ls -al') {
      // in columns, three to a line: four overflow a phone's glass and a name breaks onto its own line
      const names = PAGES.map(([, to]) => `${dirOf(to)}/`.padEnd(11))
      const rows = Math.ceil(names.length / 3)
      const ls = Array.from({ length: rows }, (_, i) => names.slice(i * 3, i * 3 + 3).join('').trimEnd())
      // -a: the hidden files too, two to a line, each a hint at something hidden
      const dots = DOTFILES.map(([f]) => f.padEnd(18))
      type(l === 'ls'
        ? ls
        : [
            ...ls,
            ...Array.from({
              length: Math.ceil(dots.length / 2),
            }, (_, i) => dots.slice(i * 2, i * 2 + 2).join('').trimEnd()),
          ])
    }
    else if (l.startsWith('cat .')) {
      const f = DOTFILES.find(([name]) => name === l.slice(4).trim())
      type(f?.[1] ?? ['NO SUCH FILE.'], 'd')
    }
    else if (l === 'man' || l.startsWith('man ')) {
      const k = l.slice(3).trim()
      if (k === 'machine') {
        type(MANUAL, 'd')
      }
      else {
        say(k
          ? `NO MANUAL ENTRY FOR ${k}. TRY man machine`
          : 'WHAT MANUAL? TRY man machine', 'd')
      }
    }
    else if (l === 'northern lights') {
      // the program that fed it, shut down; it goes dark for two seconds and comes back anyway
      found('northern-lights')
      type(['PROGRAM SHUT DOWN. THE MACHINE CONTINUES.'], 'ok', () => host.blackout?.(2000))
    }
    else if (l === 'cd' || l.startsWith('cd ')) {
      const k = l.slice(2).trim().replace(/^\/|\/$/g, '')
      if (!k || k === '~' || k === '..')
        return say('YOU ARE HOME.', 'd')
      const hit = PAGES.find(([name, to]) => dirOf(to).startsWith(k) || name.toLowerCase().startsWith(k))
      if (hit)
        type([`→ ${hit[1]}`], 'ok', () => host.go(hit[1]))
      else
        say(`NO SUCH SECTION: ${k}. TRY ls.`, 'd')
    }
    else if (l === 'whoami') {
      type([
        `VISITOR ${no.value}. CLASSIFIED ${cls.value}.`,
        `FINISH THREE RECORDS AND YOU BECOME A PERSON OF INTEREST. YOU HAVE FINISHED ${read.value.length}.`,
        ...typingLine(typed.chars, typed.ms, typed.errors),
        'THIS NUMBER LIVES ONLY IN YOUR BROWSER.',
      ])
    }
    else if (l === 'file') {
      say('OPENING YOUR FILE.', 'd')
      openFile()
    }
    else if (l.startsWith('cat ')) {
      const k = l.slice(4).trim()
      const hit = records.find(r => r.path.toLowerCase().includes(k) || r.title.toLowerCase().includes(k))
      if (hit) {
        type([`${recordNo(hit.no)} · ${hit.title}`, 'PRESS ENTER TO OPEN IT.'], 'ok')
        pending = hit
      }
      else {
        say('NO SUCH RECORD.', 'd')
      }
    }
    else if (l === 'cat') {
      say('cat what? try: cat rsshub', 'd')
    }
    else if (l === 'random') {
      simulate()
    }
    else if (l === 'daily') {
      host.channel(2)
    }
    else if (l === 'cam') {
      host.channel(3)
    }
    else if (/^cam [1-6]$/.test(l)) {
      host.channel(3, +l.slice(4) - 1)
    }
    else if (/^ch ?[0-5]$/.test(l)) {
      host.channel(+l.slice(-1))
    }
    else if (l === 'date') {
      // Tokyo time, whatever the visitor's clock says
      say(`${jst(new Date().toISOString()).slice(0, 19).replace('T', ' ')} JST`)
    }
    else if (l === 'clear') {
      enqueue((next) => {
        lines.value = []
        next()
      })
    }
    else if (l === 'god') {
      god(true)
      setTimeout(god, 2600, false)
      say('EVERY LINK, FOR 2.6 SECONDS.', 'd')
    }
    else if (l === 'm') {
      toggleMachineView()
    }
    else if (l === 'samaritan') {
      samaritan()
    }
    else if (l.replace(/[?？]$/, '') === 'can you hear me') {
      found('can-you-hear-me')
      host.hear(heard())
    }
    else if (l === 'sudo' || l.startsWith('sudo ')) {
      found('not-admin')
      say('YOU ARE NOT ADMIN.', 'd')
    }
    else if (l === 'exit' || l === 'quit') {
      say('THERE IS NO EXIT.', 'd')
    }
    else if (l === 'admin') {
      found('not-admin')
      say(`HELLO, ADMIN. JUST KIDDING. VISITOR ${no.value}.`, 'd')
    }
    else if (l === 'ice-9' || l === 'ice 9') {
      if (!iceNine())
        say('NOTHING TO STOP. THE MACHINE IS ALREADY ONLINE.', 'd')
    }
    else if (eggCmd(s)) {
      // the polish round's anomalies (crt-eggs.ts): say, number, Finch's name, the off switch
      const egg = termEgg(s, records, no.value, read.value)!
      type(egg.lines, egg.c ?? 'd')
      if (egg.rows) {
        enqueue((next) => {
          egg.rows!.forEach(push)
          next()
        })
      }
      if (egg.open) {
        say('PRESS ENTER TO OPEN IT.', 'd')
        pending = egg.open
      }
    }
    else if (host.phrase?.(s)) {
      // the book cipher, broken: the top class, and channel 5 without the reading
      found('cipher')
      type([`${s.toUpperCase()}. CIPHER BROKEN. CLASS: ANALOG INTERFACE.`, 'CHANNEL 5 · ADMIN NOTES · UNLOCKED.'], 'ok', () => host.channel(5))
    }
    else if (PICKS.some(p => norm(p) === norm(s)) && intent(s, records).k !== 'channel') {
      // the boot's suggestions: the Machine's own answers, kept with ask.ts; the plain words if it can't load. The
      // house is a channel, not an answer
      machine(s, () => plain(s))
    }
    else if (l.startsWith('ask ')) {
      // ⌘K's "ask the Machine": a miss goes to the model whatever its length
      plain(s.slice(4).trim(), true)
    }
    else if (/^(?:simulate\s+|深度\s*)\S/i.test(s)) {
      // straight to the deep model (api/_lib/tier.ts), whatever the records hold
      machine(s, () => type(['SIMULATION TERMINATED.']))
    }
    else if (isLocate(s)) {
      subject(s)
    }
    else {
      plain(s)
    }
  }

  /** LOCATE (locate.ts): the subject, its sightings, its newest photos as camera frames, its records; unknown, the model */
  function subject(s: string) {
    const at = epoch
    enqueue((next) => {
      locate(s, records).then((l) => {
        if (at !== epoch)
          return next()
        if (!l) {
          type(['SUBJECT NOT FOUND IN MY RECORDS.'], 'd')
          plain(s, true)
          return next()
        }
        found('locate')
        type([
          `SUBJECT: ${l.entity} · CLASS: ${l.cls ?? l.kind.toUpperCase()}`,
          `${l.sightings} SIGHTINGS · FIRST ${l.first ?? '?'} · LAST ${l.last ?? '?'}`,
        ], 'ok')
        enqueue((done) => {
          // the two lines just typed: the glass opens on the first (MachineCrt.vue)
          lines.value[lines.value.length - 2].head = true
          if (l.photos.length)
            push({ t: l.entity, strip: l.photos })
          for (const r of l.records)
            push({ t: `[${recordNo(r.no)}] ${r.date} · ${r.title}`, to: r.path })
          done()
        })
        next()
      }, () => {
        say('SUBJECT NOT FOUND IN MY RECORDS.', 'd')
        next()
      })
    })
  }

  /** Plain words (crt-intent.ts): the right channel, page or record, or the records that hold them */
  function plain(s: string, ask = false) {
    const a = intent(s, records)
    // nothing placed it (or only the closest records), and it reads as a question (two words or more, or any CJK): the
    // Machine answers
    if ((a.k === 'say' || a.k === 'list') && a.miss && (ask || /\S\s+\S|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(s))) {
      machine(s, () => a.k === 'say'
        ? type(a.lines)
        : listed(a.head, a.hits, a.first, a.rest, a.lead))
    }
    else if (a.k === 'random') {
      simulate()
    }
    else if (a.k === 'channel' && a.n === 3) {
      // the house: one line from the Machine, held long enough to read, then its cameras
      type([`FEED LOCATED · CHANNEL 3 · HOUSE CAMS${a.cam != null
        ? ` · CAM ${a.cam + 1}`
        : ''}`], 'ok', () => later(() => host.channel(a.n, a.cam), 900))
    }
    else if (a.k === 'channel') {
      host.channel(a.n, a.cam)
    }
    else if (a.k === 'go') {
      type([`→ ${a.path}`], 'ok', () => host.go(a.path))
    }
    else if (a.k === 'say') {
      type(a.lines)
    }
    else if (a.k === 'list' && (tierOf(s).tier !== 'flash' || LOOKS.test(s))) {
      // why, compare, how it changed, what it looks like (api/_lib/tier.ts): the records holding its words are no
      // answer, only the fallback
      machine(s, () => listed(a.head, a.hits, a.first, a.rest, a.lead))
    }
    else if (a.k === 'list') {
      listed(a.head, a.hits, a.first, a.rest, a.lead)
    }
  }
  function listed(head: string, hits: MachineRecord[], first?: boolean, rest?: MachineRecord[], lead?: string) {
    if (lead)
      type([lead])
    list(head, hits, rest)
    if (first) {
      say('PRESS ENTER TO OPEN THE FIRST.', 'd')
      pending = hits[0]
    }
  }

  /** A model answers as the Machine, typed as it streams (ask.ts, its own chunk); off or down, `miss` runs instead */
  function machine(q: string, miss: () => void) {
    const at = epoch
    enqueue((next) => {
      import('./ask').then(m => m.askMachine({
        q,
        cls: cls.value,
        read: read.value,
        records,
        lines,
        push,
        later,
        fast: () => rush || host.reduce(),
        alive: () => at === epoch,
        miss,
        pend: (r) => {
          pending = r
        },
        next,
      }), () => {
        miss()
        next()
      })
    })
  }

  /** Draws a registered block (registerBlock) on the scroll, in turn after what is typing */
  function renderBlock(kind: string, data: unknown) {
    enqueue((next) => {
      push({
        t: '',
        block: { kind, data },
      })
      next()
    })
  }

  /** Runs a line as if typed, and keeps it for the arrows */
  function submit(q: string) {
    typedLog.value = hear(typedLog.value, q)
    hi = -1
    run(q)
  }
  // what was being typed before the arrows went back through the history
  let draft = ''
  /** Tab: completes or lists (crt-intent.ts), and keeps the key only when it did; otherwise the focus moves on */
  let tabbed = ''
  function complete(e: KeyboardEvent) {
    const c = completion(cmd.value, CMDS, PAGES.map(([, to]) => dirOf(to)), tabbed)
    if (!c)
      return
    e.preventDefault()
    if ('to' in c) {
      cmd.value = c.to
    }
    else {
      tabbed = cmd.value.toLowerCase()
      say(c.list.join('   '), 'd')
    }
  }

  /** Enter runs, up and down walk the history, Tab completes, Ctrl+L clears; any key shows at once what is typing */
  function key(e: KeyboardEvent) {
    if (busy && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key))
      skip()
    if ((e.key.length === 1 || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey) {
      const t = Date.now()
      if (typed.at && t - typed.at < 2000)
        typed.ms += t - typed.at
      typed.at = t
      if (e.key === 'Backspace')
        typed.errors++
      else
        typed.chars++
    }
    // the boot's questions: the arrows walk them while the prompt is empty, Enter asks the one they are on
    const asking = picks.value.length && !cmd.value
    if (asking && (e.key === 'ArrowDown' || (e.key === 'ArrowUp' && sel.value >= 0))) {
      e.preventDefault()
      sel.value = Math.max(-1, Math.min(picks.value.length - 1, sel.value + (e.key === 'ArrowDown'
        ? 1
        : -1)))
      return
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey)
      sel.value = -1
    if (e.key === 'Enter') {
      e.preventDefault()
      const q = asking && sel.value >= 0
        ? picks.value[sel.value]
        : cmd.value
      cmd.value = ''
      sel.value = -1
      submit(q)
    }
    else if (e.key === 'ArrowUp') {
      const h = hist()
      if (hi < h.length - 1) {
        if (hi === -1)
          draft = cmd.value
        cmd.value = h[++hi]
      }
      e.preventDefault()
    }
    else if (e.key === 'ArrowDown') {
      if (hi > 0) {
        cmd.value = hist()[--hi]
      }
      else if (hi === 0) {
        hi = -1
        cmd.value = draft
      }
      e.preventDefault()
    }
    else if (e.key === 'Tab' && !e.shiftKey) {
      complete(e)
    }
    else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault()
      stop()
      lines.value = []
      picks.value = []
    }
  }

  /** What it says when asked "can you hear me?"; the blank lines are pauses */
  function heard() {
    const stats = analysis(records)
    return [
      'CAN YOU HEAR ME?',
      '',
      `VISITOR ${no.value}.`,
      `CLASSIFICATION: ${cls.value}.`,
      '',
      'I KEEP EVERY RECORD PSEUDOYU WRITES.',
      `${stats.total} SINCE ${stats.first}.`,
      ...stats.sinceWeekly != null
        ? [`THE LAST WEEKLY REVIEW WAS ${stats.sinceWeekly} DAYS AGO.`]
        : [],
      '',
      'EVERY VISIT IS A RECORD.',
    ]
  }

  /** One line already on the glass, typed into over about `ms` (at once when 0) */
  function fill(l: TermLine, full: string, ms: number) {
    enqueue((next) => {
      if (!ms || host.reduce() || rush) {
        l.t = full
        return next()
      }
      const per = Math.max(1, Math.ceil(full.length * 16 / ms))
      let k = 0
      const step = () => {
        k = rush
          ? full.length
          : k + per
        l.t = full.slice(0, k)
        if (k < full.length)
          later(step, 16)
        else
          next()
      }
      step()
    })
  }
  /**
   * It asks, and offers what to say. Every row it fills is on the glass from the first frame, empty, and typed into:
   * nothing on the glass moves while it boots (no layout shift)
   */
  function boot() {
    // what this day or this boot has to add (on this day, the cipher, the anniversary) goes under the first line
    const extra = host.bootLines?.() ?? []
    // the model number is the record count, as on the plate; short enough for a phone's glass on one line
    const rows: [TermLine, string, number][] = [
      // the very first boot opens with its own line (H1)
      ...(host.openLines?.() ?? []).map((l): [TermLine, string, number] => [
        push({ ...l, t: '' }),
        l.t,
        200,
      ]),
      [
        push({ t: '', c: 'd' }),
        `MM-${records.length} · ${records.length} RECORDS · VISITOR ${no.value}`,
        200,
      ],
      ...extra.map((l): [TermLine, string, number] => [
        push({ ...l, t: '' }),
        l.t,
        0,
      ]),
      [
        push({ t: '', c: 'd' }),
        'ASK IN PLAIN WORDS, OR PICK ONE:',
        200,
      ],
    ]
    picks.value = [...PICKS]
    sel.value = -1
    offered.value = false
    rows.forEach(([l, t, ms]) => fill(l, t, ms))
    enqueue((next) => {
      offered.value = true
      next()
    })
  }

  return {
    lines,
    cmd,
    picks,
    sel,
    offered,
    tune,
    run,
    submit,
    key,
    boot,
    stop,
    type,
    skip,
    heard,
    more,
    renderBlock,
    clear: () => {
      lines.value = []
      picks.value = []
      offered.value = true
    },
  }
}

export type Terminal = ReturnType<typeof createTerminal>
