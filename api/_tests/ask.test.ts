import type { Hit } from '../_lib/memory.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// eslint-disable-next-line test/no-import-node-test
import { afterEach, beforeEach, describe, it, mock } from 'node:test'
import { LOOKS, norm, tierOf } from '../_lib/tier.js'
import { MODELS, POST, resetLimits, useSearch } from '../ask.js'

const SITE = 'https://www.pseudoyu.com'
const KEY = 'test-key-not-real'
const CLAUDE_KEY = 'test-claude-key-not-real'
const ABORTED = 'SIMULATION ABORTED · PARTIAL ANSWER'

function ask(q: unknown, opts: { origin?: string | null, ip?: string, raw?: string, cls?: string } = {}) {
  const headers = new Headers({ 'content-type': 'application/json', 'x-forwarded-for': `${opts.ip ?? '203.0.113.9'}, 10.0.0.1` })
  const origin = opts.origin === undefined
    ? SITE
    : opts.origin
  if (origin)
    headers.set('origin', origin)
  return POST(new Request(`${SITE}/api/ask`, {
    method: 'POST',
    headers,
    body: opts.raw ?? JSON.stringify({
      q,
      cls: opts.cls ?? 'PERSON OF INTEREST',
      read: ['/posts/weekly_review_109', '/nowhere'],
    }),
  }))
}

const enc = new TextEncoder()
function chunk(parts: object[]) {
  return `data: ${JSON.stringify({
    candidates: [
      {
        content: { parts, role: 'model' },
        index: 0,
      },
    ],
    usageMetadata: { promptTokenCount: 9 },
  })}\r\n\r\n`
}
const isClaude = (url: string) => url.startsWith('https://api.anthropic.com/')
// one event of Claude's SSE
const ev = (type: string, o: object = {}) => `event: ${type}\r\ndata: ${JSON.stringify({ type, ...o })}\r\n\r\n`
function delta(text: string) {
  return ev('content_block_delta', {
    index: 1,
    delta: { type: 'text_delta', text },
  })
}
// a piece of the reply, as the model at this address sends it
function piece(url: string, text: string) {
  return isClaude(url)
    ? delta(text)
    : chunk([
        { text },
      ])
}
// the SSE of the model at this address, each event cut in two. Gemini: a thought and the closing signature part, as
// gemini-4-neon sends them, come too. Claude: a thinking block with its signature first, as Opus 5.5 sends them
function sse(url: string, texts: string[], extra: string[] = []) {
  const events = isClaude(url)
    ? [
        ev('message_start', {
          message: { id: 'msg_1', model: 'claude-opus-5-5', content: [] },
        }),
        ev('content_block_start', {
          index: 0,
          content_block: { type: 'thinking', thinking: '' },
        }),
        ev('content_block_delta', {
          index: 0,
          delta: { type: 'thinking_delta', thinking: 'planning the reply' },
        }),
        ev('content_block_delta', {
          index: 0,
          delta: { type: 'signature_delta', signature: 'c2ln' },
        }),
        ev('content_block_stop', { index: 0 }),
        ev('ping'),
        ev('content_block_start', {
          index: 1,
          content_block: { type: 'text', text: '' },
        }),
        ...texts.map(delta),
        ...extra,
        ev('content_block_stop', { index: 1 }),
        ev('message_delta', {
          delta: { stop_reason: 'end_turn' },
        }),
        ev('message_stop'),
      ]
    : [
        chunk([
          { text: 'planning the reply', thought: true },
        ]),
        ...texts.map(t => chunk([
          { text: t },
        ])),
        ...extra,
        chunk([
          { text: '', thoughtSignature: 'c2ln' },
        ]),
      ]
  return new ReadableStream<Uint8Array>({
    start(c) {
      for (const e of events) {
        const half = Math.floor(e.length / 2)
        c.enqueue(enc.encode(e.slice(0, half)))
        c.enqueue(enc.encode(e.slice(half)))
      }
      c.close()
    },
  })
}

