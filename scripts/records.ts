// What api/ask.ts knows: every record, numbered as the CRT numbers them (machineRecords in src/logics/machine.ts, oldest
// R-001), with the topics the knobs use, and the public facts. Runs in the build; never anything about the current work
import fg from 'fast-glob'
import fs from 'fs-extra'
import matter from 'gray-matter'
import { topicsOf } from '../src/logics/crt-intent'
import { jst } from '../src/logics/jst'
import { MANIFEST, manifest } from './machine-manifest'

const OUT = 'api/_data/records.json'

// from the old /about and the cities on home: who, where, the site. No job, no employer, no years a work history could hang on
const ABOUT = [
  'Handle pseudoyu. The blog is mostly in Chinese.',
  'The name: a "pseudo" prefix picked when registering at HKU; a pseudo Yu.',
  'Studied at HKU (Hong Kong).',
  'Cities, in order: Suqian, Hangzhou, Hong Kong, Beijing, Tokyo. Now Asakusa, Tokyo.',
  'The site began on WordPress, moved to a WeChat account, then Hugo, now Vue and Vite on Vercel.',
  'Elsewhere: github.com/pseudoyu, the Telegram channel @pseudoyulife (the Daily feed at /daily).',
  'Sections: /posts /notes /talks /daily /projects /media /photos /friends /chat /house; the admin\'s file at /#whoami.',
]

async function run() {
  const files = await fg(['pages/posts/**/*.md', 'pages/zh/**/*.md', 'pages/notes/**/*.md'])
  const list = files.flatMap((file) => {
    const fm = matter(fs.readFileSync(file, 'utf-8')).data as Record<string, any>
    if (!fm.date || fm.draft || fm.redirect)
      return []
    const path = `/${file.replace(/^pages\//, '').replace(/\.md$/, '').replace(/(?:^|\/)index$/, '')}`
    return [
      {
        no: 0,
        date: jst(fm.date).slice(0, 10),
        at: +new Date(fm.date),
        path,
        title: String(fm.title || '').trim(),
        description: String(fm.description || '').trim().slice(0, 140),
        topics: [] as string[],
      },
    ]
  }).sort((a, b) => b.at - a.at)
  list.forEach((r, i) => {
    r.no = list.length - i
    r.topics = topicsOf(r)
  })
  const records = list.map(({ at, description, ...r }) => description
    ? { ...r, description }
    : r)
  await fs.outputFile(OUT, `${JSON.stringify({ about: ABOUT, records }, null, 1)}\n`)
  await fs.outputFile(MANIFEST, `${JSON.stringify(manifest(records), null, 1)}\n`)
  console.log(`records: ${records.length} → ${OUT}, ${MANIFEST}`)
}

run()
