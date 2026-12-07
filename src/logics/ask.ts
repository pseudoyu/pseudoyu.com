// The Machine answers (api/ask.ts): a question the CRT's own words can't place, sent to a model and typed out as it
// streams. Its own chunk, loaded the first time a question goes out. Off (no key), down or unreachable, the terminal
// says what it would have said anyway; nothing about it shows
import type { Ref } from 'vue'
import type { Located } from '../../api/_lib/memory-core'
import type { TermLine } from './crt'
import type { MachineRecord } from './machine'
import boot from '../../api/_data/boot-answers.json'
import { norm, tierOf } from '../../api/_lib/tier'
import { found } from './finds'
import { recordNo } from './machine'
import { fnv } from './number'

export interface AskIO {
  q: string
  cls: string
  read: string[]
  records: MachineRecord[]
  lines: Ref<TermLine[]>
  push: (l: TermLine) => TermLine
  later: (fn: () => void, ms: number) => void
  /** a key was pressed, or motion is reduced: what has arrived shows at once */
  fast: () => boolean
  /** false once the terminal was cleared or changed channel */
  alive: () => boolean
  /** what the terminal says without it */
  miss: () => void
  /** the record Enter opens */
  pend: (r: MachineRecord) => void
  /** the next reply may type */
  next: () => void
}
type Frame = Located['photos'][number] & { name: string }

const NOTICE = 'QUESTIONS YOU ASK ARE SENT TO A MODEL. NOTHING IS KEPT.'
// what it points at, at the end of a line: records [R-123] and photos [IMG id]
const TAGS = /(?:\s*\[(?:R-\d{1,4}|IMG [\w.-]{1,64})\])+\s*$/
const TAG = /\[(?:R-(\d{1,4})|IMG ([\w.-]{1,64}))\]/g
const SPIN = [
  '▓▒░░░░',
  '░▓▒░░░',
  '░░▓▒░░',
  '░░░▓▒░',
  '░░░░▓▒',
  '▒░░░░▓',
]
// The wait, from the redesign's voice research: the show's own status lines, plus TRIANGULATING and RUNNING
// SIMULATIONS (ours). ms from the start; the answer types once the last step is up, 2.4 s in (deep and sim 3.9 s),
// 1.2 s for a visitor who has asked before. Deep and sim run options until the answer comes, up to 40 s for sim: each
// new one strikes the one before UNDESIRED OUTCOME, and the count keeps climbing, so the glass never stands still. An
// option is numbered by the question's own hash; a simulation is one record weighed against one option still open
const FLASH: [number, string][] = [
  [0, 'ROUTING TO THE MACHINE'],
  [250, 'VOICE ANALYSIS: UNKNOWN CALLER'],
  [700, 'COMPILING PERSONAL PROFILES'],
  [1300, 'TRIANGULATING'],
  [1800, 'THREAT CLASSIFICATION'],
  [2100, 'FORMULATING RESPONSE'],
]
const DEEP: [number, string][] = [
  [0, 'ROUTING TO THE MACHINE'],
  [250, 'VOICE ANALYSIS: UNKNOWN CALLER'],
  [700, 'EVALUATING STRATEGIES'],
  [1300, 'RUNNING SIMULATIONS'],
]
const SPAN = { flash: 2400, deep: 3900, sim: 3900 }
const comma = (n: number) => n.toLocaleString('en-US')
// the boot's suggestions, answered once in the Machine's voice (scripts/boot-answers.ts): no request
const BOOT = boot as Record<string, string>

