import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { caseNext, cutUp, dateIn, eggCmd, hear, HEARD_MAX, heardToday, isOwnNumber, KONAMI_TOUCH, listenFeeds, machineDate, nextIntercept, REPO, sameHour, sourceOf, swipeOf, touchKey, untilWipe } from '../eggs-more.js'

function rec(no: number, date: string, title = `t${no}`) {
  return {
    no,
    date: `${date}T09:00:00+09:00`,
    title,
    path: `/posts/p${no}`,
  }
}
// newest first, as machineRecords lists them
const RECORDS = [
  rec(4, '2025-05-01', 'Look back at the year'),
  rec(3, '2024-03-01', 'A person I met'),
  rec(2, '2022-01-01', 'Look for 浅草 photos'),
  rec(1, '2020-04-05', 'Hello world'),
]

describe('the anomalies added in the polish round', () => {
  it('splices a sentence out of the titles, the newest record for each word, none twice', () => {
    const cut = cutUp('look, look for a PERSON', RECORDS)
    assert.deepEqual(cut.map(c => [c.w, c.r?.no]), [
      ['LOOK', 4],
      ['LOOK', 2],
      ['FOR', 2],
      ['A', 3],
      ['PERSON', 3],
    ])
    // a word in no title is a gap; whole words only ("worl" is not in "world")
    assert.deepEqual(cutUp('hello worl', RECORDS).map(c => c.r?.no), [1, undefined])
    // Han characters are matched as they are written
    assert.equal(cutUp('浅草', RECORDS)[0].r?.no, 2)
    assert.equal(cutUp('a b c d e f g h i j', RECORDS).length, 8)
  })

  it('knows the terminal lines it answers, and nothing else', () => {
    assert.equal(eggCmd('say hello world'), 'say')
    assert.equal(eggCmd('say'), 'say')
    assert.equal(eggCmd('number'), 'number')
    assert.equal(eggCmd('next number'), 'number')
    assert.equal(eggCmd('finch'), 'alias')
    assert.equal(eggCmd('harold finch'), 'alias')
    assert.equal(eggCmd('shutdown -h now'), 'off')
    assert.equal(eggCmd('rm -rf /'), 'off')
    assert.equal(eggCmd('kill -9 1'), 'off')
    assert.equal(eggCmd('sayonara'), undefined)
    assert.equal(eggCmd('numbers about rsshub'), undefined)
    assert.equal(eggCmd('what should I read?'), undefined)
  })

  it('counts down to the midnight wipe in Tokyo', () => {
    assert.equal(untilWipe('2026-12-07T02:43:10+09:00'), '21:16')
    assert.equal(untilWipe('2026-12-07T23:59:30+09:00'), '00:00')
    assert.equal(untilWipe('2026-12-07T00:00:00+09:00'), '24:00')
  })

  it('sees a pattern of life: the hour of first contact, on another day', () => {
    // first seen 12-07 at 14:00 JST
    assert.equal(sameHour('000-14-1207', '2026-12-09T14:05:00+09:00'), true)
    assert.equal(sameHour('000-14-1207', '2026-12-07T14:05:00+09:00'), false)
    assert.equal(sameHour('000-14-1207', '2026-12-09T15:05:00+09:00'), false)
    assert.equal(sameHour('', '2026-12-09T14:05:00+09:00'), false)
  })

  it('hands out numbers the same way for one visitor, never one already worked', () => {
    const a = caseNext('000-14-1207', 0, RECORDS, [])
    assert.ok(a)
    assert.equal(caseNext('000-14-1207', 0, RECORDS, [])?.no, a.no)
    const b = caseNext('000-14-1207', 1, RECORDS, [a.path])
    assert.notEqual(b?.path, a.path)
    assert.equal(caseNext('000-14-1207', 2, RECORDS, RECORDS.map(r => r.path)), undefined)
  })

  it('knows the visitor\'s own number in an address, dashed or not', () => {
    assert.equal(isOwnNumber('/000-14-1207', '000-14-1207'), true)
    assert.equal(isOwnNumber('/000141207/', '000-14-1207'), true)
    assert.equal(isOwnNumber('/000-14-1208', '000-14-1207'), false)
    assert.equal(isOwnNumber('/1207', '000-14-1207'), false)
    assert.equal(isOwnNumber('/posts/000-14-1207', '000-14-1207'), false)
    assert.equal(isOwnNumber('/000-14-1207', ''), false)
  })

  it('reads swipes and taps as the old code\'s keys', () => {
    assert.equal(swipeOf(0, -120, 200), 'ArrowUp')
    assert.equal(swipeOf(0, 90, 200), 'ArrowDown')
    assert.equal(swipeOf(-80, 10, 200), 'ArrowLeft')
    assert.equal(swipeOf(80, -10, 200), 'ArrowRight')
    assert.equal(swipeOf(3, 4, 120), 'tap')
    // a slow drag, a diagonal and a long press are none of them
    assert.equal(swipeOf(0, -120, 1500), undefined)
    assert.equal(swipeOf(80, 80, 200), undefined)
    assert.equal(swipeOf(2, 2, 900), undefined)
    // the two taps after the arrows are B, then A
    const keys: string[] = []
    for (const k of [
      'ArrowUp',
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowLeft',
      'ArrowRight',
      'tap',
      'tap',
    ])
      keys.push(touchKey(k, keys[keys.length - 1]))
    assert.deepEqual(keys, KONAMI_TOUCH)
  })

  it('dates a date the Machine\'s way, from R-001', () => {
    assert.equal(machineDate('2020-04-05', '2020-04-05'), 'DAY 0')
    assert.equal(machineDate('2026-12-07', '2020-04-05'), 'DAY 2,437')
    assert.equal(machineDate('2019-01-01', '2020-04-05'), 'BEFORE DAY 0')
    assert.equal(dateIn({ datetime: '2024-03-01T10:00:00+09:00' }, RECORDS), '2024-03-01')
    assert.equal(dateIn({ text: '2022-01-01 09:00 · #12' }, RECORDS), '2022-01-01')
    // a list that prints only the month and day: the record its row links to
    assert.equal(dateIn({ text: '03-01', href: '/posts/p3/' }, RECORDS), '2024-03-01')
    assert.equal(dateIn({ text: '03-01' }, RECORDS), undefined)
  })

  it('sees the same visitor on two feeds at once, and one feed alone as one', async () => {
    const seen: string[] = []
    const one = listenFeeds(new BroadcastChannel('t-feeds'), '/', p => seen.push(`a:${p}`))
    await new Promise(r => setTimeout(r, 30))
    assert.equal(seen.length, 0)
    const two = listenFeeds(new BroadcastChannel('t-feeds'), '/posts', p => seen.push(`b:${p}`))
    await new Promise(r => setTimeout(r, 50))
    one()
    two()
    assert.deepEqual(seen.sort(), ['a:/posts', 'b:/'])
  })
})

