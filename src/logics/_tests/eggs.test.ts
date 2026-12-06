import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { asakusaDay, band, classify, countWords, deviceOf, finishAt, midWord, morse, onThisDay, typedWord, uptime, zoneLine } from '../eggs.js'

function rec(no: number, date: string) {
  return {
    no,
    date: `${date}T09:00:00+09:00`,
    title: `t${no}`,
    path: `/p/${no}`,
  }
}

describe('the hidden interactions', () => {
  it('finds the latest earlier year on this day, and none on another day', () => {
    const records = [
      rec(1, '2019-12-06'),
      rec(2, '2021-12-06'),
      rec(3, '2026-12-06'),
      rec(4, '2021-12-07'),
    ]
    assert.equal(onThisDay(records, '2026-12-06')?.no, 2)
    assert.equal(onThisDay(records, '2026-12-08'), undefined)
  })

  it('counts uptime from the first record and knows its anniversary', () => {
    const records = [
      rec(2, '2021-01-01'),
      rec(1, '2020-12-06'),
    ]
    assert.deepEqual({
      ...uptime(records, '2026-12-06'),
      first: undefined,
    }, { days: 2191, years: 6, first: undefined })
    assert.equal(uptime(records, '2026-12-07').years, 0)
    assert.deepEqual(uptime([], '2026-12-06'), { days: 0, years: 0 })
  })

  it('blinks a number in Morse: dots one unit, dashes three, gaps between', () => {
    const steps = morse('12', 100)
    // 1 is .---- and 2 is ..---: 5 signals, 4 gaps, a digit gap, then the same again
    assert.equal(steps.length, 9 + 1 + 9)
    assert.deepEqual(steps.slice(0, 3), [
      [true, 100],
      [false, 100],
      [true, 300],
    ])
    assert.deepEqual(steps[9], [false, 300])
    assert.deepEqual(morse('·4a'), morse('4'))
  })

  it('reads typed words, and holds single-key shortcuts only inside one', () => {
    assert.equal(typedWord('xxADMIN'), 'admin')
    assert.equal(typedWord('ice-9'), 'ice-9')
    assert.equal(typedWord('adm'), undefined)
    assert.ok(midWord('adm'))
    assert.ok(!midWord('m'))
    assert.ok(!midWord('g'))
  })

  it('lowers the finish chance only by what is left to read', () => {
    assert.equal(finishAt(0.25, 0), 0.25)
    assert.equal(finishAt(0.25, 0.5), 0.5)
    assert.equal(finishAt(0.25, 1), 1)
    assert.equal(finishAt(0.25, 2), 1)
  })

  it('finds Asakusa\'s days by their public rule', () => {
    // Sanja Matsuri 2024 ran 05-17 to 05-19, 2025 05-16 to 05-18; the fireworks were on 2024-07-27 and 2025-07-26
    assert.deepEqual([
      '2024-05-16',
      '2024-05-17',
      '2024-05-19',
      '2024-05-20',
    ].map(asakusaDay), [undefined, 'sanja', 'sanja', undefined])
    assert.deepEqual(['2025-05-15', '2025-05-16', '2025-05-18'].map(asakusaDay), [undefined, 'sanja', 'sanja'])
    assert.deepEqual([
      '2024-07-27',
      '2025-07-26',
      '2025-07-27',
      '2026-07-25',
    ].map(asakusaDay), [
      'fireworks',
      'fireworks',
      undefined,
      'fireworks',
    ])
    assert.equal(asakusaDay('2027-01-01'), 'new-year')
    assert.equal(asakusaDay('2026-12-06'), undefined)
  })

  it('says how far a clock is from Tokyo\'s, and names a device without its version', () => {
    assert.equal(zoneLine(-540), 'ON THE ADMIN\'S TIME')
    assert.equal(zoneLine(-480), 'YOU ARE 1 HOUR BEHIND THE ADMIN')
    assert.equal(zoneLine(300), 'YOU ARE 14 HOURS BEHIND THE ADMIN')
    assert.equal(zoneLine(-570), 'YOU ARE 0.5 HOURS AHEAD OF THE ADMIN')
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
    assert.equal(deviceOf(mac), 'MACOS · CHROME')
    assert.equal(deviceOf(`${mac} Edg/131.0`), 'MACOS · EDGE')
    assert.equal(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'), 'IOS · SAFARI')
    assert.equal(deviceOf('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'), 'LINUX · FIREFOX')
  })

  it('knows the layout bands and what a thing on the page is', () => {
    assert.deepEqual([390, 720, 1099, 1100, 1440, 1920].map(band), [0, 1, 1, 2, 3, 3])
    assert.equal(classify({ tag: 'A', href: 'https://x.y/' }, 'https://pseudoyu.com'), 'LINK · OUTSIDE CONTACT')
    assert.equal(classify({ tag: 'a', href: '/posts' }, 'https://pseudoyu.com'), 'LINK · ASSOCIATE')
    assert.equal(classify({ tag: 'pre', lines: 1 }), 'CODE · 1 LINE · NON-THREAT')
    assert.equal(classify({ tag: 'p', words: 82 }), 'PARAGRAPH · 82 WORDS · NON-THREAT')
    assert.equal(classify({ tag: 'div' }), undefined)
    assert.equal(countWords('I read 三本书 today.'), 6)
  })
})
