// The home's desk in three.js: the objects of every section on a desk by a window in the late afternoon. It draws only
// when something changes (invalidate), keeps a pace for what moves by itself, and stops when it is off screen or the
// tab is hidden, the heyanpo way. Loaded by DeskScene.vue in its own chunk, after the first picture of the page.
import type { Material, Object3D, Texture } from 'three'
import type { Sky } from '../../logics/sky'
import type { CrtData } from './monitor'
import type { Things } from './objects'
import type { Tier } from './quality'
import type { Ctx, Hit, Thing } from './thing'
import { Box3, BoxGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, Scene, Shape, ShapeGeometry, SpotLight, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three'
import { jstOf, sunAt } from '../../logics/sky'
import { nearest, rewoundAt, roomSun } from './daylight'
import { aim, spring, stepSpring } from './ease'
import { deskOrder, layoutFor } from './layout'
import { createMaterials } from './materials'
import { buildCrt } from './monitor'
import { buildThings } from './objects'
import { createWatchdog, QUALITY, stepDown } from './quality'
import { rewindAt } from './rewind'
import { buildDust } from './splat'
import { buildWarp } from './warp'

export type { DeskId } from './layout'

export interface DeskOptions {
  tier: Tier
  /** reduced motion: one still picture, springs jump, no dust, no warp */
  still: boolean
  crt: CrtData
  things: Things
  /** the object under the pointer or the keyboard changed, and where it is on screen (CSS px in the canvas) */
  onMark: (m: { id: string, x: number, y: number, w: number, h: number } | null) => void
  /** the first picture is on the canvas */
  onReady: () => void
  /** the sky it starts under; setSky moves it after */
  sky: Pick<Sky, 'at'>
  /** the rewind: 0 to 1 while it runs, and the time in Tokyo it shows (HH:MM) */
  onRewind: (k: number, jst: string) => void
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
  // 0 by day, 1 at night: how much the CRT and the lamp have the room
  let dark = 0
  const ctx: Ctx = {
    mats,
    reduce: o.still,
    invalidate: () => invalidate(),
    night: () => dark > 0.5,
    own: (...x) => owned.push(...x),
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
  // the desk lamp's light: off by day, the room's light at night
  const lamp = new SpotLight(new Color('#ffd29a'), 0, 320, 0.8, 1, 1.1)
  lamp.castShadow = q.lampShadow
  lamp.shadow.mapSize.set(2048, 2048)
  lamp.shadow.bias = -0.0006
  lamp.shadow.radius = 10
  lamp.shadow.focus = 0.7
  scene.add(lamp, lamp.target)

  // ---- what is on it ----
  const crt = buildCrt(ctx, o.crt)
  const rest = buildThings(ctx, o.things)
  const things: Thing[] = [crt, ...rest.list]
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

  // ---- the air: splat dust in the sun, a haze in front of the screen's glow ----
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
  const glowAt = new Vector3()
  const dust = buildDust(ctx, q.dust, beam, glowAt)
  if (dust)
    scene.add(dust.points)
  const warp = q.warp && !o.still
    ? buildWarp(renderer)
    : null

  // ---- where things stand, and the camera that takes them all in ----
  let layout = layoutFor(1, 1)
  let size = { w: 1, h: 1 }
  const target = new Vector3()
  // the camera's two places: over the whole desk, and leaning in to the screen while it is typed to
  const far = {
    at: new Vector3(),
    to: new Vector3(),
  }
  const near = {
    at: new Vector3(),
    to: new Vector3(),
  }
  const lean = spring(0)
  let lampPower = 5200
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
    const lampAt = rest.props.find(p => p.id === 'lamp')!
    lampAt.root.updateMatrixWorld(true)
    // the light goes where the shade looks
    lamp.position.copy(lampAt.head.getWorldPosition(new Vector3()))
    const axis = new Vector3(0, -1, 0).applyQuaternion(lampAt.head.getWorldQuaternion(new Quaternion()))
    lamp.target.position.copy(lamp.position).addScaledVector(axis, lamp.position.y / Math.max(0.2, -axis.y))
    // on a tall screen the lamp stands just out of the picture; its pool is laid, dimmer, where the things are
    lampPower = 5200
    lamp.angle = 0.8
    if (size.w / size.h < 1.2) {
      lamp.target.position.set(layout.phone.x - 4, 0, layout.phone.z + 12)
      lampPower = 1500
      lamp.angle = 0.5
    }
    glowAt.set(layout.crt.x, 22, layout.crt.z + 30)
    fit()
    far.at.copy(camera.position)
    far.to.copy(target)
    // the glass filling three quarters of the picture, seen from a little above
    crt.root.updateMatrixWorld(true)
    crt.root.localToWorld(near.to.set(0, 25.5, 18.6))
    const tall = size.w / size.h < 1.2
    const half = Math.tan(camera.fov * Math.PI / 360)
    const d = Math.max(11.6 / 0.6 / half, 15.6 / 0.8 / (half * camera.aspect))
    const el = 0.2
    near.at.set(Math.sin(layout.crt.r) * Math.cos(el), Math.sin(el), Math.cos(layout.crt.r) * Math.cos(el)).multiplyScalar(d).add(near.to)
    if (tall)
      near.at.y += 4
    pose()
  }
  const looking = new Vector3()
  function pose() {
    const k = lean.value
    camera.position.lerpVectors(far.at, near.at, k)
    looking.lerpVectors(far.to, near.to, k)
    camera.lookAt(looking)
    camera.updateMatrixWorld()
  }
  /** The camera above the front of the desk, looking down, as close as it can be with everything in the picture */
  function fit() {
    const tall = size.w / size.h < 1.2
    const el = (tall ? 50 : 31) * Math.PI / 180
    camera.aspect = size.w / size.h
    camera.fov = tall ? 30 : 24
    let x0 = Infinity
    let x1 = -Infinity
    let z0 = Infinity
    let z1 = -Infinity
    for (const t of things) {
      const s = layout[t.id]
      x0 = Math.min(x0, s.x - 20)
      x1 = Math.max(x1, s.x + 20)
      z0 = Math.min(z0, s.z - 14)
      z1 = Math.max(z1, s.z + 14)
    }
    x0 = Math.min(x0, layout.crt.x - 24)
    x1 = Math.max(x1, layout.crt.x + 24)
    target.set((x0 + x1) / 2, tall ? 6 : 12, (z0 + z1) / 2 + (tall ? 2 : 4))
    const dir = new Vector3(0, Math.sin(el), Math.cos(el))
    const pts: Vector3[] = []
    for (const x of [x0, x1]) {
      for (const z of [z0, z1]) {
        for (const y of [0, 44])
          pts.push(new Vector3(x, y, z))
      }
    }
    const v = new Vector3()
    const up = new Vector3()
    const at = (d: number) => {
      camera.position.copy(target).addScaledVector(dir, d)
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
    // as close as it can be, then the picture centred on what is in it, twice, since centring leaves room to come closer
    let d = 1200
    for (let pass = 0; pass < 2; pass++) {
      let lo = 40
      let hi = 1200
      for (let i = 0; i < 24; i++) {
        const m = (lo + hi) / 2
        at(m)
        const fits = pts.every((p) => {
          v.copy(p).project(camera)
          return Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.9
        })
        if (fits)
          hi = m
        else
          lo = m
      }
      d = hi
      at(d)
      let y0 = Infinity
      let y1 = -Infinity
      for (const p of pts) {
        v.copy(p).project(camera)
        y0 = Math.min(y0, v.y)
        y1 = Math.max(y1, v.y)
      }
      up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      target.addScaledVector(up, (y0 + y1) / 2 * d * Math.tan(camera.fov * Math.PI / 360))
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

  // ---- the sky: the time it shows glides on a spring (the dial is dragged, the minute turns), and the rewind runs that
  // same time back to the morning ----
  let rewindK = 0
  const t0 = +o.sky.at
  // minutes from t0
  const clock = spring(0)
  function setSky(s: Pick<Sky, 'at'>) {
    aim(clock, nearest((+s.at - t0) / 6e4, clock.value), o.still)
    invalidate()
  }
  const bg = new Color()
  scene.background = bg
  const hemiDay = new Color('#c9d4e4')
  const hemiNight = new Color('#2a3550')
  /** the time shown now, with the rewind taken off */
  const shownAt = () => rewoundAt(t0 + clock.value * 6e4, rewindK)
  function light() {
    const t = shownAt()
    const { elevation, azimuth } = sunAt(new Date(t))
    const s = roomSun(elevation, azimuth)
    sunDir.set(...s.dir)
    aimWindow(sunDir)
    sun.position.copy(sunDir).multiplyScalar(320)
    sun.target.position.set(0, 0, 0)
    sun.color.setRGB(...s.color)
    sun.intensity = s.intensity
    const day = 1.35 + Math.min(1, Math.max(0, (elevation - 5) / 25)) * 0.3
    hemi.intensity = day + (0.6 - day) * s.dark
    hemi.color.copy(hemiDay).lerp(hemiNight, s.dark)
    lamp.intensity = lampPower * s.lamp
    mats.lamp.emissiveIntensity = 1.6 * s.lamp
    renderer.toneMappingExposure = 1 + 0.15 * s.dark
    bg.set('#14110e').lerp(new Color('#050505'), s.dark)
    if (s.dark !== dark) {
      dark = s.dark
      crt.setNight(dark)
      rest.setNight(dark)
    }
    dust?.light(s.intensity / 4.2, s.color, beam)
    return jstOf(new Date(t))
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
    if (stepSpring(lean, 0.22, dt)) {
      moving = true
      pose()
    }
    if (stepSpring(clock, 0.6, dt))
      moving = true
    if (rw.value !== rewindK || moving) {
      rewindK = rw.value
      o.onRewind(rewindK, light())
    }
    const stir = dust && !o.still && now < dustUntil
    if (dust) {
      dust.step(stir ? dt : 0)
      dust.glow(crt.isOn()
        ? 0.7 + 0.9 * dark
        : 0, glowAt)
    }
    if (warp && rewindK > 0.001)
      warp.render(scene, camera, rewindK, now / 1000)
    else
      renderer.render(scene, camera)
    if (gap) {
      watch.frame(gap, moving
        ? 0
        : 1000 / 30, now)
    }
    mark()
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
  const corners = Array.from({ length: 8 }, () => new Vector3())
  let lastMark = ''
  function mark() {
    const id = lean.value > 0.5 && marked() === 'crt'
      ? null
      : marked()
    if (!id) {
      if (lastMark) {
        lastMark = ''
        o.onMark(null)
      }
      return
    }
    const t = byId.get(id as Thing['id'])!
    const box = boxOf(t)
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    let i = 0
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const p = corners[i++].set(x, y, z).project(camera)
          x0 = Math.min(x0, p.x)
          x1 = Math.max(x1, p.x)
          y0 = Math.min(y0, p.y)
          y1 = Math.max(y1, p.y)
        }
      }
    }
    const m = {
      id,
      x: (x0 + 1) / 2 * size.w,
      y: (1 - y1) / 2 * size.h,
      w: (x1 - x0) / 2 * size.w,
      h: (y1 - y0) / 2 * size.h,
    }
    const key = `${id}${Math.round(m.x)},${Math.round(m.y)},${Math.round(m.w)},${Math.round(m.h)}`
    if (key !== lastMark) {
      lastMark = key
      o.onMark(m)
    }
  }
  function boxOf(t: Thing) {
    // the cord and the light do not count toward where the thing is
    return rest.boxOf(t)
  }

  // ---- the hand ----
  const ray = new Raycaster()
  const ndc = new Vector2()
  function pick(e: { clientX: number, clientY: number }): { t: Thing, h: Hit } | null {
    const r = canvas.getBoundingClientRect()
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(things.map(t => t.root), true)
    for (const hit of hits) {
      let o: Object3D | null = hit.object
      let p = ''
      while (o && !byId.has(o.name as Thing['id'])) {
        if (!p && o.userData.part)
          p = o.userData.part
        o = o.parent
      }
      if (o) {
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
    const p = pick(e)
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
  function onDown(e: PointerEvent) {
    if (e.button !== 0)
      return
    const p = pick(e)
    if (!p)
      return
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
    aim(lifts.get(h.t.id)!, hovered === h.t.id || focused === h.t.id
      ? 0.9
      : 0, o.still)
    // a click on what was pressed: the press sinks the thing, so the pointer may be over another part of it by now
    if ((!h.moved || !h.drag) && pick(e)?.t === h.t)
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
  function onLeave() {
    if (!held) {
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

  return {
    /** the keyboard is on a thing's button: the marks go there and it lifts */
    focus(id: string | null) {
      if (focused && focused !== hovered)
        aim(lifts.get(focused as Thing['id'])!, 0, o.still)
      focused = id
      if (id)
        aim(lifts.get(id as Thing['id'])!, 0.9, o.still)
      invalidate()
    },
    activate(id: string) {
      byId.get(id as Thing['id'])?.activate()
      invalidate()
    },
    /** the screen is being typed to: the camera leans in to it, and back */
    lean(on: boolean) {
      aim(lean, on ? 1 : 0, o.still)
      if (o.still)
        pose()
      invalidate()
    },
    order: () => deskOrder(layout),
    setSky,
    hold,
    crt,
    printer: rest.printer,
    invalidate,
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
