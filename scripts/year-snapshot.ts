// Refreshes api/_data/year-snapshot.json, what /api/year serves when GitHub can't be read and what home draws before
// the live figures come. Counts only, as /api/year. Run by hand: npx tsx scripts/year-snapshot.ts
import fs from 'node:fs'
import { readCalendar, readRepos } from '../api/year'

const OUT = 'api/_data/year-snapshot.json'

const now = new Date()
const year = now.getUTCFullYear()
const asOf = now.toISOString().slice(0, 10)
const [daily, repos] = await Promise.all([
  readCalendar(year),
  readRepos(year, asOf),
])
repos.sort((a, b) => b.commits - a.commits)
fs.writeFileSync(OUT, `${JSON.stringify({ year, asOf, daily, repos })}\n`)
console.log(`${OUT}: ${daily.reduce((a, n) => a + n, 0)} contributions, ${repos.length} repositories, ${repos.reduce((a, r) => a + r.stars, 0)} stars`)
