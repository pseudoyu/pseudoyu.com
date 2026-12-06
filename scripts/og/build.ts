// Draws the link preview of every page into public/og before the site builds (package.json build). A picture's name
// carries a hash of what it shows (src/logics/og.ts ogFile), so one already there is current and is kept: a build
// draws only new or changed cards, and the ones no page points to any more are removed. Commit what it draws, and
// the build on Vercel finds them all there
import fs from 'node:fs'
import { ogPages } from './pages'
import { render } from './render'

const DIR = 'public/og'

async function run() {
  const t = Date.now()
  const pages = ogPages()
  const cards = new Map(pages.map(p => [p.image, p.card]))
  fs.mkdirSync(DIR, { recursive: true })
  const todo = [
    ...cards.keys(),
  ].filter(f => !fs.existsSync(`public${f}`))
  // four at a time: satori lays a card out on this thread while sharp encodes the last on its own
  let next = 0
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < todo.length) {
      const f = todo[next++]
      fs.writeFileSync(`public${f}`, await render(cards.get(f)!))
    }
  }))
  const gone = fs.readdirSync(DIR).filter(f => !cards.has(`/og/${f}`))
  for (const f of gone)
    fs.rmSync(`${DIR}/${f}`)
  console.log(`og: ${cards.size} cards, ${todo.length} drawn, ${gone.length} removed, ${Date.now() - t} ms`)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
