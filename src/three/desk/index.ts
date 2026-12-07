// The home's desk in three.js: the objects of the sections on a desk by a window, lit by the sky over Asakusa. It draws only
// when something changes (invalidate), keeps a pace for what moves by itself, and stops when it is off screen or the
// tab is hidden, the heyanpo way. Loaded by DeskScene.vue in its own chunk, after the first picture of the page.
import type { Material, Object3D, Texture } from 'three'
import type { Sky } from '../../logics/sky'
import type { Things } from './objects'
import type { Tier } from './quality'
import type { Ctx, Hit, Thing } from './thing'
import { Box3, BoxGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, Scene, Shape, ShapeGeometry, SpotLight, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three'
import { jstOf, sunAt } from '../../logics/sky'
import { nearest, rewoundAt, roomSun } from './daylight'
import { aim, shake, spring, stepSpring } from './ease'
import { layoutFor } from './layout'
import { createMaterials } from './materials'
import { buildThings } from './objects'
import { createWatchdog, QUALITY, stepDown } from './quality'
import { rewindAt } from './rewind'
import { buildDust } from './splat'
import { buildWarp } from './warp'

export type { DeskId } from './layout'
export type { Reading } from './objects'
// what the page needs only once the scene is here, so it comes in the scene's chunk and not the page's first script
export { pickTier } from './quality'
export { offerOf } from './rewind'

export interface DeskOptions {
  tier: Tier
  /** reduced motion: one still picture, springs jump, no dust, no warp */
  still: boolean
  things: Things
  /** the object under the pointer or the keyboard changed, and where it is on screen (CSS px in the canvas) */
  onMark: (m: { id: string, x: number, y: number, w: number, h: number } | null) => void
  /** the first picture is on the canvas */
  onReady: () => void
  /** the lit lights on the desk, where they are on screen (CSS px in the canvas) and how big, after a picture moved them */
  onGlow: (g: { x: number, y: number, r: number }[]) => void
  /** the sky it starts under; setSky moves it after */
  sky: Pick<Sky, 'at'>
  /** the rewind: 0 to 1 while it runs, the time in Tokyo it shows (HH:MM), and how dark the room is (0 to 1) */
  onRewind: (k: number, jst: string, dark: number) => void
  /** the lamp was switched, and once at the start: whether it is on */
  onLamp?: (on: boolean) => void
}

export function createDesk(canvas: HTMLCanvasElement, o: DeskOptions) {
  let tier = o.tier
  let q = QUALITY[tier]
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  scene.background = new Color('#14110e')
  const camera = new PerspectiveCamera(26, 1, 5, 2000)
  let size = { w: 1, h: 1 }
  const mats = createMaterials()
  const owned: (Material | Texture)[] = []
  let raf = 0
  let nap = 0
  let inView = true
  let disposed = false
  let asked = false
  let last = 0
  let first = true
  let dustUntil = 0
  // 0 by day, 1 at night: how much the moon has the room
  let dark = 0
  // the lamp is on its own switch: it starts as the room was lit when the page came (on after dusk, as the poster), and
  // from then on only a hand turns it, whatever the sky, the looks or the rewind do. It comes up and goes down softly
  const startSun = sunAt(o.sky.at)
  let lampOn = roomSun(startSun.elevation, startSun.azimuth).lamp > 0.5
  const lampK = spring(lampOn ? 1 : 0)
  const ctx: Ctx = {
    mats,
    reduce: o.still,
    invalidate: () => invalidate(),
    night: () => dark > 0.5,
    lampOn: () => lampOn,
    switchLamp: () => {
      lampOn = !lampOn
      aim(lampK, lampOn ? 1 : 0, o.still)
      // reduced motion jumps the spring, so the frame sees nothing moving: light it here
      lit()
      o.onLamp?.(lampOn)
      asked = true
      wake()
    },
    own: (...x) => owned.push(...x),
    camera,
    pxPerCm: at => size.h / (2 * camera.position.distanceTo(at) * Math.tan(camera.fov * Math.PI / 360)),
  }

  // ---- the room: a desk of dark oiled wood, the wall behind it, a window to the top left that only the sun sees ----
  const room = new Group()
  scene.add(room)
  const top = new Mesh(new BoxGeometry(420, 3, 170), mats.desk)
  top.position.set(0, -1.5, 13)
  top.receiveShadow = true
  room.add(top)
  const wall = new Mesh(new PlaneGeometry(600, 260), mats.wall)
  wall.position.set(0, 100, -72)
  wall.receiveShadow = true
  room.add(wall)

  const sun = new DirectionalLight(new Color(1, 0.7, 0.45), 3)
  sun.castShadow = true
  sun.shadow.mapSize.set(q.shadow, q.shadow)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.04
  sun.shadow.radius = 6
  const sc = sun.shadow.camera
  sc.left = -150
  sc.right = 150
  sc.top = 150
  sc.bottom = -150
  sc.near = 10
  sc.far = 700
  sc.layers.enable(1)
  scene.add(sun, sun.target)

  // the window: a wall with an opening and its cross of glazing bars, seen only by the sun (layer 1), so the light lies
  // on the desk in panes. It stands between the sun and the desk wherever the sun is (light() moves it)
  const sunDir = new Vector3(...roomSun(sunAt(o.sky.at).elevation, sunAt(o.sky.at).azimuth).dir)
  const win = new Group()
  {
    const s = new Shape()
    s.moveTo(-300, -300)
    s.lineTo(300, -300)
    s.lineTo(300, 300)
    s.lineTo(-300, 300)
    const hole = new Shape()
    hole.moveTo(-58, -46)
    hole.lineTo(58, -46)
    hole.lineTo(58, 46)
    hole.lineTo(-58, 46)
    s.holes.push(hole)
    const shut = new Mesh(new ShapeGeometry(s), mats.wall)
    // two uprights and a transom, thick enough that their shadows lie on the desk as bands between the panes
    const bars = [
      new Mesh(new BoxGeometry(5, 92, 3), mats.wall),
      new Mesh(new BoxGeometry(5, 92, 3), mats.wall),
      new Mesh(new BoxGeometry(116, 4, 3), mats.wall),
    ]
    bars[0].position.x = -19
    bars[1].position.x = 19
    bars[2].position.y = 8
    for (const m of [shut, ...bars]) {
      m.castShadow = true
      m.layers.set(1)
      win.add(m)
    }
    scene.add(win)
  }

  const hemi = new HemisphereLight(new Color('#c9d4e4'), new Color('#3a2c20'), 0.9)
  scene.add(hemi)
  // the desk lamp's light: a soft warm pool with a long falloff, under the moon at night
  const lamp = new SpotLight(new Color('#ecdccb'), 0, 320, 1.2, 1, 1.1)
  lamp.castShadow = q.lampShadow
  lamp.shadow.mapSize.set(2048, 2048)
  lamp.shadow.bias = -0.0006
  lamp.shadow.radius = 10
  lamp.shadow.focus = 0.7
  scene.add(lamp, lamp.target)

  // ---- what is on it ----
  const rest = buildThings(ctx, o.things)
  const things: Thing[] = rest.list
  const byId = new Map(things.map(t => [t.id, t]))
  for (const t of things) {
    t.root.name = t.id
    scene.add(t.root)
  }
  for (const p of rest.props) scene.add(p.root)
  const lifts = new Map(things.map(t => [
    t.id,
    spring(0),
  ]))
  // when each thing was let go, for its rebound
  const popAt = new Map<string, number>()

  // ---- the air: splat dust in the light from the window ----
  const beam = {
    at: new Vector3(),
    x: new Vector3(),
    y: new Vector3(),
    sun: new Vector3(),
  }
  function aimWindow(dir: Vector3) {
    win.position.copy(dir).multiplyScalar(190)
    win.lookAt(0, 0, 0)
    win.updateMatrixWorld(true)
    beam.at.copy(win.position)
    beam.x.set(1, 0, 0).applyQuaternion(win.quaternion)
    beam.y.set(0, 1, 0).applyQuaternion(win.quaternion)
    beam.sun.copy(dir)
  }
  aimWindow(sunDir)
  const dust = buildDust(ctx, q.dust, beam)
  if (dust)
    scene.add(dust.points)
  const warp = q.warp && !o.still
    ? buildWarp(renderer)
    : null

  // ---- where things stand, and the camera that takes them all in ----
  let layout = layoutFor(1, 1)
  const target = new Vector3()
  let lampPower = 1300
  function place() {
    layout = layoutFor(size.w, size.h)
    for (const t of things) {
      const s = layout[t.id]
      t.root.position.set(s.x, 0, s.z)
      t.root.rotation.y = s.r
    }
    for (const p of rest.props) {
      const s = layout[p.id]
      p.root.position.set(s.x, 0, s.z)
      p.root.rotation.y = s.r
    }
    const head = rest.lampHead
    head.updateWorldMatrix(true, false)
    // the light goes where the shade looks
    lamp.position.copy(head.getWorldPosition(new Vector3()))
    const axis = new Vector3(0, -1, 0).applyQuaternion(head.getWorldQuaternion(new Quaternion()))
    lamp.target.position.copy(lamp.position).addScaledVector(axis, lamp.position.y / Math.max(0.2, -axis.y))
    // on the wide desk the shade turns to the things beside it: a soft pool from the phone's keys across the tapes to
    // the plan, short enough that the wall stays night and dim enough that the paper keeps its print
    lampPower = 600
    lamp.target.position.set(layout.phone.x + 18, 0, layout.phone.z + 24)
    lamp.angle = 1
    lamp.decay = 0.9
    lamp.distance = 160
    // on a tall screen the lamp stands just out of the picture; its pool is laid, from further, where the things are
    if (size.w / size.h < 1.2) {
      lamp.target.position.set(layout.phone.x, 0, layout.phone.z + 14)
      lampPower = 1000
      lamp.angle = 1.2
      lamp.decay = 1.1
      lamp.distance = 320
    }
    fit()
  }
  /** The camera above the front of the desk, looking down, as close as it can be with everything in the picture */
  // the corners of every part of a thing as it stands, each part in its own frame, so a print held up at a tilt or a
  // leaning lamp counts as itself and not as the box round it (the cord and the light are marked nobox)
  const corner = new Vector3()
  function eachCorner(root: Object3D, f: (c: Vector3) => void) {
    root.updateWorldMatrix(true, true)
    root.traverseVisible((x) => {
      const m = x as Mesh
      if (!m.isMesh || m.userData.nobox)
        return
      if (!m.geometry.boundingBox)
        m.geometry.computeBoundingBox()
      const { min, max } = m.geometry.boundingBox!
      for (let i = 0; i < 8; i++) {
        f(corner.set(i & 1
          ? max.x
          : min.x, i & 2
          ? max.y
          : min.y, i & 4
          ? max.z
          : min.z).applyMatrix4(m.matrixWorld))
      }
    })
  }
  function fit() {
    const tall = size.w / size.h < 1.2
    const el = (tall ? 50 : 34) * Math.PI / 180
    camera.aspect = size.w / size.h
    camera.fov = tall ? 30 : 24
    // every thing as it stands, and the props too where they are in the picture
    const pts: Vector3[] = []
    const add = (root: Object3D) => eachCorner(root, p => pts.push(p.clone()))
    for (const t of things) {
      if (!(tall && t.id === 'lamp'))
        add(t.lift)
    }
    for (const p of rest.props) add(p.root)
    const mid = new Box3().setFromPoints(pts).getCenter(new Vector3())
    target.set(mid.x, tall ? 6 : 10, mid.z)
    const dir = new Vector3(0, Math.sin(el), Math.cos(el))
    const v = new Vector3()
    const up = new Vector3()
    const right = new Vector3()
    const at = (d: number) => {
      camera.position.copy(target).addScaledVector(dir, d)
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
    // as close as it can be, then the picture centred on what is in it, twice, since centring leaves room to come closer
    let d = 1200
    for (let pass = 0; pass < 3; pass++) {
      let lo = 20
      let hi = 1200
      for (let i = 0; i < 24; i++) {
        const m = (lo + hi) / 2
        at(m)
        const fits = pts.every((p) => {
          v.copy(p).project(camera)
          return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9
        })
        if (fits)
          hi = m
        else
          lo = m
      }
      d = hi
      at(d)
      let x0 = Infinity
      let x1 = -Infinity
      let y0 = Infinity
      let y1 = -Infinity
      for (const p of pts) {
        v.copy(p).project(camera)
        x0 = Math.min(x0, v.x)
        x1 = Math.max(x1, v.x)
        y0 = Math.min(y0, v.y)
        y1 = Math.max(y1, v.y)
      }
      const h = d * Math.tan(camera.fov * Math.PI / 360)
      up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      right.set(1, 0, 0).applyQuaternion(camera.quaternion)
      target.addScaledVector(up, (y0 + y1) / 2 * h).addScaledVector(right, (x0 + x1) / 2 * h * camera.aspect)
    }
    at(d)
  }

  const watch = createWatchdog(() => {
    tier = stepDown(tier)
    q = QUALITY[tier]
    renderer.setPixelRatio(Math.min(q.dpr, window.devicePixelRatio || 1))
    renderer.setSize(size.w, size.h, false)
    warp?.resize(renderer)
    dust?.count(q.dust)
  })
  function resize() {
    const r = canvas.parentElement!.getBoundingClientRect()
    size = {
      w: Math.max(1, r.width),
      h: Math.max(1, r.height),
    }
    renderer.setPixelRatio(Math.min(q.dpr, window.devicePixelRatio || 1))
    renderer.setSize(size.w, size.h, false)
    warp?.resize(renderer)
    place()
    light()
    dust?.resize(size.h * renderer.getPixelRatio(), camera.fov)
    watch.rest(performance.now())
    invalidate()
  }

  // ---- the sky: the time it shows glides on a spring (the dial's sun dragged, a look picked), closely while the sun is
  // held, easing once it is let go; the rewind runs that same time back to the morning. The minute turning draws a
  // frame only when the light it gives is not the light shown: each minute about sunrise and sunset, now and then
  // through the day, never at night. None of it stirs the air ----
  let rewindK = 0
  const t0 = +o.sky.at
  // minutes from t0
  const clock = spring(0)
  /** the time shown now, with the rewind taken off */
  const shownAt = () => rewoundAt(t0 + clock.value * 6e4, rewindK)
  let glide = 0.6
  let shown = ''
  // the time moved by a jump: the next picture lights it, though no spring moves
  let relight = false
  /** the light at a time, as coarse as the eye: two times with the same key look the same */
  function lightKey(t: number) {
    const { elevation, azimuth } = sunAt(new Date(t))
    const s = roomSun(elevation, azimuth)
    return [
      ...s.dir,
      ...s.color,
      s.intensity / 4,
      s.dark,
    ].map(v => Math.round(v * 25)).join()
  }
  function setSky(s: Pick<Sky, 'at'>, held = false) {
    const to = nearest((+s.at - t0) / 6e4, clock.value)
    glide = held ? 0.08 : 0.6
    if (!held && Math.abs(to - clock.target) < 1.5 && clock.value === clock.target) {
      // the minute turned
      aim(clock, to, true)
      if (lightKey(shownAt()) !== shown) {
        relight = true
        asked = true
        wake()
      }
      return
    }
    aim(clock, to, o.still)
    // reduced motion jumps the clock, so the frame sees nothing moving: light it anyway
    relight = true
    asked = true
    wake()
  }
  const bg = new Color()
  scene.background = bg
  const hemiDay = new Color('#c9d4e4')
  const hemiNight = new Color('#3a4d7a')
  function light() {
    const t = shownAt()
    shown = lightKey(t)
    const { elevation, azimuth } = sunAt(new Date(t))
    const s = roomSun(elevation, azimuth)
    sunDir.set(...s.dir)
    aimWindow(sunDir)
    sun.position.copy(sunDir).multiplyScalar(320)
    sun.target.position.set(0, 0, 0)
    sun.color.setRGB(...s.color)
    sun.intensity = s.intensity
    const day = 1.35 + Math.min(1, Math.max(0, (elevation - 5) / 25)) * 0.3
    hemi.intensity = day + (0.75 - day) * s.dark
    hemi.color.copy(hemiDay).lerp(hemiNight, s.dark)
    lit()
    renderer.toneMappingExposure = 1 + 0.15 * s.dark
    bg.set('#14110e').lerp(new Color('#0a0f1c'), s.dark)
    dark = s.dark
    dust?.light(s.intensity / 4.2, s.color, beam)
    return jstOf(new Date(t))
  }

  function lit() {
    lamp.intensity = lampPower * lampK.value
    mats.lamp.emissiveIntensity = 1.6 * lampK.value
  }

  // ---- the rewind: hold R ----
  const rw = spring(0)
  let heldAt = 0
  function hold(on: boolean) {
    if (on && !heldAt) {
      heldAt = performance.now()
      invalidate()
    }
    else if (!on && heldAt) {
      heldAt = 0
      aim(rw, 0, o.still)
      invalidate()
    }
  }

  // ---- drawing ----
  function invalidate() {
    asked = true
    // the air stirs for a while after anything happens
    if (!o.still)
      dustUntil = performance.now() + 9000
    wake()
  }
  function wake() {
    if (disposed || !inView || document.hidden)
      return
    clearTimeout(nap)
    nap = 0
    if (!raf)
      raf = requestAnimationFrame(frame)
  }
  let hovered: string | null = null
  let focused: string | null = null
  const marked = () => hovered || focused
  function frame(now: number) {
    raf = 0
    const gap = last
      ? now - last
      : 0
    const dt = last && gap < 250
      ? gap / 1000
      : 1 / 60
    last = now
    asked = false
    let moving = false
    for (const t of things) {
      if (t.step(dt, now))
        moving = true
      const l = lifts.get(t.id)!
      if (stepSpring(l, 0.07, dt))
        moving = true
      t.lift.position.y = l.value
      // pressed, it squashes a little under the hand; let go, it springs back past its shape once and settles
      const sq = Math.min(0, l.value) / 0.35
      const b = o.still
        ? 0
        : shake(now - (popAt.get(t.id) ?? -1e4), 320, 5)
      if (b)
        moving = true
      t.lift.scale.set(1 - sq * 0.012 - b * 0.012, 1 + sq * 0.035 + b * 0.03, 1 - sq * 0.012 - b * 0.012)
    }
    if (rest.step(dt, now))
      moving = true
    if (heldAt) {
      aim(rw, rewindAt(now - heldAt), true)
      moving = true
    }
    else if (stepSpring(rw, 0.28, dt)) {
      moving = true
    }
    if (stepSpring(clock, glide, dt))
      moving = true
    if (stepSpring(lampK, 0.06, dt)) {
      moving = true
      lit()
    }
    if (rw.value !== rewindK || moving || relight) {
      relight = false
      rewindK = rw.value
      o.onRewind(rewindK, light(), dark)
    }
    const stir = dust && !o.still && now < dustUntil
    dust?.step(stir ? dt : 0)
    if (warp && rewindK > 0.001)
      warp.render(scene, camera, rewindK, now / 1000)
    else
      renderer.render(scene, camera)
    if (gap) {
      watch.frame(gap, moving
        ? 0
        : 1000 / 30, now)
    }
    if (moving)
      repick()
    mark()
    glow()
    if (first) {
      first = false
      o.onReady()
    }
    if (moving || asked) {
      wake()
      return
    }
    let wait = stir
      ? 1000 / 30
      : Infinity
    for (const t of things) wait = Math.min(wait, t.pace?.(now) ?? Infinity)
    wait = Math.min(wait, rest.pace(now))
    if (wait < 20)
      wake()
    else if (wait < Infinity)
      nap = window.setTimeout(wake, wait - 8)
  }

  // ---- the corner marks: the projected bounds of what is in focus ----
  /** where a thing is on screen: the projected bounds of what lifts, in CSS px in the canvas */
  function boxOf(id: string) {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    eachCorner(byId.get(id as Thing['id'])!.lift, (c) => {
      c.project(camera)
      x0 = Math.min(x0, c.x)
      x1 = Math.max(x1, c.x)
      y0 = Math.min(y0, c.y)
      y1 = Math.max(y1, c.y)
    })
    return {
      id,
      x: (x0 + 1) / 2 * size.w,
      y: (1 - y1) / 2 * size.h,
      w: (x1 - x0) / 2 * size.w,
      h: (y1 - y0) / 2 * size.h,
    }
  }
  let lastMark = ''
  function mark() {
    const id = marked()
    if (!id) {
      if (lastMark) {
        lastMark = ''
        o.onMark(null)
      }
      return
    }
    const m = boxOf(id)
    const key = `${id}${Math.round(m.x)},${Math.round(m.y)},${Math.round(m.w)},${Math.round(m.h)}`
    if (key !== lastMark) {
      lastMark = key
      o.onMark(m)
    }
  }

  // ---- the lights' glow, laid by the page over the picture: it breathes there without a frame drawn ----
  let lastGlow = ''
  const gp = new Vector3()
  function glow() {
    const g = things.flatMap(t => t.glows?.() ?? []).map((p) => {
      const r = ctx.pxPerCm(p) * 0.9
      gp.copy(p).project(camera)
      return { x: (gp.x + 1) / 2 * size.w, y: (1 - gp.y) / 2 * size.h, r }
    })
    const key = g.map(p => `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.r)}`).join()
    if (key !== lastGlow) {
      lastGlow = key
      o.onGlow(g)
    }
  }

  // ---- the hand ----
  const ray = new Raycaster()
  const ndc = new Vector2()
  function pick(e: { clientX: number, clientY: number }): { t: Thing, h: Hit } | null {
    const r = canvas.getBoundingClientRect()
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(things.map(t => t.root), true)
    // the ray also meets what is hidden (a slip not yet printed, a page put away): only what shows counts
    for (const hit of hits) {
      let o: Object3D | null = hit.object
      let p = ''
      let shown = o.visible
      while (o && !byId.has(o.name as Thing['id'])) {
        if (!p && o.userData.part)
          p = o.userData.part
        o = o.parent
        shown &&= !o || o.visible
      }
      if (o && shown) {
        return {
          t: byId.get(o.name as Thing['id'])!,
          h: { part: p || 'body', point: hit.point },
        }
      }
    }
    return null
  }
  function hover(id: string | null) {
    if (hovered === id)
      return
    if (hovered && hovered !== focused)
      aim(lifts.get(hovered as Thing['id'])!, 0, o.still)
    hovered = id
    if (id)
      aim(lifts.get(id as Thing['id'])!, 0.9, o.still)
    invalidate()
  }
  let held: { t: Thing, h: Hit, x: number, y: number, drag: boolean, moved: boolean, id: number } | null = null
  // what is under a mouse that stands still changes as things lift and settle under it: picked again on each frame
  // while anything moves, so the line it reads says what a click there does
  let pointer: { clientX: number, clientY: number } | null = null
  function repick() {
    if (pointer && !held)
      point(pointer)
  }
  function onMove(e: PointerEvent) {
    if (held && held.id === e.pointerId) {
      const dx = e.clientX - held.x
      const dy = e.clientY - held.y
      if (Math.hypot(dx, dy) > 5)
        held.moved = true
      if (held.drag)
        held.t.drag?.(dx, dy, e)
      return
    }
    if (e.pointerType === 'touch')
      return
    pointer = { clientX: e.clientX, clientY: e.clientY }
    point(pointer)
  }
  function point(at: { clientX: number, clientY: number }) {
    const p = pick(at)
    hover(p?.t.id ?? null)
    for (const t of things) {
      t.over?.(p?.t === t
        ? p.h.part
        : null, p?.t === t
        ? p.h.point
        : undefined)
    }
    canvas.style.cursor = p
      ? p.t.cursor?.(p.h.part) ?? 'pointer'
      : ''
  }
  // a finger has no hover: its first tap on a thing chooses it (the marks, the line of what it does), the next acts
  let chosen: string | null = null
  function choose(p: { t: Thing, h: Hit } | null) {
    chosen = p?.t.id ?? null
    hover(chosen)
    for (const t of things) {
      t.over?.(p?.t === t
        ? p.h.part
        : null, p?.t === t
        ? p.h.point
        : undefined)
    }
  }
  function onDown(e: PointerEvent) {
    if (e.button !== 0)
      return
    const p = pick(e)
    if (!p) {
      if (chosen)
        choose(null)
      return
    }
    const drag = p.t.down?.(p.h, e) ?? false
    held = {
      ...p,
      x: e.clientX,
      y: e.clientY,
      drag,
      moved: false,
      id: e.pointerId,
    }
    if (drag)
      canvas.setPointerCapture(e.pointerId)
    aim(lifts.get(p.t.id)!, -0.35, o.still)
    o.things.sound?.('press')
    invalidate()
  }
  function onUp(e: PointerEvent) {
    if (!held || held.id !== e.pointerId)
      return
    const h = held
    held = null
    if (canvas.hasPointerCapture(e.pointerId))
      canvas.releasePointerCapture(e.pointerId)
    h.t.up?.(e, h.moved)
    popAt.set(h.t.id, performance.now())
    const first = e.pointerType === 'touch' && !h.moved && chosen !== h.t.id
    if (first)
      choose(h)
    aim(lifts.get(h.t.id)!, hovered === h.t.id || focused === h.t.id
      ? 0.9
      : 0, o.still)
    // a click on what was pressed: the press sinks the thing, so the pointer may be over another part of it by now
    if (!first && (!h.moved || !h.drag) && pick(e)?.t === h.t)
      h.t.click?.(h.h)
    invalidate()
  }
  function onCancel(e: PointerEvent) {
    if (held?.id === e.pointerId) {
      held.t.up?.(e, true)
      aim(lifts.get(held.t.id)!, 0, o.still)
      held = null
      invalidate()
    }
  }
  function onWheel(e: WheelEvent) {
    const p = pick(e)
    if (p && p.t.wheel?.(p.h, e.deltaY)) {
      e.preventDefault()
      invalidate()
    }
  }
  function onLeave(e: PointerEvent) {
    pointer = null
    // a finger leaves as it lifts: what it chose stays chosen
    if (!held && e.pointerType !== 'touch') {
      hover(null)
      for (const t of things) t.over?.(null)
    }
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('wheel', onWheel, { passive: false })

  // ---- off screen, or the tab hidden: no frames ----
  const seen = new IntersectionObserver((es) => {
    inView = es[es.length - 1].isIntersecting
    if (inView)
      invalidate()
  })
  seen.observe(canvas)
  const onVis = () => {
    if (!document.hidden) {
      last = 0
      invalidate()
    }
  }
  document.addEventListener('visibilitychange', onVis)
  const ro = new ResizeObserver(resize)
  ro.observe(canvas.parentElement!)

  resize()
  o.onLamp?.(lampOn)

  return {
    /** the keyboard is on a thing's button: the marks go there and it lifts */
    focus(id: string | null) {
      if (focused && focused !== hovered) {
        aim(lifts.get(focused as Thing['id'])!, 0, o.still)
        byId.get(focused as Thing['id'])?.over?.(null)
      }
      focused = id
      if (id) {
        aim(lifts.get(id as Thing['id'])!, 0.9, o.still)
        // as if the pointer were on it: the tapes fan out
        byId.get(id as Thing['id'])?.over?.('body')
      }
      invalidate()
    },
    activate(id: string) {
      byId.get(id as Thing['id'])?.activate()
      invalidate()
    },
    boxOf,
    /** the window a thing opened over the desk was closed */
    shut() {
      for (const t of things) t.shut?.()
      invalidate()
    },
    /** ← or → in that window */
    turn(d: 1 | -1) {
      for (const t of things) t.turn?.(d)
      invalidate()
    },
    setSky,
    hold,
    invalidate,
    /**
     * the picture shown now lies over the canvas and fades off it over `ms` as the next one comes in: the light's turn
     * at dusk and dawn
     */
    fade(ms: number) {
      if (o.still || disposed || !inView || document.hidden || rewindK > 0.001)
        return
      renderer.render(scene, camera)
      const c = document.createElement('canvas')
      c.width = canvas.width
      c.height = canvas.height
      c.getContext('2d')!.drawImage(canvas, 0, 0)
      Object.assign(c.style, {
        position: 'absolute',
        inset: '0',
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        transition: `opacity ${ms}ms linear`,
      })
      canvas.after(c)
      requestAnimationFrame(() => requestAnimationFrame(() => (c.style.opacity = '0')))
      setTimeout(() => c.remove(), ms + 200)
      asked = true
      wake()
    },
    /** one picture, the air left still: something it shows changed */
    draw() {
      asked = true
      wake()
    },
    /** where a thing, or one part of it, is on screen (viewport px): for tests that point at it */
    at(id: string, part?: string) {
      const t = byId.get(id as Thing['id'])
      let obj: Object3D | undefined = t?.root
      if (t && part) {
        t.root.traverse(x => (x.userData.part === part && !obj?.userData.part
          ? (obj = x)
          : 0))
      }
      if (!obj)
        return null
      const c = new Box3().setFromObject(obj).getCenter(new Vector3()).project(camera)
      const r = canvas.getBoundingClientRect()
      return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height }
    },
    /** whether the lamp is on: for tests */
    lampOn: () => lampOn,
    /** WebGL programs compiled so far */
    programs: () => renderer.info.programs?.length ?? 0,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      clearTimeout(nap)
      seen.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('wheel', onWheel)
      for (const t of things) t.dispose?.()
      rest.dispose()
      scene.traverse((x) => {
        const m = x as Mesh
        m.geometry?.dispose()
      })
      for (const x of [
        ...owned,
        ...Object.values(mats).filter(v => (v as Material).isMaterial) as Material[],
        ...mats.textures,
      ]) x.dispose()
      warp?.dispose()
      renderer.dispose()
    },
  }
}

export type Desk = ReturnType<typeof createDesk>
