// The CRT's terminal: what it answers to and how it types, shared by the DOM CRT (MachineCrt.vue) and the one on the
// 3D desk (three/desk). Each screen draws `lines` its own way and tells it how to change channel and where to go.
import type { Ref } from 'vue'
import type { MachineRecord } from './machine'
import { analysis, god, jst, PAGES, pickNext, recordNo, samaritan, toggleMachineView } from './machine'

export interface TermLine {
  t: string
  /** d dim, ok green */
  c?: string
  /** typed by the visitor, after the prompt */
  p?: boolean
  bar?: string
}

export interface TermHost {
  records: MachineRecord[]
  no: Ref<string>
  cls: Ref<string>
  read: Ref<string[]>
  go: (path: string) => void
  /** 1 terminal, 2 Daily, 3 cameras, 4 static; `cam` picks a camera (0 to 5) on 3 */
  channel: (n: number, cam?: number) => void
  reduce: () => boolean
  /** "can you hear me?": a screen that can fill itself with it, word by word, takes these lines; else they are typed */
  hear?: (lines: string[]) => void
}

export const CMDS = [
  'help',
  'ls',
  'cd',
  'whoami',
  'cat',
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
]

export function createTerminal(host: TermHost) {
  const { records, no, cls, read } = host
  const lines = ref<TermLine[]>([])
  const cmd = ref('')
  const hist: string[] = []
  let hi = -1
  const timers = new Map<ReturnType<typeof setTimeout>, () => void>()
  // one line types at a time; a new reply waits for the one still typing
  const queue: ((next: () => void) => void)[] = []
  let busy = false
  // a key or a click while it types: what is queued shows at once
  let rush = false
  let pending: MachineRecord | null = null

  function later(fn: () => void, ms: number) {
    const t = setTimeout(() => {
      timers.delete(t)
      fn()
    }, ms)
    timers.set(t, fn)
  }
  function stop() {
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
    if (lines.value.length > 40)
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
    // characters a tick and the pause after a line: 16 ms a character and 110 ms a line, or as fast as `ms` asks
    const chars = ls.reduce((n, l) => n + l.length, 0)
    const pause = ms
      ? Math.min(110, ms * 0.3 / Math.max(1, ls.length))
      : 110
    const per = ms
      ? Math.max(1, Math.ceil(chars * 16 / Math.max(16, ms - pause * ls.length)))
      : 1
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
    enqueue((next) => {
      const steps = host.reduce()
        ? 1
        : 18
      let n = 0
      const l = push({ t: '', bar: '' })
      const tick = () => {
        n++
        const r = pick.ranked[(n * 7) % pick.ranked.length]
        const runs = Math.round(4096 * n / steps).toLocaleString('en-US')
        l.t = `RUNNING ${runs} SIMULATIONS · ${recordNo(r.no)}`
        l.bar = '█'.repeat(Math.round(16 * n / steps)).padEnd(16, '░')
        if (n < steps) {
          later(tick, 70)
          return
        }
        l.t = `RUNNING 4,096 SIMULATIONS · DONE`
        l.bar = ''
        next()
        type([
          `PICKED ${recordNo(pick.record.no)} · P(FINISH) ${pick.p.toFixed(2)}`,
          pick.record.title,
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
    if (l === 'help') {
      type([
        'ls          every section',
        'cd <name>   go there',
        'whoami      your number here',
        'cat <word>  open a record',
        'random      let it pick one for you',
        'daily       channel 2, the Daily feed',
        'cam [1-6]   channel 3, the house cameras',
        'ch <1-4>    change the channel',
        'god         see where every link goes (or hold G)',
        'm           its view',
        'samaritan   don\'t',
      ], 'd')
    }
    else if (l === 'ls') {
      say(PAGES.map(([, to]) => `${to.slice(1)}/`).join('  '))
    }
    else if (l === 'cd' || l.startsWith('cd ')) {
      const k = l.slice(2).trim().replace(/^\/|\/$/g, '')
      if (!k || k === '~' || k === '..')
        return say('YOU ARE HOME.', 'd')
      const hit = PAGES.find(([name, to]) => to.slice(1).startsWith(k) || name.toLowerCase().startsWith(k))
      if (hit)
        type([`→ ${hit[1]}`], 'ok', () => host.go(hit[1]))
      else
        say(`NO SUCH SECTION: ${k}. TRY ls.`, 'd')
    }
    else if (l === 'whoami') {
      type([
        `VISITOR ${no.value}. CLASSIFIED ${cls.value}.`,
        `FINISH THREE RECORDS AND YOU BECOME RELEVANT. YOU HAVE FINISHED ${read.value.length}.`,
        'THIS NUMBER LIVES ONLY IN YOUR BROWSER.',
      ])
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
    else if (/^ch ?[1-4]$/.test(l)) {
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
      const said = heard()
      if (host.hear)
        host.hear(said)
      else
        type(said)
    }
    else if (l === 'sudo' || l.startsWith('sudo ')) {
      say('YOU ARE NOT ADMIN.', 'd')
    }
    else if (l === 'exit' || l === 'quit') {
      say('THERE IS NO EXIT. TRY THE POWER BUTTON.', 'd')
    }
    else if (l === 'admin') {
      say(`HELLO, ADMIN. JUST KIDDING. VISITOR ${no.value}.`, 'd')
    }
    else {
      say('IRRELEVANT COMMAND. TYPE help.', 'd')
    }
  }

  /** Enter runs, up and down walk the history, Tab completes. Says whether it took the key */
  function key(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      const q = cmd.value
      cmd.value = ''
      if (q.trim()) {
        hist.unshift(q)
        hi = -1
      }
      run(q)
    }
    else if (e.key === 'ArrowUp') {
      if (hi < hist.length - 1)
        cmd.value = hist[++hi]
      e.preventDefault()
    }
    else if (e.key === 'ArrowDown') {
      if (hi > 0) {
        cmd.value = hist[--hi]
      }
      else {
        hi = -1
        cmd.value = ''
      }
      e.preventDefault()
    }
    else if (e.key === 'Tab') {
      e.preventDefault()
      const m = CMDS.filter(c => c.startsWith(cmd.value.toLowerCase()))
      if (m.length === 1)
        cmd.value = `${m[0]} `
      else if (m.length)
        say(m.join('   '), 'd')
    }
    else {
      return false
    }
    return true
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

  function boot() {
    type([
      'PSEUDOYU MODEL 4 · 640K OK',
      `LOADING ${records.length} RECORDS ......... OK`,
      `VISITOR ${no.value} · ${cls.value}`,
      'TYPE help, OR TURN THE KNOBS.',
    ], 'd')
  }

  return {
    lines,
    cmd,
    run,
    key,
    boot,
    stop,
    type,
    skip,
    heard,
    say,
    clear: () => (lines.value = []),
  }
}

export type Terminal = ReturnType<typeof createTerminal>
