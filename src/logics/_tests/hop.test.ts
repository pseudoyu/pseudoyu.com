import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { feedOf, timecode } from '../watch.js'

describe('the cut between pages', () => {
  const records = [
    { path: '/posts/weekly_review_108', no: 207 },
    { path: '/notes/x', no: 12 },
  ]
  // machine.ts's pages, in its order
  const pages = [
    ['Blog', '/posts'],
    ['Notes', '/notes'],
    ['Talks', '/talks'],
    ['Daily', '/daily'],
    ['Projects', '/projects'],
    ['Media', '/media'],
    ['Photos', '/photos'],
  ] as const

  it('names the feed by section and record', () => {
    assert.deepEqual(feedOf('/posts/weekly_review_108/', records, pages), { cam: 'CAM 01·207', subject: 'R-207' })
    assert.deepEqual(feedOf('/notes/x', records, pages), { cam: 'CAM 02·012', subject: 'R-012' })
    assert.deepEqual(feedOf('/', records, pages), { cam: 'CAM 00', subject: 'HOME' })
    assert.deepEqual(feedOf('/photos', records, pages), { cam: 'CAM 07', subject: 'PHOTOS' })
    assert.deepEqual(feedOf('/nowhere', records, pages), { cam: 'CAM ——', subject: 'NO RECORD' })
  })

  it('stamps Tokyo time with frames', () => {
    assert.equal(timecode(Date.UTC(2026, 11, 6, 2, 15, 54, 500)), '2026-12-06 11:15:54:15')
  })
})
