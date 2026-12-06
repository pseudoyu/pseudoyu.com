// What the terminal answers for the polish round's anomalies (eggs-more.ts): crt.ts asks here for any line eggCmd
// knows, and types what comes back
import type { TermLine } from './crt'
import type { MachineRecord } from './machine'
import { useLocalStorage } from '@vueuse/core'
import { ALIASES, caseNext, cutUp, eggCmd, untilWipe } from './eggs-more'
import { found } from './finds'
import { recordNo } from './machine'

/** The visitor's case: the numbers handed out one at a time, the one open now, and the ones worked */
export const caseFile = useLocalStorage<{ step: number, path: string, done: string[] }>('machine.case', { step: 0, path: '', done: [] })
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
