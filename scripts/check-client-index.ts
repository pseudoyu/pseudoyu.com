// After the build: the Machine's memory stays on the server. Nothing only chunks.json, bm25.json, vec.json or vec.bin
// hold may be in dist; entities.json may, but only in a chunk loaded later, never in what a page loads first
import fg from 'fast-glob'
import fs from 'fs-extra'

const IDX = 'api/_data/index'

async function run() {
  const files = await fg(['dist/**/*.{js,mjs,css,html,json,bin}'])
  const text = new Map(await Promise.all(files.map(async f => [f, await fs.readFile(f, 'utf-8')] as const)))
  const chunks = await fs.readJson(`${IDX}/chunks.json`) as { heading: string }[]
  const bm25 = await fs.readJson(`${IDX}/bm25.json`) as { terms: Record<string, string> }
  const vec = await fs.readJson(`${IDX}/vec.json`) as { ids: string[], model: string }
  const ents = await fs.readJson(`${IDX}/entities.json`) as { imgs: Record<string, { caption: string }> }

  // strings only those files have: a heading path as the index joins it, the longest postings, a run of vector ids
  const marks: [string, string][] = [
    ...[
      ...new Set(chunks.map(c => c.heading).filter(h => h.split(' › ').length >= 3)),
    ].slice(0, 5).map(h => ['chunks.json', h] as [string, string]),
    ...Object.values(bm25.terms).sort((a, b) => b.length - a.length).slice(0, 5).map(p => [
      'bm25.json',
      p.slice(0, 120),
    ] as [string, string]),
    [
      'vec.json',
      vec.ids.slice(100, 104).join('","'),
    ],
    ['vec.json', vec.model],
  ]
  const leaks = marks.flatMap(([from, m]) => [...text].filter(([, t]) => t.includes(m)).map(([f]) => `${f} holds a string from ${from}`))
  leaks.push(...files.filter(f => f.endsWith('vec.bin')).map(f => `${f} is the vectors`))

  // entities.json: somewhere in dist, but in no script or preload a page names
  const caption = Object.values(ents.imgs)[0]?.caption
  const holders = [...text].filter(([f, t]) => f.endsWith('.js') && caption && t.includes(caption)).map(([f]) => f.replace(/^dist/, ''))
  for (const [f, t] of text) {
    if (f.endsWith('.html') && holders.some(h => t.includes(h)))
      leaks.push(`${f} loads entities.json up front`)
  }

  if (leaks.length) {
    console.error(`client index check: ${leaks.length} problem(s)\n${[
      ...new Set(leaks),
    ].slice(0, 20).join('\n')}`)
    process.exit(1)
  }
  console.log(`client index check: ${marks.length} marks, none in ${files.length} files; entities.json lazy in ${holders.length} chunk(s)`)
}

run()
