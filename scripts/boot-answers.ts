// The Machine's answers to the boot's suggestions (PICKS in src/logics/crt.ts) but the house, which is a channel, asked once through api/ask.ts and
// kept in api/_data/boot-answers.json, so they answer at once and cost nothing. Run by hand after the persona or the
// records change: GEMINI_API_KEY=… tsx scripts/boot-answers.ts
import { writeFileSync } from 'node:fs'

const PICKS = [
  'what should I read?',
  'what is on the daily feed?',
  'who is pseudoyu?',
]
const FILE = new URL('../api/_data/boot-answers.json', import.meta.url)

if (!process.env.GEMINI_API_KEY)
  throw new Error('GEMINI_API_KEY is not set')
// emptied first, or ask.ts would answer with the old ones
writeFileSync(FILE, '{}\n')
const { POST } = await import('../api/ask')
const { norm } = await import('../api/_lib/tier')

const out: Record<string, string> = {}
for (const q of PICKS) {
  const r = await POST(new Request('http://localhost:1/api/ask', {
    method: 'POST',
    headers: { 'origin': 'https://pseudoyu.com', 'content-type': 'application/json' },
    body: JSON.stringify({ q }),
  }))
  if (!r.ok)
    throw new Error(`${q}: ${r.status}`)
  let text = ''
  for (const l of (await r.text()).split('\n').filter(Boolean)) {
    const m = JSON.parse(l)
    if (m.x || m.e)
      throw new Error(`${q}: refused or broke off`)
    text += m.t ?? ''
  }
  out[norm(q)] = text.trim()
  console.log(`${q}\n${text.trim()}\n`)
}
writeFileSync(FILE, `${JSON.stringify(out, null, 2)}\n`)
