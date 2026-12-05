// What the anomalies add to the CRT (crt.ts asks through its host): boot lines for this day, the book cipher's
// triples on some boots, and the check of its answer, which never ships the phrase
import type { TermLine } from './crt'
import type { MachineRecord } from './machine'
import { hash, triples } from 'virtual:cipher'
import { phraseHash, tripleText } from './cipher'
import { asakusaDay, onThisDay, uptime } from './eggs'
import { found, isFound } from './finds'
import { jstDay } from './jst'
import { recordNo } from './machine'

export function bootLines(records: MachineRecord[]): TermLine[] {
  const out: TermLine[] = []
  const then = onThisDay(records)
  if (then) {
    out.push({ t: `ON THIS DAY · ${then.date.slice(0, 4)} · ${then.title}`, to: then.path })
    found('on-this-day')
  }
  // B4: the year's first boot says so on New Year's Day, Tokyo time
  const today = jstDay()
  if (asakusaDay(today) === 'new-year')
    out.push({ t: `${today.slice(0, 4)} · THE YEAR'S FIRST LINE. THE ARCHIVE CONTINUES.`, c: 'ok' })
  const up = uptime(records)
  if (up.years > 0) {
    out.push({ t: `${recordNo(1)} WAS WRITTEN ${up.years} YEAR${up.years > 1
      ? 'S'
      : ''} AGO TODAY. UPTIME ${up.days.toLocaleString('en-US')} DAYS.`, c: 'ok' })
  }
  // one boot in three, until it is broken
  if (triples.length && !isFound('cipher') && Math.random() < 1 / 3)
    out.push({ t: `INTERCEPT · ${tripleText(triples)}`, c: 'd' })
  return out
}

/** H1: the first boot this browser ever sees opens with one line, never again */
export function openLines(): TermLine[] {
  if (localStorage.getItem('machine.watched'))
    return []
  localStorage.setItem('machine.watched', '1')
  return [
    { t: 'YOU ARE BEING WATCHED.' },
  ]
}

export function isPhrase(typed: string) {
  return !!hash && phraseHash(typed) === hash
}
