import type { Entities } from '../_lib/memory-core.js'
import type { MemoryData } from '../_lib/memory.js'
import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { chunkRecord } from '../../scripts/machine-index.js'
import { asked, bm25Of, dot8, locateIn, quantise, rrf, tokens } from '../_lib/memory-core.js'
import { createMemory } from '../_lib/memory.js'

// a tiny index: two records, three chunks, one photo of the cat; vectors of 8 dims
const records = [
  {
    no: 1,
    path: '/posts/hugo',
    title: 'Hugo 迁移记',
    date: '2021-04-12',
  },
  {
    no: 2,
    path: '/posts/cats',
    title: '捏捏与饭饭',
    date: '2025-04-28',
  },
]
const chunks = [
  {
    id: '1-0',
    no: 1,
    heading: '迁移',
    anchor: '迁移',
    text: '博客从 WordPress 迁移到 Hugo，再到 Vercel',
  },
  {
    id: '2-0',
    no: 2,
    heading: '捏捏与饭饭',
    anchor: '捏捏与饭饭',
    text: '捏捏跑到书桌旁边的床上',
  },
  {
    id: '2-1',
    no: 2,
    heading: '饭',
    anchor: '饭',
    text: '晚饭吃了拉面',
  },
]
const images = [
  {
    id: 'img1',
    src: 'https://image.pseudoyu.com/images/nienie_20250428.jpg',
    no: 2,
    path: '/posts/cats#捏捏与饭饭',
    date: '2025-04-28',
    alt: 'nienie_20250428',
    heading: '捏捏与饭饭',
    caption: 'A white long-haired cat on a bed',
    caption_zh: '床上的白色长毛猫',
    subjects: [
      {
        label: 'cat',
        name: '捏捏',
        kind: 'pet',
        box: [57, 0, 966, 995],
      },
    ],
    place: null,
    w: 512,
    h: 384,
  },
]
const entities: Entities = {
  entities: [
    {
      key: 'nienie',
      names: ['捏捏', 'nienie'],
      kind: 'pet',
      cls: 'ASSET (FELINE)',
      sightings: [
        {
          no: 2,
          date: '2025-04-28',
          img: 'img1',
          box: [57, 0, 966, 995],
        },
        {
          no: 1,
          date: '2021-04-12',
          img: null,
          box: null,
        },
      ],
      first: '2021-04-12',
      last: '2025-04-28',
    },
  ],
  imgs: {
    img1: {
      src: images[0].src,
      path: images[0].path,
      caption: images[0].caption,
      w: 512,
      h: 384,
    },
  },
}
const floats = [
  [0.9, 0.1, 0, 0.2, -0.3, 0.1, 0, 0.2],
  [0.1, 0.3, 0.3, -0.2, 0, 0.1, 0.6, 0],
  [-0.2, 0.1, 0.9, 0, 0.2, -0.1, 0.3, 0.1],
  [0.1, 0.7, 0.2, -0.1, 0.1, 0.5, 0, 0.1],
]
const ids = ['c:1-0', 'c:2-0', 'c:2-1', 'i:img1']
function fixture(): MemoryData {
  const bin = new Int8Array(floats.length * 8)
  const scales: number[] = []
  floats.forEach((v, i) => {
    const { q, scale } = quantise(v)
    bin.set(q, i * 8)
    scales.push(scale)
  })
  return {
    chunks,
    images,
    entities,
    bm25: bm25Of([
      ...chunks.map(c => `${c.heading} ${c.text}`),
      `${images[0].caption} ${images[0].caption_zh} 捏捏`,
    ]),
    vec: { dims: 8, ids, scales },
    bin,
    records,
  }
}

