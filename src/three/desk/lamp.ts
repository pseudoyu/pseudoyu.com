// The desk lamp: the room's light, on its own switch, a small toggle on the front of its base that glows faintly while
// the lamp is off, so a hand finds it in the dark. A press anywhere on the lamp flips it; the sky never does. Its own
// file, free of the page, so the tests can stand it on the desk and look at it.
import type { Ctx, Thing } from './thing'
import { CylinderGeometry, Group, LatheGeometry, MeshBasicMaterial, Object3D, SphereGeometry, Vector2, Vector3 } from 'three'
import { aim, spring, stepSpring } from './ease'
import { join, mesh, part, rbox } from './kit'

const PILOT = 0.9
const UP = new Vector3(0, 1, 0)
export function buildLamp(ctx: Ctx): Thing & { head: Object3D, face: () => void } {
  const { mats } = ctx
  // dark green-grey enamel, so the moonlight still finds its edges at night
  const enamel = mats.tint('#3b3f38', 0.38)
  const inside = mats.tint('#efe6d2', 0.8)
  // lit from the bulb while on: the rim of the shade glows
  inside.emissive.set('#ffd9a0')
  // the toggle's tip: ivory by day, a faint warm point in the dark while the lamp is off
  const pilot = mats.tint('#e9e0cc', 0.4)
  pilot.emissive.set('#ffc98a')
  // the arms are pencil thin: a sleeve round each, never drawn and not counted in the picture's frame, gives a finger
  // something to land on
  const grip = new MeshBasicMaterial({ visible: false })
  ctx.own(enamel, inside, pilot, grip)
  const sleeve = (len: number) => {
    const m = mesh(new CylinderGeometry(2, 2, len, 8).translate(0, len / 2, 0), grip, '', false)
    m.userData.nobox = true
    return part(m, 'arm')
  }
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  const arm1 = 26
  const arm2 = 23
  const a1 = 0.32
  const a2 = -1.05
  lift.add(mesh(join([
    {
      g: new CylinderGeometry(6, 6.6, 1.6, 40),
      at: [0, 0.8, 0],
    },
    {
      g: new CylinderGeometry(1.1, 1.3, 1.6, 16),
      at: [0, 2.2, 0],
    },
  ]), enamel))
  // the switch: a metal plate on the base's rim, its lever leaning toward the front when on and back when off. The base
  // is round, so the plate goes to whichever side of it faces the camera, however the lamp is turned (face)
  const sw = new Group()
  sw.add(mesh(rbox(3, 0.6, 2.2, 0.25, 2), mats.metal, '', false))
  const lever = new Group()
  lever.position.y = 0.55
  lever.add(mesh(new CylinderGeometry(0.26, 0.32, 1.8, 10).translate(0, 0.9, 0), mats.metal, '', false))
  const tip = mesh(new SphereGeometry(0.55, 14, 10), pilot, '', false)
  tip.position.y = 1.9
  lever.add(tip)
  sw.add(lever)
  lift.add(part(sw, 'switch'))
  const j1 = new Group()
  j1.position.set(0, 2.8, 0)
  j1.rotation.z = -a1
  j1.add(mesh(new CylinderGeometry(0.45, 0.45, arm1, 10).translate(0, arm1 / 2, 0), enamel))
  j1.add(sleeve(arm1))
  const j2 = new Group()
  j2.position.set(0, arm1, 0)
  j2.rotation.z = a2
  j2.add(mesh(new SphereGeometry(0.8, 12, 8), mats.metal))
  j2.add(mesh(new CylinderGeometry(0.4, 0.4, arm2, 10).translate(0, arm2 / 2, 0), enamel))
  j2.add(sleeve(arm2))
  const head = new Group()
  head.position.set(0, arm2, 0)
  head.rotation.z = 1.8
  const shade = new LatheGeometry([
    new Vector2(1.4, 0),
    new Vector2(2.2, -1),
    new Vector2(4.4, -6),
    new Vector2(5.4, -7.6),
    new Vector2(5.3, -7.8),
  ], 32)
  const sh = mesh(shade, enamel)
  // the light sits inside it: it would only cast its own shade on everything
  sh.castShadow = false
  head.add(sh)
  // its white inside, lit by the bulb (the same curve, a little smaller, facing in)
  const lining = mesh(new LatheGeometry([
    new Vector2(5.2, -7.7),
    new Vector2(4.3, -6),
    new Vector2(2.1, -1),
    new Vector2(1.3, 0),
  ], 32), inside, '', false)
  head.add(lining)
  const bulb = mesh(new SphereGeometry(2, 16, 10), mats.lamp, '', false)
  bulb.position.y = -5.2
  head.add(bulb)
  const at = new Object3D()
  at.position.y = -6
  head.add(at)
  j2.add(head)
  j1.add(j2)
  lift.add(j1)
  const lev = spring(ctx.lampOn()
    ? 1
    : 0)
  const show = () => {
    lever.rotation.x = -0.5 + lev.value
    pilot.emissiveIntensity = PILOT * (1 - lev.value)
    inside.emissiveIntensity = 0.7 * lev.value
  }
  show()
  const face = () => {
    sw.position.set(0, 1.6, 4.16).applyAxisAngle(UP, -root.rotation.y)
    sw.rotation.y = -root.rotation.y
  }
  face()
  return {
    id: 'lamp',
    root,
    lift,
    head: at,
    face,
    step(dt) {
      aim(lev, ctx.lampOn()
        ? 1
        : 0, ctx.reduce)
      const moving = stepSpring(lev, 0.05, dt)
      show()
      return moving
    },
    click: () => ctx.switchLamp(),
    oneTap: true,
    activate: () => ctx.switchLamp(),
  }
}
