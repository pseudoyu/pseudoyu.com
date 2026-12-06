// What the Machine knows at build time, as four virtual modules:
// - `virtual:cipher`: the book cipher's triples, read from the real posts, and the hash of the phrase they spell
// - `virtual:codenames`: the words a visitor's Number can name them with, each at its place in the posts, and the
//   sentences line 4 calls with; loaded only by the file and the phone
// - `virtual:admin-notes`: the site's own changelog from git history, for CRT channel 5 (empty where git has none)
// - `virtual:projects`: the projects list's groups (pages/projects.md), by name only, for the whoami's branches
import type { Plugin } from 'vite'
import type { CipherDoc } from '../src/logics/cipher.ts'
import type { Codeword } from '../src/logics/number.ts'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { clearOf, encode, paragraphsOf, phraseHash, plainProse, wordsOf } from '../src/logics/cipher.ts'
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

/** Records whose date no other record shares: two on one day could swap numbers between the build and the site's own sort */
function solo(docs: ReturnType<typeof recordDocs>) {
  const days = new Map<string, number>()
  docs.forEach(d => days.set(d.date, (days.get(d.date) || 0) + 1))
  return docs.filter(d => days.get(d.date) === 1)
}

export function cipherOf(docs: ReturnType<typeof recordDocs>) {
  return encode(solo(docs), PHRASES)
}

/**
 * The words a Number may name a visitor with: plain nouns and adjectives that read well as a name, picked by hand from
 * the English posts (no stopwords, no names of people or places of work). A word no longer in the posts drops out
 */
export const CODEWORDS = `abstract academic attention audience basic brand capacity category circle commercial company
computer country creation creative current cyber demand design digital direction distance domain dynamic essential
evolution example experience explicit extreme fair fashion feature file firm form format forward free frequent general
geometric global goal good group hierarchy history human hybrid idea ideal image impression industry influence
innovation judgment land language large leisure level location long main market massive mechanism message method mind
minimum multiple nearest neighbor novel object order output packet paper personal phone population potential power
powerful present private product program project public purpose rapid reason receipt rectangle reference relation
relative relevant right role route sample score service short similar simple single slogan small smart social society
software solution spatial special specific step storage strong style tail target task text third threshold time
traffic type typical universe value version video view visual weight whole world young`.split(/\s+/)

/**
 * Each word where it first appears: the oldest record, its first paragraph of plain prose that holds it (above any
 * picture, as the cipher counts), in the order of the alphabet. Past the cipher's thirty words: a link marks it
 */
export function codewords(docs: ReturnType<typeof recordDocs>): Codeword[] {
  const want = new Set(CODEWORDS)
  const at = new Map<string, Codeword>()
  for (const d of solo(docs).sort((a, b) => a.no - b.no)) {
    const ps = paragraphsOf(d.body)
    const clear = clearOf(d.body)
    for (let i = 0; i < ps.length && i < clear; i++) {
      if (!plainProse(ps[i]))
        continue
      wordsOf(ps[i]).forEach((w, j) => {
        if (want.has(w) && !at.has(w))
          at.set(w, [w, d.no, i + 1, j + 1])
      })
    }
  }
  return [
    ...at.values(),
  ].sort((a, b) => a[0].localeCompare(b[0]))
}

/** What line 4 says when picked up, the first that fits: on a record's day in a later year, and any other day */
export const CALLS = {
  today: ['on this day', 'this day', 'today'],
  newest: ['find the new one', 'find this one', 'the new one'],
}
export function callsOf(docs: ReturnType<typeof recordDocs>) {
  const s = solo(docs)
  return {
    today: encode(s, CALLS.today) ?? null,
    newest: encode(s, CALLS.newest) ?? null,
  }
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

/** Each group of the projects list and the names in it; the route table leaves that page's frontmatter out */
export function projectGroups(root = process.cwd()): Record<string, string[]> {
  const { data } = matter(fs.readFileSync(path.join(root, 'pages/projects.md'), 'utf-8'))
  return Object.fromEntries(Object.entries(data.projects as Record<string, { name: string }[]>)
    .map(([g, list]) => [
      g,
      list.map(p => p.name),
    ]))
}

export function MachineData(): Plugin {
  const ids = [
    'virtual:cipher',
    'virtual:codenames',
    'virtual:admin-notes',
    'virtual:projects',
  ]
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
      if (id === '\0virtual:codenames') {
        const docs = recordDocs()
        return `export const words = ${JSON.stringify(codewords(docs))}\nexport const calls = ${JSON.stringify(callsOf(docs))}\n`
      }
      if (id === '\0virtual:admin-notes')
        return `export default ${JSON.stringify(adminNotes())}\n`
      if (id === '\0virtual:projects')
        return `export default ${JSON.stringify(projectGroups())}\n`
    },
  }
}
