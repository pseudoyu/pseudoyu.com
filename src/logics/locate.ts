// LOCATE in the CRT: "locate 捏捏", "定位 捏捏", "where is 饭饭", "捏捏在哪". Answered in the browser from the subjects
// the index knows (api/_data/index/entities.json, by scripts/machine-index.ts), loaded the first time; no network
import type { Entities, Located } from '../../api/_lib/memory-core'
import type { MachineRecord } from './machine'
import { asksWork } from './crt-intent'

const FORM = /^\s*(?:locate|where\s+is|where's|定位)\s*\S|\S\s*在哪/i

/** Whether a line asks where something is; where someone works is never one (crt-intent.ts refuses it once) */
export function isLocate(s: string) {
  return FORM.test(s) && !asksWork(s)
}

/**
 * The line the glass opens a LOCATE answer on, by index: the question over its subject line, until anything else is
 * asked; -1 when there is none. On a phone its rows run past the glass, and the foot would leave the frames above it
 */
export function openAt(lines: { head?: boolean, p?: boolean }[]) {
  const h = lines.findLastIndex(l => l.head)
  if (h < 0 || lines.slice(h).some(l => l.p))
    return -1
  return h > 0 && lines[h - 1].p
    ? h - 1
    : h
}

/** The subject the line names, or null */
export async function locate(q: string, records: MachineRecord[]): Promise<Located | null> {
  const [{ locateIn }, data] = await Promise.all([
    import('../../api/_lib/memory-core'),
    import('../../api/_data/index/entities.json'),
  ])
  return locateIn(data.default as Entities, q, (no) => {
    const r = records.find(r => r.no === no)
    return r && {
      no,
      path: r.path,
      title: r.title,
      date: r.date.slice(0, 10),
    }
  })
}
