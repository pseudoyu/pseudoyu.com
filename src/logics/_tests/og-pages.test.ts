import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { ogMeta, ogPages } from '../../../scripts/og/pages.js'
import { fitTitle, TITLE_SIZES } from '../../../scripts/og/render.js'

const pages = ogPages()
const at = (route: string) => pages.find(p => p.route === route)!

describe('ogPages', () => {
  it('gives every post, section, home and the lost page a card of its own', () => {
    const posts = pages.filter(p => p.card.kind === 'post')
    assert.ok(posts.length > 200)
    for (const route of [
      '/',
      '/posts',
      '/notes',
      '/talks',
      '/daily',
      '/photos',
      '/projects',
      '/media',
      '/friends',
      '/house',
      '/chat',
      '/[...404]',
    ])
      assert.ok(at(route), route)
    const images = pages.filter(p => p.route !== '/daily/[id]').map(p => p.image)
    assert.equal(new Set(images).size, images.length)
  })
  it('numbers the posts as the CRT does, oldest R-001, and dates them in Tokyo', () => {
    const p = at('/posts/weekly_review_109')
    assert.deepEqual(p.card, {
      kind: 'post',
      title: '周报 #109 - Be a whole person',
      no: 208,
      date: '2026-05-19',
      type: 'blog',
      lang: 'zh',
      length: '8min',
    })
  })
  it('describes a post by its first words, as none has a description', () => {
    assert.equal(at('/posts/weekly_review_109').description, '本篇是对 2026-05-04 到 2026-05-19 这两周生活的记录与思考。')
  })
  it('gives a daily post\'s shell the feed\'s preview', () => {
    assert.equal(at('/daily/[id]').image, at('/daily').image)
  })
  it('says who pseudoyu is now, nowhere the old portfolio', () => {
    assert.match(at('/').description, /indie developer & AI enthusiast/i)
    for (const p of pages)
      assert.doesNotMatch(p.description, /portfolio|web3 enthusiast/i)
  })
})

describe('ogMeta', () => {
  it('names the site, the page\'s address and its picture, absolute', () => {
    const { meta, link } = ogMeta(at('/photos'), 'Photos - pseudoyu')
    const get = (k: string) => meta.find(m => m.property === k || m.name === k)?.content
    assert.equal(get('og:site_name'), 'pseudoyu')
    assert.equal(get('og:url'), 'https://www.pseudoyu.com/photos')
    assert.match(get('og:image')!, /^https:\/\/www\.pseudoyu\.com\/og\/photos-[0-9a-f]{8}\.png$/)
    assert.equal(get('twitter:card'), 'summary_large_image')
    assert.deepEqual(link, [
      { rel: 'canonical', href: 'https://www.pseudoyu.com/photos' },
    ])
  })
  it('gives no address to the pages that stand for others: the lost page and a daily post\'s shell', () => {
    for (const route of ['/[...404]', '/daily/[id]']) {
      const { meta, link } = ogMeta(at(route), 't')
      assert.equal(meta.find(m => m.property === 'og:url'), undefined)
      assert.deepEqual(link, [])
    }
  })
  it('marks a post an article, with its time', () => {
    const { meta } = ogMeta(at('/posts/weekly_review_109'), 't')
    assert.ok(meta.some(m => m.property === 'og:type' && m.content === 'article'))
    assert.ok(meta.some(m => m.property === 'article:published_time' && m.content.startsWith('2026-05-19')))
  })
})

describe('fitTitle', () => {
  it('sets a short title at the largest size', async () => {
    assert.deepEqual(await fitTitle('MySQL 基础与实践'), { size: TITLE_SIZES[0][0], lines: 1 })
  })
  it('fits every title, Latin and Chinese, in the lines its size allows: two at the largest, three below', async () => {
    for (const p of pages.filter(p => p.card.kind === 'post')) {
      const { title } = p.card as { title: string }
      const { size, lines } = await fitTitle(title)
      const most = TITLE_SIZES.find(([s]) => s === size)![1]
      assert.ok(lines <= most, `${title}: ${lines} lines at ${size}px`)
    }
  })
})