describe('the terminal hears what is typed, until the Tokyo midnight (ryOS keeps its terminal history; the Machine forgets)', () => {
  const at = (t: string) => new Date(t)
  it('keeps the day\'s lines newest first, each once, with their Tokyo time', () => {
    let log = hear(undefined, 'ls', at('2026-12-08T01:00:00Z'))
    log = hear(log, 'whoami', at('2026-12-08T01:05:00Z'))
    log = hear(log, 'ls', at('2026-12-08T01:09:00Z'))
    assert.deepEqual(heardToday(log, at('2026-12-08T02:00:00Z')), [
      ['10:09', 'ls'],
      ['10:05', 'whoami'],
    ])
  })
  it('forgets all of it at midnight in Tokyo, even while the visitor was away', () => {
    const log = hear(undefined, 'ls', at('2026-12-08T14:59:00Z'))
    assert.equal(heardToday(log, at('2026-12-08T14:59:30Z')).length, 1)
    assert.deepEqual(heardToday(log, at('2026-12-08T15:00:00Z')), [])
  })
  it('remembers how many lines the midnight took, for the next day', () => {
    let log = hear(hear(undefined, 'ls', at('2026-12-08T10:00:00Z')), 'cd posts', at('2026-12-08T10:01:00Z'))
    log = hear(log, 'history', at('2026-12-08T16:00:00Z'))
    assert.equal(log.lost, 2)
    assert.equal(hear(log, 'ls', at('2026-12-08T16:01:00Z')).lost, 2)
    assert.equal(hear(undefined, 'ls', at('2026-12-08T16:01:00Z')).lost, 0)
  })
  it('keeps no blank line, and fifty at most', () => {
    let log = hear(undefined, '  ', at('2026-12-08T01:00:00Z'))
    assert.deepEqual(log.lines, [])
    for (let i = 0; i < 60; i++) log = hear(log, `cat ${i}`, at('2026-12-08T01:00:00Z'))
    assert.equal(log.lines.length, HEARD_MAX)
    assert.equal(log.lines[0][1], 'cat 59')
  })
  it('history, an editor and its quit are terminal commands', () => {
    assert.equal(eggCmd('history'), 'history')
    assert.equal(eggCmd('vim hello'), 'vim')
    assert.equal(eggCmd('vi'), 'vim')
    assert.equal(eggCmd('nano weekly'), 'vim')
    assert.equal(eggCmd(':q!'), 'quit')
    assert.equal(eggCmd('video'), undefined)
  })
})

describe('a record\'s source', () => {
  it('is its markdown in the site\'s public repo', () => {
    assert.equal(sourceOf('/posts/weekly_review_100'), `${REPO}/blob/main/pages/posts/weekly_review_100.md`)
    assert.equal(sourceOf('/zh/2024/02/29/weekly_review_20240229/'), `${REPO}/blob/main/pages/zh/2024/02/29/weekly_review_20240229.md`)
  })
})

describe('channel 2 predicts the next intercept from the hours the feed speaks in', () => {
  const now = new Date('2026-12-08T03:00:00Z') // 12:00 in Tokyo
  const posts = [
    '2026-12-07T13:10:00Z',
    '2026-12-06T13:40:00Z',
    '2026-12-05T13:05:00Z',
    '2026-12-04T02:00:00Z',
    '2026-12-08T00:46:00Z',
  ]
  it('names the commonest Tokyo hour, its share as a percentage, and how long since the last one', () => {
    assert.deepEqual(nextIntercept(posts, now), {
      from: '22:00',
      to: '23:00',
      p: 60,
      ago: '2H 14M',
    })
  })
  it('says nothing from fewer than five', () => {
    assert.equal(nextIntercept(posts.slice(0, 4), now), null)
  })
  it('counts days past two', () => {
    assert.equal(nextIntercept(posts, new Date('2026-12-11T03:00:00Z'))?.ago, '3D')
  })
})
