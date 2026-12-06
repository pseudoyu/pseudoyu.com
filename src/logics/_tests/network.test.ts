import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { layout, network, topicsOf } from '../network.js'

const recs = [
  ['周报 #1 - 生活', '2024-01-01'],
  ['周报 #2', '2024-01-08'],
  ['周报 #3', '2024-01-15'],
  ['周报 #4', '2024-01-22'],
  ['[译] Go sync.Once 的妙用', '2024-01-10'],
  ['Go 错误处理总结与实践', '2024-02-10'],
  ['A Look at Tik-Tok', '2024-03-01'],
].map(([title, date], i) => ({
  path: `/posts/${i}`,
  title,
  date,
  no: i + 1,
}))

describe('network', () => {
  it('reads topics off the title', () => {
    assert.deepEqual(topicsOf('周报 #1 - 生活'), ['WEEKLY', 'LIFE'])
    assert.deepEqual(topicsOf('Puma Goes Omni Case Study'), ['COURSE'])
  })
  it('links only records that share a topic, each to the next two in time, once', () => {
    const { nodes, links } = network(recs)
    for (const l of links)
      assert.ok(nodes[l.a].topics.some(t => nodes[l.b].topics.includes(t)))
    const ids = links.map(l => `${l.a}-${l.b}`)
    assert.equal(new Set(ids).size, ids.length)
    // four weekly reviews: 1-2, 1-3, 2-3, 2-4, 3-4; the two Go posts: one
    assert.equal(links.length, 5 + 1)
    assert.equal(nodes.find(n => n.title === 'A Look at Tik-Tok')!.deg, 0)
  })
  it('lays out the same way every time, inside the unit square', () => {
    const a = network(recs)
    const b = network(recs)
    layout(a)
    layout(b)
    assert.deepEqual(a.nodes.map(n => [n.x, n.y]), b.nodes.map(n => [n.x, n.y]))
    assert.ok(a.nodes.every(n => n.x >= -1e-9 && n.x <= 1 + 1e-9 && n.y >= -1e-9 && n.y <= 1 + 1e-9))
  })
})