export async function askMachine(io: AskIO) {
  const { lines, push, later } = io
  const drop = (l: TermLine | null) => {
    const i = l
      ? lines.value.indexOf(l)
      : -1
    if (i >= 0)
      lines.value.splice(i, 1)
  }
  const { tier } = tierOf(io.q)
  const known = tier === 'flash'
    ? BOOT[norm(io.q)]
    : undefined
  const told = localStorage.getItem('machine.asked')
  const span = told
    ? 1200
    : SPAN[tier]
  const scale = span / SPAN[tier]
  const start = Date.now()
  // the answer waits for the sequence: until then what arrives is held
  const ready = start + 150 + span
  // the sequence waits a moment: off, the 503 is back before it would show, and the visitor sees nothing of it
  let wait: TermLine | null = null
  let note: TermLine | null = null
  const opts: TermLine[] = []
  let runs = 0
  let spinning = true
  later(() => {
    if (!spinning || !io.alive())
      return
    if (!told && !known)
      note = push({ t: NOTICE, c: 'd' })
    if (io.fast()) {
      wait = push({ t: 'FORMULATING RESPONSE', c: 'd' })
      return
    }
    const steps = tier === 'flash'
      ? FLASH
      : DEEP
    wait = push({ t: steps[0][1], c: 'd', bar: SPIN[0] })
    for (const [ms, t] of steps.slice(1)) {
      later(() => {
        if (wait)
          wait.t = t
      }, ms * scale)
    }
    if (tier !== 'flash') {
      // the first three inside the sequence, then one every 1.4 s for as long as it thinks
      let n = 0
      const option = () => {
        if (!spinning)
          return
        const last = opts.at(-1)
        if (last)
          last.t += ' · UNDESIRED OUTCOME'
        opts.push(push({ t: `OPTION ${String(fnv(`${n}:${io.q}`) % 1e7).padStart(7, '0')}`, c: 'd' }))
        if (opts.length > 3)
          drop(opts.shift()!)
        later(option, ++n < 3
          ? 700 * scale
          : 1400)
      }
      later(option, 1900 * scale)
    }
    let k = 0
    const spin = () => {
      if (!spinning || !wait)
        return
      wait.bar = SPIN[++k % SPIN.length]
      if (wait.t.startsWith('RUNNING SIMULATIONS')) {
        runs += io.records.length * Math.max(1, opts.length)
        wait.t = `RUNNING SIMULATIONS · ${comma(runs)}`
      }
      later(spin, 90)
    }
    later(spin, 90)
  }, 150)
  /** the sequence goes; deep leaves its count. On a failure the notice goes too, since nothing was sent after all */
  const quiet = (failed: boolean) => {
    if (!spinning)
      return
    spinning = false
    drop(wait)
    wait = null
    opts.forEach(drop)
    if (failed)
      drop(note)
    else if (runs)
      push({ t: `SIMULATIONS RUN: ${comma(runs)}`, c: 'd' })
  }

  const abort = new AbortController()
  let res: Response
  try {
    // sim may think for 35 s, and the backup answers after it if it runs out
    res = known
      ? new Response(`${JSON.stringify({ t: known })}\n`)
      : await fetch('/api/ask', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            // the visitor's Number stays in their browser
            q: io.q.slice(0, 240),
            cls: io.cls,
            read: io.read,
          }),
          signal: AbortSignal.any([
            abort.signal,
            AbortSignal.timeout(60000),
          ]),
        })
  }
  catch {
    res = new Response(null, { status: 599 })
  }
  if (!io.alive())
    return abort.abort()
  if (res.status === 429) {
    const { wait: s } = await res.json().catch(() => ({ wait: 600 })) as { wait: number }
    quiet(true)
    push({ t: `THE MACHINE IS BUSY. TRY AGAIN IN ${Math.max(1, Math.ceil(s / 60))} MIN.`, c: 'd' })
    return io.next()
  }
  if (!res.ok || !res.body) {
    quiet(true)
    io.miss()
    return io.next()
  }
  if (!told && !known)
    localStorage.setItem('machine.asked', '1')

  // `text` has arrived, `shown` of it is on the glass: a line of the answer per line, what a line points at after it
  let text = ''
  let shown = 0
  let ended = false
  let out: TermLine[] = []
  let cur: TermLine | null = null
  let tags: RegExpMatchArray[] = []
  const frames = new Map<string, Frame>()
  const cited: MachineRecord[] = []
  const endLine = () => {
    for (const [, no, img] of tags) {
      const r = no
        ? io.records.find(r => r.no === +no)
        : null
      // a number it made up is dropped, never linked
      if (r && !cited.includes(r)) {
        cited.push(r)
        out.push(push({ t: `${recordNo(r.no)} · ${r.date.slice(0, 10)} · ${r.title}`, to: r.path }))
      }
      const f = img && frames.get(img)
      if (f) {
        frames.delete(img)
        out.push(push({
          t: f.name,
          strip: [f],
        }))
      }
    }
    tags = []
    cur = null
  }
  // a few characters every 16 ms, more the further behind it is; a line still arriving types only up to a "[", which
  // may be the start of what it points at
  let typing = false
  const step = () => {
    if (!io.alive())
      return abort.abort()
    if (!io.fast() && Date.now() < ready) {
      later(step, ready - Date.now())
      return
    }
    let room = io.fast()
      ? Infinity
      : Math.max(2, Math.ceil((text.length - shown) / 8))
    let held = false
    while (room > 0 && shown < text.length) {
      if (text[shown] === '\n') {
        endLine()
        shown++
        continue
      }
      const nl = text.indexOf('\n', shown)
      const open = nl < 0 && !ended
      const end = nl < 0
        ? text.length
        : nl
      const m = open
        ? null
        : TAGS.exec(text.slice(shown, end))
      const bracket = open
        ? text.indexOf('[', shown)
        : -1
      const upto = m
        ? end - m[0].length
        : bracket >= 0
          ? bracket
          : end
      if (upto <= shown) {
        if (!m) {
          held = true
          break
        }
        // only the tags are left of the line: they become lines of their own
        tags = [
          ...m[0].matchAll(TAG),
        ]
        shown = end
        continue
      }
      if (!cur) {
        quiet(false)
        cur = push({ t: '' })
        out.push(cur)
      }
      const n = Math.min(room, upto - shown)
      cur.t += text.slice(shown, shown + n)
      shown += n
      room -= n
    }
    if (!held && shown < text.length) {
      later(step, 16)
      return
    }
    typing = false
    if (ended && shown >= text.length)
      finish()
  }
  const kick = () => {
    if (!typing) {
      typing = true
      step()
    }
  }
  let finished = false
  function finish() {
    if (finished)
      return
    finished = true
    endLine()
    quiet(!out.length)
    if (!out.length) {
      io.miss()
      return io.next()
    }
    found('the-machine-answers')
    if (cited.length) {
      io.pend(cited[0])
      push({ t: 'PRESS ENTER TO OPEN THE FIRST.', c: 'd' })
    }
    io.next()
  }

  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (!io.alive())
        return abort.abort()
      if (done)
        break
      buf += dec.decode(value, { stream: true })
      let cut = buf.indexOf('\n')
      while (cut >= 0) {
        const raw = buf.slice(0, cut)
        buf = buf.slice(cut + 1)
        cut = buf.indexOf('\n')
        let m: { t?: string, x?: string, e?: 1, imgs?: Frame[] }
        try {
          m = JSON.parse(raw)
        }
        catch {
          continue
        }
        if (m.imgs) {
          for (const f of m.imgs)
            frames.set(f.id, f)
        }
        else if (m.t) {
          text += m.t
        }
        else if (m.x) {
          // the reply named what it must not: all of it goes, the refusal comes instead
          out.forEach(drop)
          out = []
          cur = null
          tags = []
          cited.length = 0
          text = `${m.x}\n`
          shown = 0
        }
        else if (m.e && text) {
          text += '\nSIGNAL LOST.'
        }
        kick()
      }
    }
  }
  catch {
    if (text)
      text += '\nSIGNAL LOST.'
  }
  ended = true
  if (io.alive())
    kick()
}
