import type { Mesh, Object3D } from 'three'
import type { DeskId, Layout, PropId } from '../layout.js'
import type { Ctx } from '../thing.js'
import assert from 'node:assert/strict'
// The blog has no test framework; Node's built-in runner keeps it that way
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { Box3, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import { skyOf, sunAt, timeFor } from '../../../logics/sky.js'
import { morningOf, nearest, rewoundAt, roomSun } from '../daylight.js'
import { aim, shake, spring, stepSpring } from '../ease.js'
import { fitCamera } from '../frame.js'
import { buildLamp } from '../lamp.js'
import { deskOrder, footprint, layoutFor, overlaps, TALL, WIDE } from '../layout.js'
import { createWatchdog, deskMode, pickTier, QUALITY, saving } from '../quality.js'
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
      lowPower: false,
    }
    assert.equal(deskMode(base), 'live')
    assert.equal(deskMode({ ...base, webgl: false }), 'none')
    assert.equal(deskMode({ ...base, saveData: true }), 'none')
    assert.equal(deskMode({ ...base, memory: 2 }), 'none')
    assert.equal(deskMode({ ...base, reduced: true }), 'still')
    // a battery running down (ryOS's battery saver): the picture stays, nothing moves by itself
    assert.equal(deskMode({ ...base, lowPower: true }), 'still')
  })
  it('a battery is saving under 20% and off the charger; a browser that won\'t say is not', () => {
    assert.equal(saving({ level: 0.19, charging: false }), true)
    assert.equal(saving({ level: 0.19, charging: true }), false)
    assert.equal(saving({ level: 0.2, charging: false }), false)
    assert.equal(saving(undefined), false)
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

describe('the lamp in the picture', () => {
  // the desk as the camera takes it: the lamp as itself, the rest as boxes as tall as they stand (cm), framed the way
  // the desk frames them, on the stages a phone, a small phone and a desktop give it (CSS px)
  const TALLNESS: Record<Exclude<DeskId | PropId, 'lamp'>, number> = {
    phone: 31.4,
    printer: 15.3,
    prints: 0.4,
    tapes: 6.3,
    plan: 0.8,
    mini: 3.9,
    pen: 1,
  }
  const corners = (b: Box3) => Array.from({ length: 8 }, (_, i) => new Vector3(i & 1
    ? b.max.x
    : b.min.x, i & 2
    ? b.max.y
    : b.min.y, i & 4
    ? b.max.z
    : b.min.z))
  const meshCorners = (root: Object3D) => {
    const out: Vector3[] = []
    root.updateWorldMatrix(true, true)
    root.traverse((x) => {
      const m = x as Mesh
      if (!m.isMesh || m.userData.nobox)
        return
      m.geometry.computeBoundingBox()
      out.push(...corners(m.geometry.boundingBox!).map(c => c.applyMatrix4(m.matrixWorld)))
    })
    return out
  }
  function look(l: Layout, w: number, h: number) {
    const mat = new MeshStandardMaterial()
    const lamp = buildLamp({
      mats: {
        tint: () => mat.clone(),
        metal: mat,
        lamp: mat,
      },
      own: () => {},
      lampOn: () => false,
      reduce: true,
    } as unknown as Ctx)
    lamp.root.position.set(l.lamp.x, 0, l.lamp.z)
    lamp.root.rotation.y = l.lamp.r
    lamp.face()
    const boxes = (Object.keys(TALLNESS) as (keyof typeof TALLNESS)[]).map((id) => {
      const [x0, z0, x1, z1] = footprint(id, l[id])
      return {
        id,
        box: new Box3(new Vector3(x0, 0, z0), new Vector3(x1, TALLNESS[id], z1)),
      }
    })
    const camera = new PerspectiveCamera()
    fitCamera(camera, [
      ...boxes.flatMap(b => corners(b.box)),
      ...meshCorners(lamp.root),
    ], w / h)
    // where a point is in the picture, and the box round some points there
    const px = (p: Vector3) => {
      const v = p.clone().project(camera)
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }
    }
    const span = (pts: Vector3[]) => {
      const q = pts.map(px)
      return { w: Math.max(...q.map(p => p.x)) - Math.min(...q.map(p => p.x)), h: Math.max(...q.map(p => p.y)) - Math.min(...q.map(p => p.y)) }
    }
    // what a finger on that point of the picture lands on first
    const ray = new Raycaster()
    const lands = (p: Vector3, dx = 0) => {
      const v = p.clone().project(camera)
      ray.setFromCamera(new Vector2(v.x + dx / w * 2, v.y), camera)
      let first = { id: 'lamp', d: ray.intersectObject(lamp.root, true)[0]?.distance ?? Infinity }
      for (const b of boxes) {
        const q = ray.ray.intersectBox(b.box, new Vector3())
        if (q && q.distanceTo(ray.ray.origin) < first.d) {
          first = {
            id: b.id,
            d: q.distanceTo(ray.ray.origin),
          }
        }
      }
      return first.d < Infinity
        ? first.id
        : null
    }
    const arms: Mesh[] = []
    lamp.root.traverse(x => x.userData.part === 'arm' && arms.push(x as Mesh))
    arms.forEach(a => a.geometry.computeBoundingBox())
    let sw!: Object3D
    lamp.root.traverse(x => x.userData.part === 'switch' && (sw = x))
    return {
      lamp,
      boxes,
      px,
      span,
      lands,
      sw: sw.getWorldPosition(new Vector3()),
      swSpan: span(meshCorners(sw)),
      base: span(meshCorners(lamp.lift.children[0])),
      // halfway up each arm
      arms: arms.map(a => a.geometry.boundingBox!.getCenter(new Vector3()).applyMatrix4(a.matrixWorld)),
    }
  }
  for (const [what, w, h] of [
    ['a phone', 358, 477],
    ['a small phone', 288, 384],
    ['a desktop', 1078, 490],
  ] as const) {
    it(`on ${what} the switch is in the picture, big enough to see, and a finger on it lands on the lamp`, () => {
      const d = look(layoutFor(w, h), w, h)
      const p = d.px(d.sw)
      assert.ok(p.x > 0 && p.x < w && p.y > 0 && p.y < h, `switch at ${p.x},${p.y}`)
      assert.ok(d.swSpan.w >= 8, `switch ${d.swSpan.w}px wide`)
      assert.equal(d.lands(d.sw), 'lamp')
      // the base round it is a fingertip wide, and a finger a little beside an arm still lands on the lamp
      assert.ok(d.base.w >= 44, `base ${d.base.w}px wide`)
      assert.equal(d.arms.length, 2)
      for (const a of d.arms) {
        assert.equal(d.lands(a, 6), 'lamp')
        assert.equal(d.lands(a, -6), 'lamp')
      }
    })
    it(`on ${what} the lamp covers none of the things, and none of them shrinks out of reach`, () => {
      const d = look(layoutFor(w, h), w, h)
      for (const { id, box } of d.boxes) {
        if (id === 'pen')
          continue
        const top = new Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2)
        assert.notEqual(d.lands(top), 'lamp', `${id} under the lamp`)
        const s = d.span(corners(box))
        assert.ok(s.w >= 44 && s.h >= 44, `${id} ${Math.round(s.w)}x${Math.round(s.h)}px`)
      }
    })
  }
})
