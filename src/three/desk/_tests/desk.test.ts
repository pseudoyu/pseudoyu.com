import assert from 'node:assert/strict'
// The blog has no test framework; Node's built-in runner keeps it that way
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { skyOf, sunAt, timeFor } from '../../../logics/sky.js'
import { morningOf, nearest, rewoundAt, roomSun } from '../daylight.js'
import { aim, shake, spring, stepSpring } from '../ease.js'
import { deskOrder, layoutFor, overlaps, TALL, WIDE } from '../layout.js'
import { createWatchdog, deskMode, pickTier, QUALITY } from '../quality.js'
import { HOLD_MS, offerOf, rewindAt, RUN_MS } from '../rewind.js'

describe('springs', () => {
  it('settles on its target without passing it', () => {
    const s = spring(0)
    aim(s, 1)
    let max = 0
    let steps = 0
    while (stepSpring(s, 0.12, 1 / 60) && steps < 600) {
      max = Math.max(max, s.value)
      steps++
    }
    assert.equal(s.value, 1)
    assert.ok(max <= 1, `overshot to ${max}`)
    // about 2.5 × smoothTime: 0.3 s is 18 frames; allow the tail
    assert.ok(steps < 60, `took ${steps} frames`)
  })
  it('at rest asks for no frame', () => {
    assert.equal(stepSpring(spring(0.4), 0.1, 1 / 60), false)
  })
  it('aim with now jumps', () => {
    const s = spring(0)
    aim(s, 3, true)
    assert.equal(s.value, 3)
    assert.equal(stepSpring(s, 0.1, 1 / 60), false)
  })
})

describe('the phone\'s bell', () => {
  it('a shake fades to nothing', () => {
    assert.equal(shake(0, 900), 0)
    assert.equal(shake(900, 900), 0)
    assert.ok(Math.abs(shake(850, 900)) < 0.06)
  })
})

describe('quality tiers', () => {
  it('a desktop starts high, a phone in the middle, a weak machine low', () => {
    assert.equal(pickTier({
      width: 1440,
      height: 900,
      coarse: false,
      cores: 10,
      memory: 16,
    }), 2)
    assert.equal(pickTier({
      width: 390,
      height: 844,
      coarse: true,
      cores: 6,
      memory: 6,
    }), 1)
    assert.equal(pickTier({
      width: 1440,
      height: 900,
      coarse: false,
      cores: 2,
    }), 0)
  })
  it('the dust is about 400 on a desktop, 160 on a phone, none at the bottom', () => {
    assert.equal(QUALITY[2].dust, 400)
    assert.equal(QUALITY[1].dust, 160)
    assert.equal(QUALITY[0].dust, 0)
    assert.ok(QUALITY[2].warp && !QUALITY[1].warp)
  })
  it('no WebGL, Save-Data or a weak device keep the DOM; reduced motion gets a still', () => {
    const base = {
      width: 1440,
      height: 900,
      coarse: false,
      cores: 8,
      memory: 8,
      webgl: true,
      saveData: false,
      reduced: false,
    }
    assert.equal(deskMode(base), 'live')
    assert.equal(deskMode({ ...base, webgl: false }), 'none')
    assert.equal(deskMode({ ...base, saveData: true }), 'none')
    assert.equal(deskMode({ ...base, memory: 2 }), 'none')
    assert.equal(deskMode({ ...base, reduced: true }), 'still')
  })
  it('steps down after most of 40 frames are slow, and not during the settle', () => {
    let steps = 0
    const w = createWatchdog(() => steps++)
    w.rest(0)
    for (let i = 0; i < 60; i++) w.frame(80, 0, 1000 + i)
    assert.equal(steps, 0)
    for (let i = 0; i < 40; i++) w.frame(80, 0, 2000 + i * 80)
    assert.equal(steps, 1)
    for (let i = 0; i < 80; i++) w.frame(16.7, 0, 5000 + i * 17)
    assert.equal(steps, 1)
  })
})