interface Call { url: string, init?: RequestInit }
type Model = (url: string, init?: RequestInit) => Response | Promise<Response>
function stubFetch(model: Model, now: () => Response = () => Response.json({ at: 1, down: true })) {
  const calls: Call[] = []
  mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      init,
    })
    return String(input).endsWith('/api/now')
      ? now()
      : model(String(input), init)
  })
  return calls
}
function stream(texts: string[], extra?: string[]): Model {
  return url => new Response(sse(url, texts, extra), {
    headers: { 'content-type': 'text/event-stream' },
  })
}
// a model still thinking when its time runs out
const never: Model = (_, init) => new Promise((_, reject) => {
  init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
})
// a model that starts, then goes quiet past its time
function stalls(first: string): Model {
  return (url, init) => new Response(new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(enc.encode(piece(url, first)))
      init?.signal?.addEventListener('abort', () => c.error(init.signal!.reason))
    },
  }))
}
const bodyOf = (c: Call) => JSON.parse(String(c.init?.body))
// each model asked, in order: Claude's by model and effort, Gemini's by model and method
function models(calls: Call[]) {
  return calls.filter(c => !c.url.endsWith('/api/now')).map(c => isClaude(c.url)
    ? `${bodyOf(c).model}:${bodyOf(c).output_config.effort}`
    : /models\/([^:]+):(\w+)/.exec(c.url)!.slice(1).join(':'))
}
function turnOf(c: Call) {
  return (isClaude(c.url)
    ? bodyOf(c).messages[0].content
    : bodyOf(c).contents[0].parts[0].text) as string
}

async function lines(r: Response) {
  return (await r.text()).split('\n').filter(Boolean).map(l => JSON.parse(l))
}
const said = (out: { t?: string }[]) => out.map(o => o.t ?? '').join('')

const TIMEOUTS = {
  flash: MODELS.flash.ms,
  deep: MODELS.deep.ms,
  sim: MODELS.sim.ms,
  backup: MODELS.backup.ms,
}
beforeEach(() => {
  resetLimits()
  useSearch(null)
  process.env.GEMINI_API_KEY = KEY
  process.env.ANTHROPIC_API_KEY = CLAUDE_KEY
  delete process.env.MACHINE_BLOCK
  delete process.env.VERCEL
})
afterEach(() => {
  mock.restoreAll()
  MODELS.flash.ms = TIMEOUTS.flash
  MODELS.deep.ms = TIMEOUTS.deep
  MODELS.sim.ms = TIMEOUTS.sim
  MODELS.backup.ms = TIMEOUTS.backup
  delete process.env.GEMINI_API_KEY
  delete process.env.ANTHROPIC_API_KEY
  delete process.env.MACHINE_BLOCK
  delete process.env.VERCEL
})

describe('tierOf', () => {
  it('sends why, compare, change, over the years and long questions to the deep model', () => {
    for (const q of [
      'why did he move to tokyo',
      'compare 2022 and 2024',
      'how has his writing changed',
      'what he read over the years',
      '总结一下他的 2025',
      '他为什么去东京',
      '这几年的变化',
      'x'.repeat(61),
    ])
      assert.equal(tierOf(q).tier, 'deep', q)
    for (const q of [
      'who are you',
      'what is on the daily feed?',
      'x'.repeat(60),
      'whys and wherefores',
    ])
      assert.equal(tierOf(q).tier, 'flash', q)
  })

  it('takes "simulate" and "深度" as asking for it, and drops the word', () => {
    assert.deepEqual(tierOf('simulate who are you'), { tier: 'sim', q: 'who are you' })
    assert.deepEqual(tierOf('SIMULATE  the house'), { tier: 'sim', q: 'the house' })
    assert.deepEqual(tierOf('深度 东京'), { tier: 'sim', q: '东京' })
    assert.deepEqual(tierOf('simulate why tokyo'), { tier: 'sim', q: 'why tokyo' })
    assert.deepEqual(tierOf('simulate'), { tier: 'flash', q: 'simulate' })
  })

  it('knows a question that asks to see something', () => {
    for (const q of [
      'what does 捏捏 look like',
      'show me tokyo',
      '捏捏长什么样',
      '东京的照片',
    ])
      assert.ok(LOOKS.test(q), q)
    for (const q of ['tokyo', 'what should I read?', 'who is pseudoyu?'])
      assert.ok(!LOOKS.test(q), q)
  })
})

