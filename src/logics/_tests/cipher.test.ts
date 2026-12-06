import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { cipherOf, PHRASES, recordDocs } from '../../../scripts/machine-data.js'
import { clearOf, decode, encode, paragraphsOf, phraseHash, wordsOf } from '../cipher.js'

describe('the book cipher', () => {
  const docs = recordDocs()

  it('numbers the records as the site does: 1 the oldest, one number each', () => {
    const nos = docs.map(d => d.no).sort((a, b) => a - b)
    assert.deepEqual(nos, Array.from({ length: docs.length }, (_, i) => i + 1))
    const oldest = docs.find(d => d.no === 1)!
    assert.ok(docs.every(d => +new Date(d.date) >= +new Date(oldest.date)))
  })

  it('finds a phrase in the real posts, and its triples decode back to it', () => {
    const c = cipherOf(docs)
    assert.ok(c, `none of ${PHRASES.join(', ')} fits the posts`)
    assert.equal(c.triples.length, 3)
    assert.equal(decode(docs, c.triples), c.phrase)
    assert.equal(phraseHash(` ${c.phrase.toUpperCase()}. `), phraseHash(c.phrase))
    // countable by eye
    for (const t of c.triples)
      assert.ok(t.p <= 12 && t.w <= 30, JSON.stringify(t))
  })

  it('counts paragraphs as a reader does: headings, pictures, lists, quotes and code are not paragraphs', () => {
    const md = [
      '# Title',
      'First words here.',
      '```js\nconst x = 1\n\nconst y = 2\n```',
      '- a list',
      '> a quote',
      'Second, with [a link](https://x.y) and **bold**.',
      '![a picture](x.png)',
      'Third, below the picture, with a link.',
    ].join('\n\n')
    const ps = paragraphsOf(md)
    assert.equal(ps.length, 3)
    // the picture prints a "FIG 01" a reader could count: nothing below it is used
    assert.equal(clearOf(md), 2)
    assert.deepEqual(wordsOf(ps[1]), [
      'second',
      'with',
      'a',
      'link',
      'and',
      'bold',
    ])
    assert.deepEqual(encode([
      { no: 7, body: md },
    ], ['a link bold'])?.triples, [
      { r: 7, p: 2, w: 3 },
      { r: 7, p: 2, w: 4 },
      { r: 7, p: 2, w: 6 },
    ])
  })
})