describe('memory', () => {
  it('cuts CJK into bigrams and keeps Latin words whole', () => {
    assert.deepEqual(tokens('捏捏与饭饭'), ['捏捏', '捏与', '与饭', '饭饭'])
    assert.deepEqual(tokens('How did I move to Tokyo? Hugo 迁移到 Vercel'), [
      'move',
      'tokyo',
      'hugo',
      '迁移',
      '移到',
      'vercel',
    ])
    assert.deepEqual(tokens('猫'), ['猫'])
  })

  it('fuses two rankings by reciprocal rank', () => {
    const fused = rrf([
      [3, 1, 2],
      [1, 2, 4],
    ]).map(([id]) => id)
    // 1 is second and first, 3 only first, 2 third and second, 4 only third
    assert.deepEqual(fused, [1, 2, 3, 4])
  })

  it('locates a subject by its name, in Chinese or English, and nothing else', () => {
    const rec = (no: number) => records.find(r => r.no === no)
    for (const q of [
      '定位 捏捏',
      'where is nienie',
      'locate 捏捏',
      '捏捏在哪？',
    ]) {
      const l = locateIn(entities, q, rec)
      assert.equal(l?.key, 'nienie', q)
      assert.equal(l?.sightings, 2)
      assert.equal(l?.photos[0].src, images[0].src)
      assert.deepEqual(l?.photos[0].box, [57, 0, 966, 995])
      assert.deepEqual(l?.records.map(r => r.no), [2, 1])
    }
    assert.equal(locateIn(entities, 'hello', rec), null)
    assert.equal(createMemory(fixture()).locate('hello'), null)
    // search lets a name lead only when it is all that was asked
    assert.equal(asked(entities.entities, 'locate 捏捏')?.key, 'nienie')
    assert.equal(asked(entities.entities, 'Nienie?')?.key, 'nienie')
    assert.equal(asked(entities.entities, 'how did 捏捏 get sick'), null)
  })

  it('keeps the int8 dot product within 1% of the float one', () => {
    const q = [
      0.3,
      0.5,
      0.2,
      -0.1,
      0.2,
      0.4,
      0.1,
      0.2,
    ]
    const { bin, vec } = fixture()
    floats.forEach((v, i) => {
      const exact = v.reduce((s, x, j) => s + x * q[j], 0)
      const approx = dot8(q, bin!, i * 8, vec.scales[i])
      assert.ok(Math.abs(approx - exact) <= 0.01 * Math.abs(exact) + 1e-3, `${i}: ${approx} vs ${exact}`)
    })
  })

  it('leaves a blocklisted term out of the index', () => {
    // the work section is long enough to be a chunk of its own; a short one runs on into the next and goes with it
    const work = 'I started at Acme Corp this week. The office is near the river and the team is small. '.repeat(3)
    const md = `---\ntitle: test\ndate: 2024-01-01\n---\n\n## Work\n\n${work}\n\n## Cats\n\n捏捏 slept all day.\n\n![nienie](https://image.pseudoyu.com/images/nienie.jpg)\n`
    const { chunks: out, imgs } = chunkRecord(md, {
      no: 9,
      path: '/posts/test',
      title: 'test',
      date: '2024-01-01',
    }, ['acme'])
    assert.ok(out.length >= 1)
    assert.ok(out.every(c => !/acme/i.test(c.text)))
    assert.ok(out.some(c => c.text.includes('捏捏')))
    assert.equal(imgs[0].path, '/posts/test#cats')
    assert.equal(chunkRecord(md, {
      no: 9,
      path: '/posts/test',
      title: 'test',
      date: '2024-01-01',
    }, []).chunks.length, out.length + 1)
  })

  it('answers from BM25 alone without a key or a vector', async () => {
    const saved = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY
    try {
      const hits = await createMemory(fixture()).search('Hugo 迁移')
      assert.equal(hits[0]?.path, '/posts/hugo#迁移')
      const failing = await createMemory(fixture(), async () => null).search('饭饭')
      assert.ok(failing.length)
    }
    finally {
      if (saved)
        process.env.GEMINI_API_KEY = saved
    }
  })

  it('fuses in the vector and puts a subject asked for by name first', async () => {
    const mem = createMemory(fixture(), async () => floats[3])
    const cat = await mem.search('猫')
    assert.equal(cat[0].type, 'image')
    assert.equal(cat[0].title, '捏捏与饭饭')
    const named = await mem.search('捏捏', {
      kinds: ['image'],
    })
    assert.deepEqual(named[0].boxes?.[0].box, [57, 0, 966, 995])
  })
})
