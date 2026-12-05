// What the Machine knows at build time, as two virtual modules:
// - `virtual:cipher`: the book cipher's triples, read from the real posts, and the hash of the phrase they spell
// - `virtual:admin-notes`: the site's own changelog from git history, for CRT channel 5 (empty where git has none)
import type { Plugin } from 'vite'
import type { CipherDoc } from '../src/logics/cipher.ts'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { encode, phraseHash } from '../src/logics/cipher.ts'
import { jst } from '../src/logics/jst.ts'

/** In the order they are tried: the first whose three words all sit in plain prose is the one */
export const PHRASES = [
  'find the machine',
  'control the machine',
  'people are threats',
  'i see you',
]

/**
 * Every record the site numbers, as machineRecords does from the routes: dated, published posts under /posts, /zh
 * and /notes, newest first, R-001 the oldest
 */
export function recordDocs(root = process.cwd()): (CipherDoc & { path: string, date: string })[] {
  const dir = path.join(root, 'pages')
  const list = (fs.readdirSync(dir, { recursive: true }) as string[])
    .filter(f => f.endsWith('.md'))
    .map((f) => {
      const route = `/${f.split(path.sep).join('/').replace(/\.md$/, '').replace(/(?:^|\/)index$/, '')}`
      const { data, content } = matter(fs.readFileSync(path.join(dir, f), 'utf-8'))
      return { route, data, content }
    })
    .filter(({ route }) => /^\/(?:posts|zh|notes)/.test(route) && !route.endsWith('.html'))
    .filter(({ data }) => data.date && !data.draft && !data.redirect)
    .map(({ route, data, content }) => ({
      path: route,
      date: jst(data.date),
      body: content,
      no: 0,
    }))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  list.forEach((d, i) => d.no = list.length - i)
  return list
}

/**
 * The cipher, from records whose date no other record shares: two on one day could swap numbers between the build
 * and the site's own sort
 */
export function cipherOf(docs: ReturnType<typeof recordDocs>) {
  const days = new Map<string, number>()
  docs.forEach(d => days.set(d.date, (days.get(d.date) || 0) + 1))
  return encode(docs.filter(d => days.get(d.date) === 1), PHRASES)
}

export interface AdminNote {
  d: string
  t: string
  kind: string
}

/**
 * The site's own changes, newest first: features, fixes and looks to its code, never chores or posts. Anything about
 * the admin's work or bio stays out: the notes are about the Machine
 */
export function adminNotes(root = process.cwd(), n = 40): AdminNote[] {
  try {
    const out = execFileSync('git', [
      'log',
      '--no-merges',
      '--date=short',
      '--format=%ad%x09%s',
      '-n',
      '400',
      '--',
      'src',
      'scripts',
      'vite.config.ts',
      'unocss.config.ts',
    ], { cwd: root, encoding: 'utf-8' })
    return out.split('\n')
      .map(l => l.split('\t'))
      .map(([d, s]) => ({
        d,
        m: /^(feat|fix|style|perf)(?:\([^)]*\))?!?: ?(\S.*)$/.exec(s || ''),
      }))
      .filter(x => x.m && !/typo|descri|intro|bio|project|exchange|personal|job|work|company|career|resume|review|web3|monad|talk|sponsor|consult/i.test(x.m[2]))
      .slice(0, n)
      .map(({ d, m }) => ({
        d,
        kind: m![1],
        t: m![2].replace(/\s+/g, ' ').trim(),
      }))
  }
  catch {
    return []
  }
}

export function MachineData(): Plugin {
  const ids = ['virtual:cipher', 'virtual:admin-notes']
  return {
    name: 'machine-data',
    resolveId(id) {
      if (ids.includes(id))
        return `\0${id}`
    },
    load(id) {
      if (id === '\0virtual:cipher') {
        const c = cipherOf(recordDocs())
        if (!c)
          this.warn('book cipher: no phrase fits the posts; the CRT prints no triples')
        return `export const triples = ${JSON.stringify(c?.triples ?? [])}\nexport const hash = ${JSON.stringify(c
          ? phraseHash(c.phrase)
          : '')}\n`
      }
      if (id === '\0virtual:admin-notes')
        return `export default ${JSON.stringify(adminNotes())}\n`
    },
  }
}
