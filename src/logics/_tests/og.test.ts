import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { excerpt, ogFile, routeOf, weekOf } from '../og.js'

describe('excerpt', () => {
  it('takes the first paragraph of prose, past the headings and the cover', () => {
    const md = '## 前言\n\n![weekly_review_109](https://image.pseudoyu.com/images/weekly_review_109.png)\n\n本篇是对 `2026-05-04` 到 `2026-05-19` 这两周生活的记录与思考。\n\n## Be a whole person\n'
    assert.equal(excerpt(md), '本篇是对 2026-05-04 到 2026-05-19 这两周生活的记录与思考。')
  })
  it('keeps a link\'s words and drops its address, and the emphasis marks', () => {
    assert.equal(excerpt('I use [RSSHub](https://github.com/DIYgod/RSSHub) **every** day.'), 'I use RSSHub every day.')
  })
  it('skips lists, quotes, tables, html and code', () => {
    const md = '- a list\n\n> a quote\n\n| a | b |\n\n<Tweet id="1" />\n\n```go\nfunc main() {}\n```\n\nThe first real words.'
    assert.equal(excerpt(md), 'The first real words.')
  })
  it('joins a paragraph\'s lines', () => {
    assert.equal(excerpt('one line\nand the next'), 'one line and the next')
  })
  it('cuts a long paragraph at a sentence end inside the limit, else with an ellipsis', () => {
    const long = `${'这是一句话。'.repeat(30)}`
    const cut = excerpt(long, 40)
    assert.ok([...cut].length <= 40)
    assert.ok(cut.endsWith('。'))
    const words = excerpt('word '.repeat(60), 40)
    assert.ok([...words].length <= 40)
    assert.ok(words.endsWith('…'))
  })
  it('says nothing when there is no prose', () => {
    assert.equal(excerpt('## only a heading\n\n![x](y)'), '')
  })
})

describe('weekOf', () => {
  it('counts the week of the year in Tokyo, one to fifty-three', () => {
    assert.equal(weekOf('2026-01-01'), 1)
    assert.equal(weekOf('2026-01-07'), 1)
    assert.equal(weekOf('2026-01-08'), 2)
    assert.equal(weekOf('2026-05-19'), 20)
    assert.equal(weekOf('2024-12-31'), 53)
  })
})

describe('routeOf', () => {
  it('is the page\'s path on the site', () => {
    assert.equal(routeOf('pages/index.md'), '/')
    assert.equal(routeOf('pages/posts/index.md'), '/posts')
    assert.equal(routeOf('pages/posts/weekly_review_109.md'), '/posts/weekly_review_109')
    assert.equal(routeOf('/abs/repo/pages/zh/2021/08/20/blockchain_paper_cnfs.md'), '/zh/2021/08/20/blockchain_paper_cnfs')
    assert.equal(routeOf('pages/daily/[id].md'), '/daily/[id]')
    assert.equal(routeOf('pages/[...404].md'), '/[...404]')
  })
})

describe('ogFile', () => {
  const card = { kind: 'section', name: 'Photos' } as const
  it('names the picture after its page and what is drawn on it', () => {
    const a = ogFile('/photos', card, 'v1')
    assert.match(a, /^\/og\/photos-[0-9a-f]{8}\.png$/)
    assert.equal(ogFile('/photos', { ...card }, 'v1'), a)
  })
  it('gets a new name when the card or the drawing changes, so a chat app fetches it again', () => {
    const a = ogFile('/photos', card, 'v1')
    assert.notEqual(ogFile('/photos', { ...card, name: 'Prints' }, 'v1'), a)
    assert.notEqual(ogFile('/photos', card, 'v2'), a)
  })
  it('flattens a deep path and names home and the lost page plainly', () => {
    assert.match(ogFile('/zh/2021/08/20/blockchain_paper_cnfs', card, 'v1'), /^\/og\/zh-2021-08-20-blockchain_paper_cnfs-[0-9a-f]{8}\.png$/)
    assert.match(ogFile('/', card, 'v1'), /^\/og\/home-[0-9a-f]{8}\.png$/)
    assert.match(ogFile('/[...404]', card, 'v1'), /^\/og\/404-[0-9a-f]{8}\.png$/)
    assert.match(ogFile('/daily/[id]', card, 'v1'), /^\/og\/daily-id-[0-9a-f]{8}\.png$/)
  })
})
