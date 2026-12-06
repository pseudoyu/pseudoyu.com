import assert from 'node:assert/strict'
// The blog has no test framework; Node's built-in runner keeps it that way
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { coordOf, phaseOf, replayOf, skyOf, sunAt, sunTimes, timeFor, weatherOf } from '../sky.js'

function min(hm: string) {
  const [h, m] = hm.split(':').map(Number)
  return h * 60 + m
}
function near(got: string, want: string, by = 3) {
  return assert.ok(Math.abs(min(got) - min(want)) <= by, `${got} is more than ${by} min from ${want}`)
}

describe('sunTimes', () => {
  // NAOJ, Tokyo
  it('matches the almanac at the June solstice', () => {
    const t = sunTimes(new Date('2026-06-21T12:00:00+09:00'))
    near(t.sunrise, '04:25')
    near(t.sunset, '19:00')
  })
  it('matches the almanac at the December solstice', () => {
    const t = sunTimes(new Date('2026-12-21T12:00:00+09:00'))
    near(t.sunrise, '06:47')
    near(t.sunset, '16:32')
  })
  it('takes the day it is in Tokyo, not where the clock is', () => {
    // 23:30 on the 20th in New York is already the 21st in Tokyo
    const t = sunTimes(new Date('2026-12-20T23:30:00-05:00'))
    near(t.sunrise, '06:47')
  })
})

describe('phaseOf', () => {
  it('splits the sky at -6, 0 and 6 degrees', () => {
    assert.equal(phaseOf(-6.01, true), 'night')
    assert.equal(phaseOf(-6, true), 'dawn')
    assert.equal(phaseOf(-0.01, true), 'dawn')
    assert.equal(phaseOf(-6, false), 'dusk')
    assert.equal(phaseOf(-0.01, false), 'dusk')
    assert.equal(phaseOf(0, false), 'golden')
    assert.equal(phaseOf(5.99, false), 'golden')
    assert.equal(phaseOf(6, false), 'day')
    assert.equal(phaseOf(0, true), 'day')
    assert.equal(phaseOf(5, true), 'day')
  })
  it('is dark below civil twilight only', () => {
    assert.equal(skyOf(new Date('2026-12-06T16:45:00+09:00')).dark, false)
    assert.equal(skyOf(new Date('2026-12-06T17:10:00+09:00')).dark, true)
    assert.equal(skyOf(new Date('2026-12-06T16:00:00+09:00')).phase, 'golden')
    assert.equal(skyOf(new Date('2026-12-06T06:20:00+09:00')).phase, 'dawn')
  })
  it('puts the noon sun in the south', () => {
    const s = sunAt(new Date('2026-06-21T11:43:00+09:00'))
    assert.ok(Math.abs(s.azimuth - 180) < 5)
    assert.ok(s.elevation > 77 && s.elevation < 78.5)
  })
})

describe('timeFor', () => {
  const now = new Date('2026-12-06T13:05:00+09:00')
  it('maps each choice to its time in Tokyo', () => {
    assert.equal(+timeFor('live', '08:00', now), +now)
    assert.equal(+timeFor('paper', '08:00', now), +new Date('2026-12-06T15:30:00+09:00'))
    assert.equal(+timeFor('screen', '08:00', now), +new Date('2026-12-06T22:00:00+09:00'))
    assert.equal(+timeFor('at', '08:15', now), +new Date('2026-12-06T08:15:00+09:00'))
  })
  it('gives Paper light and Screen dark on any day', () => {
    for (const d of ['2026-06-21', '2026-12-21', '2026-03-20']) {
      const at = new Date(`${d}T12:00:00+09:00`)
      assert.equal(skyOf(timeFor('paper', '', at)).dark, false)
      assert.equal(skyOf(timeFor('screen', '', at)).dark, true)
    }
  })
  it('gives a visitor anywhere Tokyo\'s sky', () => {
    // noon in New York is 02:00 in Tokyo: night, whatever TZ this runs in
    const s = skyOf(timeFor('live', '', new Date('2026-12-06T12:00:00-05:00')))
    assert.equal(s.jst, '02:00')
    assert.equal(s.phase, 'night')
    assert.equal(s.dark, true)
    // a pinned look is Tokyo's date too: 21:00 in New York is already the next day there
    assert.equal(+timeFor('paper', '', new Date('2026-12-06T21:00:00-05:00')), +new Date('2026-12-07T15:30:00+09:00'))
  })
})

describe('weatherOf', () => {
  it('shows nothing when the weather is not known', () => {
    assert.deepEqual(weatherOf(null, 40), { kind: '', word: '' })
  })
  it('reads rain, drizzle, storms and snow off the WMO code', () => {
    assert.deepEqual(weatherOf(63), { kind: 'rain', word: 'RAIN' })
    assert.deepEqual(weatherOf(81), { kind: 'rain', word: 'RAIN' })
    assert.deepEqual(weatherOf(53), { kind: 'rain', word: 'DRIZZLE' })
    assert.deepEqual(weatherOf(96), { kind: 'rain', word: 'STORM' })
    assert.deepEqual(weatherOf(73), { kind: 'snow', word: 'SNOW' })
    assert.deepEqual(weatherOf(86), { kind: 'snow', word: 'SNOW' })
    assert.deepEqual(weatherOf(45, 100), { kind: '', word: 'FOG' })
  })
  it('gives the cloud cover when there is one, the code\'s word when not', () => {
    assert.equal(weatherOf(2, 41.6).word, 'CLOUD 42%')
    assert.equal(weatherOf(0, 4).word, 'CLEAR')
    assert.equal(weatherOf(3, 140).word, 'CLOUD 100%')
    assert.equal(weatherOf(3).word, 'OVERCAST')
  })
})

describe('coordOf', () => {
  it('writes degrees with their hemisphere', () => {
    assert.equal(coordOf(35.7125, 139.795), '35.7125N 139.7950E')
    assert.equal(coordOf(-33.86, -70.6, 2), '33.86S 70.60W')
  })
})

describe('replayOf', () => {
  it('says a pinned or picked look is a replay, and live is not', () => {
    assert.equal(replayOf('live', '11:15'), '')
    assert.equal(replayOf('screen', '22:00'), 'REPLAY 22:00')
    assert.equal(replayOf('paper', '15:30'), 'REPLAY 15:30')
    assert.equal(replayOf('at', '05:45'), 'REPLAY 05:45')
  })
})