describe('POST /api/ask', () => {
  it('answers only the site, this project\'s previews and, outside Vercel, localhost', async () => {
    stubFetch(stream(['RELEVANT']))
    for (const origin of [
      null,
      'https://evil.example',
      'http://www.pseudoyu.com',
      'https://pseudoyu.com.evil.example',
      'https://other.vercel.app',
      'https://pseudoyu.vercel.app',
      'https://pseudoyu-blog.vercel.app.evil.example',
      'null',
    ])
      assert.equal((await ask('who are you', { origin })).status, 403, String(origin))
    for (const origin of [
      SITE,
      'https://pseudoyu.com',
      'https://pseudoyu-blog-a1b2c3d4e-pseudoyu.vercel.app',
      'https://pseudoyu-blog-git-feat-machine-redesign-pseudoyu.vercel.app',
      'http://localhost:3415',
    ])
      assert.equal((await ask(`who are you ${origin}`, { origin })).status, 200, origin)
    process.env.VERCEL = '1'
    assert.equal((await ask('who are you', { origin: 'http://localhost:3415' })).status, 403)
  })

  it('turns away an empty, malformed or overlong question', async () => {
    const calls = stubFetch(stream(['OK']))
    assert.equal((await ask('x'.repeat(241))).status, 400)
    assert.equal((await ask('间'.repeat(241))).status, 400)
    assert.equal((await ask('   ')).status, 400)
    assert.equal((await ask(42)).status, 400)
    assert.equal((await ask('', { raw: '{not json' })).status, 400)
    assert.equal(calls.length, 0)
    assert.equal((await ask('x'.repeat(240))).status, 200)
  })

  it('stays off, 503, without a key, and never calls the model', async () => {
    delete process.env.GEMINI_API_KEY
    const calls = stubFetch(stream(['OK']))
    const r = await ask('what do you see')
    assert.equal(r.status, 503)
    assert.deepEqual(await r.json(), { off: true })
    assert.equal(calls.length, 0)
  })

  it('answers the boot\'s suggestions from the committed file: no key, no model, no limit', async () => {
    delete process.env.GEMINI_API_KEY
    const boot = JSON.parse(readFileSync(new URL('../_data/boot-answers.json', import.meta.url), 'utf8')) as Record<string, string>
    assert.deepEqual(Object.keys(boot).sort(), [
      'what is on the daily feed',
      'what should i read',
      'who is pseudoyu',
    ])
    const calls = stubFetch(stream(['OK']))
    for (let i = 0; i < 10; i++) {
      const out = await lines(await ask('Who is pseudoyu?', { ip: '198.51.100.3' }))
      assert.deepEqual(out, [
        { t: boot['who is pseudoyu'] },
      ])
    }
    assert.equal(calls.length, 0)
    assert.equal(norm('  What should I   read？'), 'what should i read')
  })

  it('asks Opus 5.5 at effort high, with the static prompt cached first and the live state in the turn', async () => {
    const calls = stubFetch(stream(['I SEE YOU']), () => Response.json({
      at: 1,
      admin: { online: true, screen: true },
      agents: {
        n: 7,
        kinds: {
          claude: 6,
          codex: 0,
          gemini: 0,
          alma: 1,
        },
      },
      song: { title: 'You Belong To The City', artist: 'Glenn Frey' },
      weather: { temp: 9.6, kind: 'cloudy' },
    }))
    await (await ask('what is the admin doing')).text()
    assert.equal(calls[0].url, `${SITE}/api/now`)
    const m = calls[1]
    assert.equal(m.url, 'https://api.anthropic.com/v1/messages')
    const h = new Headers(m.init?.headers)
    assert.equal(h.get('x-api-key'), CLAUDE_KEY)
    assert.equal(h.get('anthropic-version'), '2023-06-01')
    assert.equal(h.get('x-goog-api-key'), null)
    const body = bodyOf(m)
    assert.deepEqual(Object.keys(body).sort(), [
      'max_tokens',
      'messages',
      'model',
      'output_config',
      'stream',
      'system',
    ])
    assert.equal(body.model, 'claude-opus-5-5')
    assert.deepEqual(body.output_config, { effort: 'high' })
    assert.equal(body.stream, true)
    assert.equal(body.system.length, 1)
    assert.deepEqual(body.system[0].cache_control, { type: 'ephemeral' })
    const system = body.system[0].text as string
    assert.match(system, /^R-\d{3} \d{4}-\d\d-\d\d \/\S+ /m)
    assert.doesNotMatch(system, /Visitor|Agents running/)
    assert.equal(body.messages.length, 1)
    assert.equal(body.messages[0].role, 'user')
    const turn = turnOf(m)
    assert.match(turn, /Agents running: 7 \(claude 6, alma 1\)/)
    assert.match(turn, /Asakusa weather: 10°C cloudy/)
    assert.match(turn, /The visitor, classified PERSON OF INTEREST, has finished R-\d{3}\./)
    assert.match(turn, /<question>what is the admin doing<\/question>$/)
    assert.doesNotMatch(turn, /Probability: NN%/)
  })

  it('asks Opus 5.5 at effort high for a deep question, and wants a probability', async () => {
    const calls = stubFetch(stream(['THREE CITIES\nProbability: 74%']))
    const out = await lines(await ask('why did he leave beijing'))
    assert.equal(said(out), 'THREE CITIES\nProbability: 74%')
    assert.deepEqual(models(calls), ['claude-opus-5-5:high'])
    assert.match(turnOf(calls[1]), /Probability: NN%/)
    assert.match(turnOf(calls[1]), /<question>why did he leave beijing<\/question>$/)
  })

  it('asks Opus 5.5 at effort xhigh for "simulate", with 35 s, and falls back to Gemini 4 Neon thinking low after it', async () => {
    assert.equal(MODELS.sim.ms, 35000)
    assert.equal(MODELS.backup.ms, 20000)
    // both inside the function's 60 s (vercel.json), with room for the live state and the archive's search
    const { functions } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'))
    assert.ok(MODELS.sim.ms + MODELS.backup.ms <= functions['api/ask.ts'].maxDuration * 1000 - 5000)
    MODELS.sim.ms = 30
    const calls = stubFetch((url, init) => isClaude(url)
      ? never(url, init)
      : stream(['ASAKUSA, TOKYO'])(url, init))
    const out = await lines(await ask('深度 why tokyo'))
    assert.equal(said(out), `${ABORTED}\nASAKUSA, TOKYO`)
    assert.deepEqual(models(calls), ['claude-opus-5-5:xhigh', 'gemini-4-neon:streamGenerateContent'])
    assert.equal(bodyOf(calls[1]).max_tokens, 16000)
    assert.match(turnOf(calls[1]), /Probability: NN%/)
    assert.match(turnOf(calls[1]), /<question>why tokyo<\/question>$/)
    const backup = bodyOf(calls[2])
    assert.deepEqual(backup.generationConfig.thinkingConfig, { thinkingLevel: 'LOW' })
    assert.equal(new Headers(calls[2].init?.headers).get('x-goog-api-key'), KEY)
  })

  it('passes the text through as it streams, in order, without thoughts or signatures', async () => {
    stubFetch(stream(['YOU ARE ', 'BEING WATCHED\n', '读这篇 [R-012]']))
    const r = await ask('hello there')
    assert.equal(r.status, 200)
    assert.match(r.headers.get('content-type')!, /ndjson/)
    assert.equal(r.headers.get('cache-control'), 'no-store')
    const out = await lines(r)
    assert.ok(out.length >= 2, 'more than one piece')
    assert.ok(out.every(o => Object.keys(o).join() === 't'))
    assert.equal(said(out), 'YOU ARE BEING WATCHED\n读这篇 [R-012]')
  })

  it('sends the first words before the model has finished', async () => {
    let more!: ReadableStreamDefaultController<Uint8Array>
    let at = ''
    stubFetch(url => new Response(new ReadableStream<Uint8Array>({
      start(c) {
        more = c
        at = url
        c.enqueue(enc.encode(piece(url, 'FIRST ')))
      },
    })))
    const reader = (await ask('hello there')).body!.getReader()
    const first = new TextDecoder().decode((await reader.read()).value)
    assert.deepEqual(JSON.parse(first), { t: 'FIRST ' })
    more.enqueue(enc.encode(piece(at, 'LAST')))
    more.close()
    const rest = new TextDecoder().decode((await reader.read()).value)
    assert.deepEqual(JSON.parse(rest), { t: 'LAST' })
  })

  it('types the backup\'s whole answer where it can\'t stream', async () => {
    const calls = stubFetch(url => isClaude(url)
      ? Response.json({
          type: 'error',
          error: { type: 'overloaded_error' },
        }, { status: 529 })
      : url.includes(':streamGenerateContent')
        ? Response.json({
            error: { code: 404 },
          }, { status: 404 })
        : Response.json({
            candidates: [
              {
                content: {
                  parts: [
                    { text: 'x', thought: true },
                    { text: 'WHOLE ANSWER' },
                  ],
                },
              },
            ],
          }))
    assert.deepEqual(await lines(await ask('hello there')), [
      { t: 'WHOLE ANSWER' },
    ])
    assert.deepEqual(models(calls), ['claude-opus-5-5:high', 'gemini-4-neon:streamGenerateContent', 'gemini-4-neon:generateContent'])
  })

  it('says so when the model breaks off mid-stream, and asks no other after words have gone out', async () => {
    const calls = stubFetch(stream(['I '], [
      ev('error', {
        error: { type: 'overloaded_error', message: 'Overloaded' },
      }),
    ]))
    const out = await lines(await ask('hello there'))
    assert.equal(said(out), 'I ')
    assert.deepEqual(out.at(-1), { e: 1 })
    assert.deepEqual(models(calls), ['claude-opus-5-5:high'])
  })

  it('says so when the backup breaks off mid-stream too', async () => {
    stubFetch(url => isClaude(url)
      ? new Response(null, { status: 500 })
      : stream(['I '], [`data: {"error": {"code": 503, "status": "UNAVAILABLE"}}\r\n\r\n`])(url))
    const out = await lines(await ask('hello there'))
    assert.equal(said(out), 'I ')
    assert.deepEqual(out.at(-1), { e: 1 })
  })

  it('ends with {e} and no text when both models refuse the call, so the CRT says its own line', async () => {
    const calls = stubFetch(() => Response.json({
      error: { code: 403, status: 'PERMISSION_DENIED' },
    }, { status: 403 }))
    const r = await ask('hello there')
    assert.equal(r.status, 200)
    assert.deepEqual(await lines(r), [
      { e: 1 },
    ])
    assert.deepEqual(models(calls), ['claude-opus-5-5:high', 'gemini-4-neon:streamGenerateContent'])
  })

  it('has the backup answer when there is no Claude key', async () => {
    delete process.env.ANTHROPIC_API_KEY
    const calls = stubFetch(stream(['I SEE YOU']))
    assert.equal(said(await lines(await ask('hello there'))), 'I SEE YOU')
    assert.deepEqual(models(calls), ['gemini-4-neon:streamGenerateContent'])
  })

  it('falls back to the backup when deep runs out of time before a word, and says so', async () => {
    MODELS.deep.ms = 30
    const calls = stubFetch((url, init) => isClaude(url)
      ? never(url, init)
      : stream(['ASAKUSA, TOKYO'])(url, init))
    const out = await lines(await ask('why tokyo'))
    assert.equal(said(out), `${ABORTED}\nASAKUSA, TOKYO`)
    assert.deepEqual(models(calls), ['claude-opus-5-5:high', 'gemini-4-neon:streamGenerateContent'])
    assert.doesNotMatch(turnOf(calls.at(-1)!), /Probability: NN%/)
    // a fallback is not kept: the same question goes to the models again
    await (await ask('why tokyo')).text()
    assert.equal(models(calls).length, 4)
  })

  it('keeps what deep said when it runs out of time mid-answer, marked partial', async () => {
    MODELS.deep.ms = 30
    const calls = stubFetch(stalls('FOUR CITIES\nTHE LAST'))
    const out = await lines(await ask('how has his city changed'))
    assert.equal(said(out), `FOUR CITIES\nTHE LAST\n${ABORTED}`)
    assert.deepEqual(models(calls), ['claude-opus-5-5:high'])
  })

  it('has the backup answer, unmarked, when flash runs out of time before a word', async () => {
    MODELS.flash.ms = 30
    const calls = stubFetch((url, init) => isClaude(url)
      ? never(url, init)
      : stream(['I SEE YOU'])(url, init))
    const out = await lines(await ask('hello there'))
    assert.equal(said(out), 'I SEE YOU')
    assert.deepEqual(models(calls), ['claude-opus-5-5:high', 'gemini-4-neon:streamGenerateContent'])
    // a fallback is not kept
    await (await ask('hello there')).text()
    assert.equal(models(calls).length, 4)
  })

  it('ends with {e} when flash and the backup both run out of time', async () => {
    MODELS.flash.ms = 30
    MODELS.backup.ms = 30
    stubFetch((url, init) => never(url, init))
    assert.deepEqual(await lines(await ask('hello there')), [
      { e: 1 },
    ])
  })

  it('puts the archive\'s passages in the turn, and sends the photos it may show first', async () => {
    const hits: Hit[] = [
      {
        type: 'chunk',
        id: 'c1',
        no: 208,
        path: '/posts/weekly_review_109#cats',
        title: '周报 #109',
        date: '2026-05-19',
        heading: 'Cats',
        text: 'Two   cats\nat home',
        score: 1,
      },
      {
        type: 'image',
        id: 'img7',
        no: 208,
        path: '/posts/weekly_review_109#cats',
        title: '周报 #109',
        date: '2026-05-19',
        src: '/img/cat.webp',
        caption: 'a cat on a desk',
        boxes: [
          {
            label: 'cat',
            name: '捏捏',
            box: [100, 200, 600, 700],
          },
          {
            label: 'cup',
            name: null,
            box: [0, 0, 10, 10],
          },
        ],
        score: 0.9,
      },
    ]
    let asked = ''
    useSearch(async (q, o) => {
      asked = `${q}|${o.k}`
      return hits
    })
    const calls = stubFetch(stream(['TWO SUBJECTS [IMG img7]']))
    const out = await lines(await ask('simulate cats at home'))
    assert.equal(asked, 'cats at home|8')
    const turn = turnOf(calls.at(-1)!)
    assert.match(turn, /R-208 · 2026-05-19 · 周报 #109 · Cats\n {2}Two cats at home/)
    assert.match(turn, /IMG img7 · 2026-05-19 · R-208 周报 #109 · a cat on a desk · seen: 捏捏, cup/)
    assert.deepEqual(out[0], {
      imgs: [
        {
          id: 'img7',
          src: '/img/cat.webp',
          name: '捏捏',
          box: [100, 200, 600, 700],
          others: [
            [0, 0, 10, 10],
          ],
          w: 0,
          h: 0,
          no: 208,
          path: '/posts/weekly_review_109#cats',
          date: '2026-05-19',
          caption: 'a cat on a desk',
        },
      ],
    })
    assert.equal(said(out), 'TWO SUBJECTS [IMG img7]')
  })

  it('puts a named subject\'s whole count and newest sighting before the hits', async () => {
    useSearch(async () => [], q => q.includes('捏捏')
      ? {
          entity: '捏捏',
          key: 'nienie',
          kind: 'pet',
          sightings: 81,
          first: '2022-11-17',
          last: '2025-12-02',
          photos: [],
          records: [
            {
              no: 203,
              path: '/posts/r203',
              title: '2025 年末回顾',
              date: '2025-12-31',
            },
          ],
        }
      : null)
    const calls = stubFetch(stream(['SUBJECT LOCATED']))
    await (await ask('where is 捏捏')).text()
    assert.match(turnOf(calls.at(-1)!), /SUBJECT 捏捏 · 81 sightings in the archive · first seen 2022-11-17 · last seen 2025-12-02 · newest records R-203 2025-12-31/)
  })

  it('answers from the records alone when the archive\'s search fails', async () => {
    useSearch(async () => {
      throw new Error('index missing')
    })
    const calls = stubFetch(stream(['DATA INCOMPLETE']))
    assert.equal(said(await lines(await ask('hello there'))), 'DATA INCOMPLETE')
    assert.doesNotMatch(turnOf(calls.at(-1)!), /What the archive holds/)
  })

  it('answers a question again from its cache for 10 minutes, per class, without counting it', async () => {
    const calls = stubFetch(stream(['ONCE']))
    for (let i = 0; i < 12; i++)
      assert.deepEqual(said(await lines(await ask('  Hello   there?', { ip: '198.51.100.4' }))), 'ONCE')
    assert.equal(models(calls).length, 1)
    await (await ask('hello there', { cls: 'ASSET', ip: '198.51.100.4' })).text()
    assert.equal(models(calls).length, 2)
    // the limit only counted the two that went out
    for (let i = 0; i < 6; i++)
      assert.equal((await ask(`new ${i}`, { ip: '198.51.100.4' })).status, 200)
    assert.equal((await ask('one too many', { ip: '198.51.100.4' })).status, 429)
  })

  it('replaces the whole reply when it names a blocked term, never sending the term whole', async () => {
    // made-up names: the real ones only ever live in the env
    process.env.MACHINE_BLOCK = 'Initech, 某某公司'
    stubFetch(stream(['THE ADMIN WORKS AT INI', 'TECH ', 'MORE']))
    const out = await lines(await ask('where does he work'))
    assert.deepEqual(out.at(-1), { x: 'NOT IN MY RECORDS.' })
    assert.ok(!said(out).toLowerCase().includes('initech'))

    mock.restoreAll()
    stubFetch(stream(['他在某某', '公司']))
    assert.deepEqual((await lines(await ask('他在哪里上班'))).at(-1), { x: 'NOT IN MY RECORDS.' })
  })

  it('filters nothing when MACHINE_BLOCK is unset', async () => {
    stubFetch(stream(['INITECH ', 'IS A FILM COMPANY']))
    assert.equal(said(await lines(await ask('what is initech'))), 'INITECH IS A FILM COMPANY')
  })

  it('lets one address ask 8 times in 10 minutes, then says how long to wait', async () => {
    stubFetch(stream(['OK']))
    for (let i = 0; i < 8; i++)
      assert.equal((await ask(`hello there ${i}`, { ip: '198.51.100.7' })).status, 200)
    const r = await ask('hello there 9', { ip: '198.51.100.7' })
    assert.equal(r.status, 429)
    const { wait } = await r.json() as { wait: number }
    assert.ok(wait > 590 && wait <= 600, String(wait))
    assert.equal((await ask('hello there 9', { ip: '198.51.100.8' })).status, 200)
  })

  it('stops at 600 a day across everyone', async () => {
    stubFetch(stream(['OK']))
    for (let i = 0; i < 600; i++)
      assert.equal((await ask(`hello there ${i}`, { ip: `10.1.${i >> 8}.${i & 255}` })).status, 200)
    const r = await ask('hello again', { ip: '192.0.2.1' })
    assert.equal(r.status, 429)
    const { wait } = await r.json() as { wait: number }
    assert.ok(wait > 0 && wait <= 86400)
  })

  it('logs counts only, never the question or the address', async () => {
    const logged: string[] = []
    mock.method(console, 'log', (...a: unknown[]) => logged.push(a.join(' ')))
    mock.method(console, 'error', (...a: unknown[]) => logged.push(a.join(' ')))
    process.env.MACHINE_BLOCK = 'initech'
    stubFetch(stream(['INITECH']))
    for (let i = 0; i < 9; i++)
      await (await ask('my secret question', { ip: '198.51.100.99' })).text()
    await (await ask('why my secret', { ip: '198.51.100.98' })).text()
    assert.ok(logged.length > 0)
    assert.ok(logged.every(l => !l.includes('secret') && !l.includes('198.51.100.9')), logged.join('\n'))
  })
})