describe('rewind', () => {
  it('a tap is nothing, a long hold reaches the morning', () => {
    assert.equal(rewindAt(HOLD_MS - 1), 0)
    assert.equal(rewindAt(HOLD_MS + RUN_MS + 50), 1)
    let last = 0
    for (let t = 0; t < HOLD_MS + RUN_MS; t += 30) {
      const k = rewindAt(t)
      assert.ok(k >= last)
      last = k
    }
  })
  it('runs back to 08:30 in Tokyo, never forward', () => {
    const jst = (t: number) => new Date(t + 9 * 3600e3).toISOString().slice(11, 16)
    for (const hm of [
      '10:00',
      '15:30',
      '23:00',
      '02:00',
      '09:00',
    ]) {
      const t = +new Date(`2026-12-06T${hm}:00+09:00`)
      assert.equal(jst(morningOf(t)), '08:30')
      assert.ok(morningOf(t) <= t - 3600e3)
      assert.ok(t - morningOf(t) < 864e5 + 3600e3)
      assert.equal(rewoundAt(t, 0), t)
      assert.equal(rewoundAt(t, 1), morningOf(t))
    }
  })
  it('offers the last record read, else the last opened, else nothing', () => {
    const recs = [
      { path: '/posts/a' },
      { path: '/posts/b' },
      { path: '/posts/c' },
    ]
    assert.equal(offerOf(['/posts/a', '/posts/b/'], ['/posts/c'], recs)?.path, '/posts/b')
    assert.equal(offerOf([], ['/posts/c', '/gone'], recs)?.path, '/posts/c')
    assert.equal(offerOf([], [], recs), undefined)
  })
})

describe('the sky in the room', () => {
  const now = new Date('2026-12-06T03:00:00Z')
  const at = (hm: string) => {
    const { elevation, azimuth } = sunAt(timeFor('at', hm, now))
    return roomSun(elevation, azimuth)
  }
  it('at 15:30 the sun comes low through the window at the top left, so shadows fall to the right', () => {
    const s = at('15:30')
    assert.ok(s.dir[0] < -0.8, 'from the left')
    assert.ok(s.dir[1] > 0.2 && s.dir[1] < 0.45, 'low')
    assert.ok(Math.abs(s.dir[2]) < 0.2, 'neither from the front nor the back')
    assert.equal(s.lamp, 0)
    assert.equal(s.dark, 0)
  })
  it('morning is higher and paler, golden hour amber, then the moon, navy, the lamp switched on, and at night full', () => {
    const am = at('10:00')
    const pm = at('15:30')
    const gold = at('16:00')
    const dusk = at('16:45')
    const night = at('23:00')
    assert.ok(am.dir[1] > pm.dir[1], 'higher')
    assert.ok(am.color[2] > pm.color[2] && pm.color[2] > gold.color[2], 'warmer as it sinks')
    assert.ok(gold.intensity > 0 && gold.dir[1] < pm.dir[1])
    assert.ok(dusk.dark > 0.5 && dusk.lamp === 0, 'blue hour, the lamp still off')
    // on with the page's night (sky.ts: below -6°), off with its day
    assert.equal(roomSun(-5.9, 230).lamp, 0)
    assert.equal(roomSun(-6.1, 230).lamp, 1)
    assert.ok(dusk.intensity > 0 && dusk.color[2] > dusk.color[0], 'moonlight')
    assert.equal(night.dark, 1)
    assert.equal(night.lamp, 1)
    assert.ok(night.intensity > 0 && night.color[2] > night.color[1] && night.color[1] > night.color[0], 'navy')
    assert.ok(night.dir[0] < -0.5 && night.dir[1] > pm.dir[1], 'from the same window, higher')
    assert.equal(skyOf(timeFor('at', '23:00', now)).phase, 'night')
  })
  it('the light moves without jumps through the whole day', () => {
    let last = at('00:00')
    for (let m = 5; m < 1440; m += 5) {
      const s = at(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
      // where nothing lights it, the direction does not show; at dawn it sweeps from the moon's to the sun's in about
      // half an hour, a fifth of a radian at most every five minutes
      if (s.intensity + last.intensity > 0)
        assert.ok(Math.hypot(s.dir[0] - last.dir[0], s.dir[1] - last.dir[1], s.dir[2] - last.dir[2]) < 0.2)
      assert.ok(Math.abs(s.intensity - last.intensity) < 1.2)
      last = s
    }
  })
  it('a dial past midnight glides a minute, not back a day', () => {
    assert.equal(nearest(0, 1439), 1440)
    assert.equal(nearest(1439, 0), -1)
    assert.equal(nearest(600, 570), 600)
  })
})

describe('layout', () => {
  it('nothing stands in anything else, wide or tall', () => {
    assert.deepEqual(overlaps(WIDE), [])
    assert.deepEqual(overlaps(TALL), [])
  })
  it('a phone gets the tall desk, a desktop the wide one', () => {
    assert.equal(layoutFor(390, 560), TALL)
    assert.equal(layoutFor(1064, 520), WIDE)
  })
  it('the keyboard walks the wide desk left to right', () => {
    const order = deskOrder(WIDE)
    const xs = order.map(id => Math.round(WIDE[id].x / 6))
    assert.deepEqual(xs, [...xs].sort((a, b) => a - b))
    // the buttons under the desk (DeskScene) carry these numbers on every screen
    assert.deepEqual(order, [
      'lamp',
      'phone',
      'tapes',
      'plan',
      'mini',
      'printer',
      'prints',
    ])
  })
})
