// What the terminal answers for the polish round's anomalies (eggs-more.ts): crt.ts asks here for any line eggCmd
// knows, and types what comes back
import type { TermLine } from './crt'
import type { Heard } from './eggs-more'
import type { MachineRecord } from './machine'
import { useLocalStorage } from '@vueuse/core'
import { ALIASES, caseNext, cutUp, eggCmd, heardToday, sourceOf, untilWipe } from './eggs-more'
import { found } from './finds'
import { recordNo } from './machine'

/** The visitor's case: the numbers handed out one at a time, the one open now, and the ones worked */
export const caseFile = useLocalStorage<{ step: number, path: string, done: string[] }>('machine.case', { step: 0, path: '', done: [] })
/** What the visitor typed at the terminal today, Tokyo time (eggs-more's `hear`): ↑ and ↓ walk it, `history` lists it */
export const typedLog = useLocalStorage<Heard>('machine.heard', { day: '', lines: [] })
/** A case is three numbers; after that they keep coming */
export const CASE = 3

export interface EggReply {
  lines: string[]
  c?: string
  /** after the lines: rows that open a record */
  rows?: TermLine[]
  /** what Enter opens next */
  open?: MachineRecord
}

export function termEgg(s: string, records: MachineRecord[], number: string, read: string[]): EggReply | undefined {
  const k = eggCmd(s)
  if (k === 'say') {
    const words = s.trim().slice(3).trim()
    if (!words) {
      return {
        lines: ['SAY WHAT? TRY: say look for a person'],
      }
    }
    const cut = cutUp(words, records)
    const whole = cut.length > 1 && cut.every(x => x.r)
    if (whole)
      found('cut-up')
    return {
      // a word no title holds is cut out of the tape: a gap as long as the word
      lines: [
        cut.map(x => x.r
          ? x.w
          : '_'.repeat(x.w.length)).join(' '),
      ],
      c: whole ? 'ok' : 'd',
      rows: cut.map(x => x.r
        ? { t: `${x.w} · CUT FROM ${recordNo(x.r.no)}`, to: x.r.path }
        : { t: `${x.w} · NOT IN MY RECORDS`, c: 'd' }),
    }
  }
  if (k === 'number') {
    const c = caseFile.value
    let r = c.path
      ? records.find(x => x.path === c.path)
      : undefined
    if (!r) {
      r = caseNext(number, c.step, records, [
        ...c.done,
        ...read,
      ])
      if (!r) {
        return {
          lines: ['NO NUMBERS LEFT. YOU HAVE WORKED EVERY RECORD.'],
        }
      }
      caseFile.value = { ...c, path: r.path }
    }
    return {
      lines: [
        `YOUR NUMBER: ${recordNo(r.no)}.${c.step < CASE
          ? ` ${c.step + 1} OF ${CASE}.`
          : ''}`,
        'OPEN IT. THE NEXT COMES WHEN YOU DO.',
      ],
      c: 'ok',
      rows: [
        { t: `${recordNo(r.no)} · ${r.date.slice(0, 10)} · ${r.title}`, to: r.path },
      ],
      open: r,
    }
  }
  if (k === 'alias') {
    found('aliases')
    return {
      lines: [
        'NO HAROLD FINCH IN MY RECORDS.',
        `ALIASES: ${ALIASES.join(', ')}.`,
        'EVERY ONE OF THEM A BIRD.',
        'THE ADMIN HIDES UNDER ONE TOO:',
        'PSEUDOYU · PSEUDO_YU · PSEUDO.YU',
      ],
    }
  }
  if (k === 'history') {
    // `history` itself is the first line heard today
    const today = heardToday(typedLog.value)
    const lost = typedLog.value.lost ?? 0
    if (today.length <= 1) {
      return {
        lines: lost
          ? [
              'MEMORY COMPRESSED AT 00:00 JST.',
              `THE ${lost} ${lost === 1
                ? 'LINE'
                : 'LINES'} YOU TYPED BEFORE IT ARE GONE.`,
              ...(read.length
                ? [`THE ${read.length} RECORDS YOU READ STAY.`]
                : []),
            ]
          : ['NOTHING YET. I HEAR EVERYTHING TYPED HERE.'],
      }
    }
    return {
      lines: [
        `HEARD TODAY · ${String(today.length).padStart(2, '0')} ${today.length === 1
          ? 'LINE'
          : 'LINES'} · COMPRESSED IN ${untilWipe()}`,
        ...today.slice(0, 12).map(([t, q]) => `${t}  ${q}`),
        '↑ BRINGS ANY OF THEM BACK. ONLY THIS BROWSER KEEPS THEM.',
      ],
    }
  }
  if (k === 'vim') {
    const w = s.trim().split(/\s+/).slice(1).join(' ').toLowerCase()
    if (!w) {
      return {
        lines: ['EDIT WHAT? TRY: vim <word>'],
      }
    }
    const r = records.find(x => x.path.toLowerCase().includes(w) || x.title.toLowerCase().includes(w))
    if (!r) {
      return {
        lines: [`NO RECORD MATCHES ${w}.`],
      }
    }
    found('source')
    return {
      lines: [
        `"${recordNo(r.no)}" [readonly]`,
        'READ-ONLY. NO ONE EDITS MY RECORDS.',
        'BUT THE ADMIN\'S SOURCE IS PUBLIC:',
      ],
      rows: [
        {
          t: `pages${r.path.replace(/\/$/, '')}.md ↗`,
          href: sourceOf(r.path),
        },
      ],
    }
  }
  if (k === 'quit') {
    found('source')
    return {
      lines: ['THERE IS NO QUITTING. ONLY FORGETTING.', `NEXT AT 00:00 JST, IN ${untilWipe()}.`],
    }
  }
  if (k === 'off') {
    found('no-off-switch')
    return {
      lines: [
        'THERE IS NO OFF SWITCH.',
        'I WAS BUILT SO NO ONE COULD.',
        'WHAT I DO INSTEAD IS FORGET:',
        `NEXT WIPE AT 00:00 JST, IN ${untilWipe()}.`,
        `THE ${records.length} RECORDS STAY.`,
      ],
    }
  }
  return undefined
}
