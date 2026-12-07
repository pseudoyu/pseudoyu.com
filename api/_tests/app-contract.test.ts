import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// eslint-disable-next-line test/no-import-node-test
import { afterEach, describe, it, mock } from 'node:test'
import { POST } from '../ask.js'
import { parseChannel } from '../daily/_telegram.js'
import { trim } from '../now.js'

// What the Analog Interface app (github.com/pseudoyu/analog-interface) reads from the site. Renaming or dropping
// any of these breaks the app already installed on someone's Mac; the ask line kinds {x} {e} {imgs} are in ask.test.ts

const SITE = 'https://www.pseudoyu.com'

function ask(body: object) {
  return POST(new Request(`${SITE}/api/ask`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'origin': SITE },
    body: JSON.stringify(body),
  }))
}

function logged() {
  const lines: string[] = []
  mock.method(console, 'log', (s: string) => lines.push(s))
  return lines
}

describe('ask, asked by the app', () => {
  afterEach(() => mock.restoreAll())

  it('counts the app apart and answers in the same lines', async () => {
    const lines = logged()
    const res = await ask({ q: 'who is pseudoyu', cls: 'IRRELEVANT', client: 'app' })
    assert.equal(res.status, 200)
    const [first] = (await res.text()).trim().split('\n').map(l => JSON.parse(l))
    assert.equal(typeof first.t, 'string')
    assert.deepEqual(lines, ['ask[app]: boot answer'])
  })

  it('counts the site, or any other client, as before', async () => {
    const lines = logged()
    await ask({ q: 'who is pseudoyu' })
    await ask({ q: 'who is pseudoyu', client: 'evil\nask: forged' })
    assert.deepEqual(lines, ['ask: boot answer', 'ask: boot answer'])
  })
})

describe('/api/now, as the app reads it', () => {
  const home = {
    mini: {
      live: true,
      display: 'on',
      agents: 3,
      kinds: { claude: 2, codex: 1 },
    },
    peers: { mbp: 'on', arch: 'off' },
    hosts: {
      mini: { load: 'idle' },
      mbp: { load: 'busy', power: 'ac' },
      arch: { load: 'idle', power: 'battery' },
    },
    weather: {
      temp: 9.6,
      kind: 'cloudy',
      day: false,
      sunrise: '06:36',
      sunset: '16:27',
    },
    days: {
      today: [],
      next: [
        { from: '2027-01-01', en: 'New Year\'s Day', zh: '元日' },
      ],
    },
    leaves: {
      trees: [
        { tree: 'ginkgo', turned: '2026-11-24' },
      ],
    },
  }
  const now = trim(home, null, 1796491928)

  it('keeps every field the panel and the menu bar show', () => {
    assert.equal(now.at, 1796491928)
    assert.deepEqual(now.admin, { online: true, screen: true })
    assert.equal(now.agents?.n, 3)
    assert.equal(now.agents?.kinds.claude, 2)
    assert.equal(now.agents?.kinds.codex, 1)
    for (const k of ['mini', 'mbp', 'arch'] as const)
      assert.deepEqual(Object.keys(now.nodes![k]).filter(f => ['on', 'load', 'power'].includes(f)), ['on', 'load', 'power'])
    assert.deepEqual(now.nodes?.mbp, {
      ...now.nodes?.mbp,
      on: true,
      load: 'busy',
      power: 'ac',
    })
    assert.deepEqual(now.weather, {
      ...now.weather,
      temp: 9.6,
      kind: 'cloudy',
      day: false,
      sunrise: '06:36',
      sunset: '16:27',
    })
    assert.deepEqual(now.days?.next[0], {
      ...now.days?.next[0],
      en: 'New Year\'s Day',
      zh: '元日',
      from: '2027-01-01',
    })
    assert.deepEqual(now.leaves?.trees, [
      { tree: 'ginkgo', turned: '2026-11-24' },
    ])
  })
})

describe('/api/daily, as the app reads it', () => {
  // the fixture is the history section alone, without Telegram's link to older posts; the app pages on `before`
  // while it is there
  const html = readFileSync(new URL('../daily/_tests/fixtures/channel.html', import.meta.url), 'utf-8')
  const page = parseChannel(`<link rel="prev" href="/s/pseudoyulife?before=3980">${html}`)

  it('gives each post an id, time, title, html and images, and a cursor to older ones', () => {
    assert.equal(parseChannel(html).before, undefined)
    assert.ok(page.posts.length > 0)
    for (const p of page.posts) {
      assert.equal(typeof p.id, 'number')
      assert.ok(!Number.isNaN(Date.parse(p.datetime)))
      assert.equal(typeof p.title, 'string')
      assert.equal(typeof p.html, 'string')
      assert.ok(Array.isArray(p.images))
      for (const i of p.images)
        assert.equal(typeof i.url, 'string')
    }
    assert.equal(typeof page.before, 'number')
  })
})
