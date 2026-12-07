// Everything on the desk: the payphone (Chat), the receipt printer (Daily), the prints (Photos), a stack of tapes (the
// latest posts), the floor plan (House), the mini (the agents running on it), the desk lamp on its own switch, and a pen.
import type { Ref } from 'vue'
import type { DailyPost } from '../../../api/daily/_shared'
import type { MachineRecord } from '../../logics/machine'
import type { PropId } from './layout'
import type { Ctx, Hit, Thing } from './thing'
import { BufferGeometry, CanvasTexture, Curve, CylinderGeometry, Euler, Group, LatheGeometry, LinearFilter, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, QuadraticBezierCurve3, Quaternion, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3 } from 'three'
import { dailyAt } from '../../../api/daily/_shared'
import { plan as housePlan } from '../../logics/heyanpo-plan'
import { PX } from '../../logics/house'
import { dailyText, jst, recordNo } from '../../logics/machine'
import { aim, shake, spring, stepSpring } from './ease'
import { canvasTex, HAND, hash, join, mesh, MONO, part, rbox } from './kit'
import { TOKEN } from './materials'
import { LONG_PRESS_MS } from './rewind'

export interface Photo { name: string, url: string, text?: string }

/** what opens in the page's window over the desk, to be read at full size: a print held up, the slip, a tape */
export type Reading
  = | { kind: 'print', photo: Photo, n: number, of: number }
    | { kind: 'slip', rows: { head: string, text: string, to: string }[] }
    | { kind: 'tape', record: MachineRecord }

export interface Things {
  /** the latest posts, newest first: the tapes */
  posts: MachineRecord[]
  daily: Ref<DailyPost[]>
  photos: Photo[]
  /** line 4 is ringing (machine.ts) */
  ringing: Ref<boolean>
  go: (path: string) => void
  /** the handset was lifted or put down; `answered` when it was ringing */
  phone: (up: boolean, answered: boolean) => void
  /** a number dialled with the handset up: the record it reaches, if any (as on the payphone, logics/bookcode.ts) */
  dial?: (d: string) => { no: number, path: string } | undefined
  /** what a thing shows under the marks: a tape's title, a room's name */
  label: (id: string, text: string) => void
  /** a long press on the phone holds the rewind, where there is no R to hold */
  hold: (on: boolean) => void
  read: (r: Reading) => void
  /** the agents running on the mini, counts and kinds only (now.ts); null before the first word or while it is down */
  agents: Readonly<Ref<{ n: number, kinds: Record<string, number> } | null>>
  /** the hero's CRT turns to its channel 4 */
  assets: () => void
  /** a finger, not a mouse: the lines say TAP */
  tap: boolean
  /** the printer printed an intercept for the hand that fed it, to be read in the page */
  fed?: (row: { head: string, text: string, to: string }) => void
  /** a thing made a sound (sound.ts's sfx) */
  sound?: (name: 'lift' | 'hangup' | 'dtmf' | 'feed' | 'tear' | 'paper' | 'tape' | 'press') => void
}

interface Prop { id: PropId, root: Group, head: Object3D }

/** A canvas texture to draw on again */
function liveTex(w: number, h: number) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const t = new CanvasTexture(cv)
  t.colorSpace = SRGBColorSpace
  t.minFilter = LinearFilter
  t.generateMipmaps = false
  t.anisotropy = 4
  return {
    t,
    c: cv.getContext('2d')!,
    w,
    h,
  }
}

/** A helix round a curve: the coiled cord of the handset */
class Coil extends Curve<Vector3> {
  constructor(public base: QuadraticBezierCurve3, public turns: number, public r: number) {
    super()
  }

  getPoint(t: number, out = new Vector3()) {
    const p = this.base.getPoint(t)
    const d = this.base.getTangent(t)
    const n1 = new Vector3(0, 0, 1).cross(d)
    if (n1.lengthSq() < 1e-4)
      n1.set(1, 0, 0)
    n1.normalize()
    const n2 = d.clone().cross(n1).normalize()
    const a = t * this.turns * Math.PI * 2
    return out.copy(p).addScaledVector(n1, Math.cos(a) * this.r).addScaledVector(n2, Math.sin(a) * this.r)
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Line 4: a payphone on a stand. The handset lifts on an arc with its coiled cord; the keys press in one by one; when the
// Machine calls, the bells shake it and its lamp blinks. A long press on it holds the rewind.
function buildPhone(ctx: Ctx, o: Things): Thing {
  const { mats } = ctx
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  const CX = 3.2
  const FZ = 3.2
  lift.add(mesh(join([
    {
      g: rbox(22, 1.4, 12, 0.6, 2),
    },
    {
      g: rbox(15, 30, 8, 1.8, 3),
      at: [CX, 1.4, -0.8],
    },
    // the cradle: two hooks on the left side the handset hangs on
    {
      g: rbox(3.2, 2.2, 4.6, 0.7, 2),
      at: [CX - 8.4, 25.5, 0.6],
    },
    {
      g: rbox(3.2, 2.2, 4.6, 0.7, 2),
      at: [CX - 8.4, 6.8, 0.6],
    },
  ]), mats.plastic))

  // the face, printed: its name, LINE 4, the frame of the keys
  const face = canvasTex(420, 840, (c, w, h) => {
    c.fillStyle = TOKEN.fill
    c.fillRect(0, 0, w, h)
    c.fillStyle = TOKEN.edgeK
    c.font = `600 30px ${MONO}`
    c.textBaseline = 'middle'
    c.fillText('PSEUDOYU', 34, 52)
    c.strokeStyle = 'rgba(59,54,45,0.55)'
    c.lineWidth = 2
    c.strokeRect(40, 318, w - 80, 352)
    c.font = `600 26px ${MONO}`
    c.textAlign = 'right'
    c.fillText('LINE 4', w - 34, h - 40)
    c.textAlign = 'left'
    c.font = `500 16px ${MONO}`
    c.fillStyle = 'rgba(59,54,45,0.8)'
    c.fillText('COINS', 40, h - 112)
    for (let i = 0; i < 2500; i++) {
      c.fillStyle = `rgba(0,0,0,${hash(i, 8) * 0.05})`
      c.fillRect(hash(i, 6) * w, hash(i, 7) * h, 1, 1)
    }
  })
  const faceMat = mats.printed(face, 0.6)
  ctx.own(face, faceMat)
  const faceM = mesh(new PlaneGeometry(14, 28), faceMat, '', false)
  faceM.position.set(CX, 16.4, FZ + 0.02)
  lift.add(faceM)

  // the LCD behind its window: LINE 4, the state, what was dialled
  const lcd = liveTex(360, 140)
  const lcdMat = new MeshStandardMaterial({
    map: lcd.t,
    roughness: 0.25,
    emissive: TOKEN.term,
    emissiveIntensity: 0.4,
  })
  ctx.own(lcd.t, lcdMat)
  const lcdM = mesh(new PlaneGeometry(11, 4.3), lcdMat, '', false)
  lcdM.position.set(CX, 24.4, FZ + 0.06)
  lift.add(lcdM)
  lift.add(mesh(join([
    {
      g: rbox(12.2, 0.6, 0.5, 0.2, 1),
      at: [CX, 26.6, FZ + 0.1],
    },
    {
      g: rbox(12.2, 0.6, 0.5, 0.2, 1),
      at: [CX, 21.6, FZ + 0.1],
    },
    {
      g: rbox(0.6, 5.6, 0.5, 0.2, 1),
      at: [CX - 5.8, 21.6, FZ + 0.1],
    },
    {
      g: rbox(0.6, 5.6, 0.5, 0.2, 1),
      at: [CX + 5.8, 21.6, FZ + 0.1],
    },
  ]), mats.ink, '', false))

  // the coin slot
  lift.add(mesh(join([
    {
      g: rbox(4.6, 2, 0.5, 0.3, 2),
      at: [CX + 3, 4.1, FZ],
    },
  ]), mats.metal, '', false))
  lift.add(mesh(rbox(3, 0.35, 0.3, 0.1, 1).translate(CX + 3, 4.95, FZ + 0.4), mats.ink, '', false))

  // the lamp at the top right: it blinks when the Machine calls
  const lampMat = mats.ledYellow.clone()
  ctx.own(lampMat)
  const lamp = mesh(new SphereGeometry(0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), lampMat, '', false)
  lamp.rotation.x = Math.PI / 2
  lamp.position.set(CX + 5.2, 29.2, FZ)
  lift.add(lamp)

  // keys, a digit printed on each
  const KEYS = '123456789*0#'
  const atlas = canvasTex(512, 384, (c) => {
    c.fillStyle = '#e6dfcc'
    c.fillRect(0, 0, 512, 384)
    c.fillStyle = TOKEN.edgeK
    c.font = `600 70px ${MONO}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i < 12; i++) c.fillText(KEYS[i], (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 68)
  })
  const keyMat = mats.printed(atlas, 0.5)
  ctx.own(atlas, keyMat)
  const keys: { g: Group, s: ReturnType<typeof spring> }[] = []
  for (let i = 0; i < 12; i++) {
    const g = new Group()
    const x = CX + (i % 3 - 1) * 3.6
    const y = 17.6 - Math.floor(i / 3) * 3
    g.position.set(x, y, FZ)
    g.add(mesh(rbox(2.9, 2.3, 1.2, 0.35, 2).translate(0, -1.15, 0), mats.plastic))
    const top = new PlaneGeometry(2.3, 1.8)
    const uv = top.attributes.uv
    const u0 = (i % 4) / 4
    const v0 = 1 - (Math.floor(i / 4) + 1) / 3
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * 0.25 * 0.84 + 0.02, v0 + uv.getY(k) / 3 * 0.84 + 0.02)
    const tm = mesh(top, keyMat, '', false)
    tm.position.z = 0.62
    g.add(tm)
    lift.add(part(g, `key.${KEYS[i]}`))
    keys.push({
      g,
      s: spring(0),
    })
  }

  // the handset, hanging in its cradle; the cord from the socket at the foot
  const handset = new Group()
  const hs = new Group()
  hs.add(mesh(join([
    {
      g: rbox(2.6, 15, 2.3, 1, 3),
      at: [0, -7.5, 0],
    },
    {
      g: rbox(4.4, 4.6, 3.2, 1.4, 3),
      at: [0, 6.2, 0.9],
    },
    {
      g: rbox(4.4, 4.6, 3.2, 1.4, 3),
      at: [0, -10.8, 0.9],
    },
  ]), mats.rubber))
  hs.add(mesh(join(Array.from({ length: 6 }, (_, i) => ({
    g: new CylinderGeometry(0.22, 0.22, 0.2, 8),
    at: [(i % 3 - 1) * 1, 8.4 - Math.floor(i / 3) * 1.1, 2.55] as [number, number, number],
    rot: [Math.PI / 2, 0, 0] as [number, number, number],
  }))), mats.ink, '', false))
  handset.add(hs)
  const REST = new Vector3(CX - 10.2, 16.2, 2.6)
  const UP = new Vector3(CX - 14, 30, 13)
  handset.position.copy(REST)
  lift.add(part(handset, 'handset'))
  const socket = new Vector3(CX - 6.2, 3.4, 1.6)
  const cord = new Mesh(new BufferGeometry(), mats.rubber)
  cord.castShadow = true
  cord.userData.nobox = true
  lift.add(part(cord, 'handset'))
  const up = spring(0)
  function coil() {
    const end = new Vector3(0, -12.6, 0.4).applyEuler(handset.rotation).add(handset.position)
    const mid = socket.clone().lerp(end, 0.5)
    mid.y = Math.min(socket.y, end.y) - 3.2 + up.value * 4
    mid.z += 2 + up.value * 4
    const base = new QuadraticBezierCurve3(socket, mid, end)
    const len = base.getLength()
    const turns = Math.round(len * 1.25)
    cord.geometry.dispose()
    cord.geometry = new TubeGeometry(new Coil(base, turns, 0.42), turns * 8, 0.15, 5)
  }
  let isUp = false
  coil()

  // ---- the LCD ----
  let dialed = ''
  let ringOn = false
  // what a call says over the digits: the record it reached, or that it reached nothing
  let said = ''
  function lcdText() {
    if (said)
      return said
    if (isUp && !dialed)
      return 'CONNECTED'
    if (!dialed)
      return ringOn ? 'RINGING' : '— — — —'
    if (dialed.slice(-3) === '911' || dialed.slice(-3) === '110')
      return 'NO. ONLY ME'
    if (dialed === '4')
      return 'LINE 4…'
    return dialed
  }
  function drawLcd() {
    const { c, w, h } = lcd
    c.fillStyle = TOKEN.term
    c.fillRect(0, 0, w, h)
    c.fillStyle = TOKEN.termDim
    c.font = `500 22px ${MONO}`
    c.textBaseline = 'middle'
    c.fillText('LINE 4', 20, 30)
    c.textAlign = 'right'
    c.fillText(isUp
      ? 'OFF HOOK'
      : ringOn ? 'CALLING' : 'ON HOOK', w - 20, 30)
    c.textAlign = 'left'
    c.fillStyle = ringOn && !isUp
      ? TOKEN.sel
      : TOKEN.termText
    c.font = `600 40px ${MONO}`
    c.fillText(lcdText(), 20, 92)
    lcd.t.needsUpdate = true
    ctx.invalidate()
  }
  drawLcd()

  let ringAt = 0
  let overPart: string | null = null
  let longT: ReturnType<typeof setTimeout> | undefined
  let rewound = false
  // a number dialled and left for a moment (or ended with #), handset up, is a call, as on the payphone: a record's
  // number shows its R-number and opens it
  let callT: ReturnType<typeof setTimeout> | undefined
  function call() {
    const d = dialed.replace(/#$/, '')
    if (!isUp || !/^\d+$/.test(d) || d === '0' || d === '4' || /(?:911|110)$/.test(d))
      return
    const r = o.dial?.(d)
    said = r
      ? recordNo(r.no)
      : 'IRRELEVANT'
    drawLcd()
    if (r)
      callT = setTimeout(() => o.go(r.path), 900)
  }
  function setUp(v: boolean) {
    o.sound?.(v ? 'lift' : 'hangup')
    isUp = v
    dialed = ''
    said = ''
    clearTimeout(callT)
    aim(up, v ? 1 : 0, ctx.reduce)
    const answered = v && ringOn
    if (answered)
      o.ringing.value = false
    o.phone(v, answered)
    drawLcd()
    say(overPart)
  }
  // what the pointer is on says what a click does there; it changes when the phone does
  function say(p: string | null) {
    overPart = p
    o.label('phone', p?.startsWith('key.')
      ? `DIAL ${p.slice(4)}`
      : isUp
        ? 'HANG UP'
        : ringOn ? 'PICK UP · LINE 4 IS RINGING' : 'PICK UP LINE 4')
  }

  return {
    id: 'phone',
    root,
    lift,
    step(dt, now) {
      let moving = stepSpring(up, 0.16, dt)
      const u = up.value
      handset.position.lerpVectors(REST, UP, u)
      handset.position.y += Math.sin(Math.PI * u) * 4
      handset.rotation.set(-0.55 * u, 0.3 * u, 0.42 * u)
      if (moving || !cord.geometry.attributes.position)
        coil()
      for (const k of keys) {
        if (stepSpring(k.s, 0.04, dt))
          moving = true
        k.g.position.z = FZ - k.s.value * 0.55
      }
      const ringing = o.ringing.value && !isUp
      if (ringing !== ringOn) {
        ringOn = ringing
        ringAt = now
        drawLcd()
        say(overPart)
      }
      if (ringOn) {
        // two bursts a ring, a ring every three seconds
        const t = (now - ringAt) % 3000
        const s = ctx.reduce
          ? 0
          : shake(t, 900, 22) + shake(t - 1100, 900, 22)
        lift.rotation.z = s * 0.035
        lift.position.x = s * 0.2
        lampMat.emissiveIntensity = Math.floor(now / 260) % 2
          ? 3
          : 0.2
        // the bursts move it; between them only the lamp blinks, on its own pace
        if (s !== 0)
          moving = true
      }
      else {
        lift.rotation.z = 0
        lift.position.x = 0
        lampMat.emissiveIntensity = isUp ? 1.6 : 0
      }
      return moving
    },
    pace(now) {
      if (!ringOn)
        return Infinity
      const t = (now - ringAt) % 3000
      const burst = t < 900 || (t > 1100 && t < 2000)
      return burst
        ? 1000 / 30
        : Math.min(260 - (now % 260), 3000 - t)
    },
    down(h) {
      rewound = false
      const k = keys[KEYS.indexOf(h.part.slice(4))]
      if (h.part.startsWith('key.') && k) {
        aim(k.s, 1)
      }
      else {
        longT = setTimeout(() => {
          rewound = true
          o.hold(true)
        }, LONG_PRESS_MS)
      }
      return false
    },
    click(h: Hit) {
      // the press that ran the rewind is not also a click
      if (rewound) {
        rewound = false
        return
      }
      if (h.part.startsWith('key.')) {
        const k = keys[KEYS.indexOf(h.part.slice(4))]
        aim(k.s, 0)
        o.sound?.('dtmf')
        dialed = (dialed + h.part.slice(4)).slice(-8)
        said = ''
        clearTimeout(callT)
        drawLcd()
        // line 4: it puts you through, the way the phone on /chat does
        if (dialed === '4' && !isUp) {
          setUp(true)
        }
        else if (isUp) {
          callT = setTimeout(call, dialed.endsWith('#')
            ? 0
            : 1500)
        }
      }
      else {
        setUp(!isUp)
      }
    },
    up() {
      for (const k of keys) aim(k.s, 0)
      clearTimeout(longT)
      if (rewound)
        o.hold(false)
    },
    activate: () => setUp(!isUp),
    dispose: () => {
      clearTimeout(longT)
      clearTimeout(callT)
    },
    over: say,
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Daily as a receipt printer: a slip feeds out of the slot and curls back; FEED prints the next intercept, a drag on the
// slip tears it off.

function buildPrinter(ctx: Ctx, o: Things): Thing {
  const { mats } = ctx
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  lift.add(mesh(join([
    {
      g: rbox(16, 8, 18, 1.8, 3),
    },
    {
      g: rbox(13, 1.4, 7, 0.6, 2),
      at: [0, 7.4, -4.8],
    },
  ]), mats.plastic))
  // the smoked lid over the roll, and the roll under it
  const smoke = mats.smoke.clone()
  smoke.transparent = true
  smoke.opacity = 0.62
  ctx.own(smoke)
  const lid = mesh(rbox(11.6, 0.5, 6, 0.25, 2), smoke, '', false)
  lid.position.set(0, 8.75, -4.8)
  lift.add(lid)
  lift.add(mesh(new CylinderGeometry(2.6, 2.6, 7.4, 24).rotateZ(Math.PI / 2).translate(0, 6.3, -4.8), mats.paper, '', false))
  // the slot, its serrated tear bar, the FEED button and the light
  const SLOT = new Vector3(0, 8.05, 2.4)
  lift.add(mesh(rbox(9.2, 0.3, 1.2, 0.1, 1).translate(SLOT.x, SLOT.y - 0.05, SLOT.z), mats.ink, '', false))
  lift.add(mesh(join(Array.from({ length: 22 }, (_, i) => ({
    g: rbox(0.32, 0.5, 0.3, 0.05, 1),
    at: [-4.2 + i * 0.4, 7.9, 3.25] as [number, number, number],
  }))), mats.metal, '', false))
  const plateTex = canvasTex(512, 200, (c, w, h) => {
    c.fillStyle = TOKEN.fill
    c.fillRect(0, 0, w, h)
    c.fillStyle = TOKEN.edgeK
    c.font = `600 34px ${MONO}`
    c.textBaseline = 'middle'
    c.fillText('PSEUDOYU', 26, 50)
    c.fillStyle = 'rgba(59,54,45,0.75)'
    c.font = `500 24px ${MONO}`
    c.fillText('DAILY · INTERCEPTS', 26, 92)
    c.font = `600 22px ${MONO}`
    c.fillStyle = TOKEN.edgeK
    c.fillText('FEED', 330, 150)
  })
  const plateMat = mats.printed(plateTex, 0.6)
  ctx.own(plateTex, plateMat)
  const plateM = mesh(new PlaneGeometry(14.6, 5.7), plateMat, '', false)
  plateM.position.set(0, 4.1, 9.02)
  lift.add(plateM)
  const feedBtn = new Group()
  feedBtn.position.set(4.4, 2.2, 9)
  feedBtn.add(mesh(rbox(3.6, 1.6, 1, 0.3, 2).translate(0, -0.8, 0), mats.plasticDeep))
  lift.add(part(feedBtn, 'feed'))
  const ledMat = mats.ledLamp.clone()
  ctx.own(ledMat)
  const led = mesh(new SphereGeometry(0.34, 12, 8), ledMat, '', false)
  led.position.set(6.6, 5.6, 9.05)
  lift.add(led)
  const feedS = spring(0)

  // ---- the slip ----
  const PPC = 40
  const MAXL = 46
  const sheet = liveTex(7.6 * PPC, MAXL * PPC)
  const slipMat = mats.printed(sheet.t, 0.95)
  ctx.own(sheet.t, slipMat)
  const N = 70
  const slipG = new PlaneGeometry(7.6, 1, 1, N)
  const slip = mesh(slipG, slipMat)
  lift.add(part(slip, 'slip'))
  slip.userData.nobox = true

  interface Row { head: string, body: string[], text: string, to: string }
  let rows: Row[] = []
  let length = 0.6
  let goal = 0.6
  let at = 0
  /** where on the canvas each row starts, in cm from the top (the slip's free end) */
  const HEAD = 3.6
  const rowH = (r: Row) => 1.2 + r.body.length * 0.85 + 0.6
  function paint() {
    const { c, w } = sheet
    c.fillStyle = '#f6f0df'
    c.fillRect(0, 0, w, sheet.h)
    c.fillStyle = '#2a2722'
    c.textBaseline = 'top'
    c.textAlign = 'center'
    c.font = `600 22px ${MONO}`
    c.fillText('@PSEUDOYULIFE', w / 2, 0.8 * PPC)
    c.font = `500 15px ${MONO}`
    c.fillText('INTERCEPTS · JST', w / 2, 1.6 * PPC)
    c.setLineDash([5, 4])
    c.strokeStyle = '#2a2722'
    c.beginPath()
    c.moveTo(14, 2.7 * PPC)
    c.lineTo(w - 14, 2.7 * PPC)
    c.stroke()
    c.setLineDash([])
    c.textAlign = 'left'
    let y = HEAD
    for (const r of rows) {
      c.font = `500 15px ${MONO}`
      c.fillStyle = '#6a6355'
      c.fillText(r.head, 14, y * PPC)
      c.font = `400 17px ${MONO}`
      c.fillStyle = '#1d1b17'
      r.body.forEach((l, i) => c.fillText(l, 14, (y + 1.1 + i * 0.85) * PPC))
      y += rowH(r)
    }
    sheet.t.needsUpdate = true
  }
  function wrap(t: string, n = 24) {
    const out: string[] = []
    let s = t
    while (s.length > n && out.length < 2) {
      out.push(s.slice(0, n))
      s = s.slice(n)
    }
    out.push(s.length > n
      ? `${s.slice(0, n - 1)}…`
      : s)
    return out
  }
  function fill() {
    goal = Math.min(MAXL - 1, HEAD + rows.reduce((a, r) => a + rowH(r), 0) + 0.4)
    paint()
    ctx.invalidate()
  }
  // `asked`: a hand fed it, not the two it prints by itself at the start
  function feed(asked = false) {
    const d = o.daily.value
    if (!d.length)
      return
    const p = d[at++ % d.length]
    const t = jst(p.datetime)
    const text = dailyText(p)
    const row = {
      head: `${t.slice(0, 10)} ${t.slice(11, 16)} · #${p.id}`,
      body: wrap(text),
      text,
      to: dailyAt(p.id),
    }
    rows.push(row)
    if (rows.length > 6)
      rows.shift()
    fill()
    if (asked) {
      o.sound?.('feed')
      o.fed?.({ head: row.head, text, to: row.to })
    }
  }
  function shape() {
    // up out of the slot leaning toward you, then curling back over itself as it gets long
    const p = slipG.attributes.position
    const uv = slipG.attributes.uv
    let x = SLOT.y
    let z = SLOT.z
    let a = -0.32
    const ds = length / N
    for (let i = 0; i <= N; i++) {
      const s = i * ds
      for (let k = 0; k < 2; k++) {
        const j = (N - i) * 2 + k
        p.setXYZ(j, k
          ? 3.8
          : -3.8, x, z)
        uv.setXY(j, k, 1 - (length - s) / MAXL)
      }
      a += Math.max(0, s - 2.5) * 0.0105 * ds
      x += Math.cos(a) * ds
      z -= Math.sin(a) * ds
    }
    p.needsUpdate = true
    uv.needsUpdate = true
    slipG.computeVertexNormals()
    slipG.computeBoundingSphere()
  }

  // a torn slip flies off and fades
  let torn: { m: Mesh, mat: MeshStandardMaterial, t0: number } | null = null
  function tear() {
    if (length < HEAD + 1)
      return
    o.sound?.('tear')
    const mat = slipMat.clone()
    mat.transparent = true
    const m = new Mesh(slipG.clone(), mat)
    lift.add(m)
    torn = {
      m,
      mat,
      t0: performance.now(),
    }
    rows = []
    length = 0.6
    goal = 0.6
    fill()
    shape()
    // a fresh strip, and the next intercept on it
    setTimeout(feed, ctx.reduce ? 0 : 700, true)
  }

  let tug = 0
  let slipDown = false
  return {
    id: 'printer',
    root,
    lift,
    step(dt, now) {
      let moving = stepSpring(feedS, 0.05, dt)
      feedBtn.position.z = 9 - feedS.value * 0.5
      if (!rows.length && o.daily.value.length && !torn) {
        feed()
        feed()
      }
      ledMat.emissiveIntensity = o.daily.value.length ? 2 : 0
      if (length !== goal || tug) {
        // about 6 cm a second, the head stepping as it goes
        const v = ctx.reduce
          ? 1e3
          : 6 * (0.75 + 0.25 * Math.sin(now / 40))
        length = length < goal
          ? Math.min(goal, length + v * dt)
          : Math.max(goal, length - v * 3 * dt)
        moving = true
      }
      shape()
      slip.position.y = tug * 0.4
      if (torn) {
        const k = (now - torn.t0) / 700
        torn.m.position.set(k * 6, 1.5 + k * 14, -k * 8)
        torn.m.rotation.set(-k * 0.8, 0, k * 0.5)
        torn.mat.opacity = Math.max(0, 1 - k)
        if (k >= 1) {
          lift.remove(torn.m)
          torn.m.geometry.dispose()
          torn.mat.dispose()
          torn = null
        }
        moving = true
      }
      return moving
    },
    down(h) {
      if (h.part === 'feed')
        aim(feedS, 1)
      slipDown = h.part === 'slip'
      return slipDown
    },
    drag(dx, dy) {
      // pull it up or away and it gives at the tear bar
      tug = Math.min(1, Math.hypot(dx, dy) / 50)
      if (Math.hypot(dx, dy) > 46) {
        tug = 0
        slipDown = false
        tear()
      }
      ctx.invalidate()
    },
    up() {
      tug = 0
      aim(feedS, 0)
    },
    click(h) {
      if (h.part === 'slip') {
        if (rows.length) {
          o.read({
            kind: 'slip',
            rows: rows.map(({ head, text, to }) => ({ head, text, to })),
          })
        }
      }
      else {
        aim(feedS, 0)
        feed(true)
      }
    },
    over(p) {
      o.label('printer', p === 'slip'
        ? `DRAG TO TEAR · ${o.tap ? 'TAP' : 'CLICK'} TO READ`
        : 'FEED THE NEXT INTERCEPT')
    },
    cursor: p => (p === 'slip'
      ? 'grab'
      : 'pointer'),
    activate: () => feed(true),
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The prints: a little pile of photos. The top one is picked up and held toward you, and the page's window shows it at
// full size; closing that puts it back under the pile, and another one comes to the top.
function buildPrints(ctx: Ctx, o: Things): Thing {
  const { mats } = ctx
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  const list = o.photos.slice(0, 4)
  const PW = 8.8
  const PH = 10.7
  interface Print { g: Group, s: ReturnType<typeof spring>, y: ReturnType<typeof spring>, i: number, off: [number, number, number] }
  const prints: Print[] = list.map((ph, i) => {
    const front = liveTex(352, 428)
    const draw = (im?: HTMLImageElement) => {
      const { c, w, h } = front
      c.fillStyle = '#f4f0e6'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#1c1a17'
      c.fillRect(20, 20, w - 40, w - 40)
      if (im) {
        const s = Math.max((w - 40) / im.width, (w - 40) / im.height)
        c.save()
        c.beginPath()
        c.rect(20, 20, w - 40, w - 40)
        c.clip()
        c.filter = 'sepia(0.18) saturate(0.85) contrast(1.05)'
        c.drawImage(im, 20 + (w - 40 - im.width * s) / 2, 20 + (w - 40 - im.height * s) / 2, im.width * s, im.height * s)
        c.restore()
      }
      c.fillStyle = '#3a3a52'
      c.font = `500 28px ${HAND}`
      c.fillText(ph.name, 26, h - 34)
      front.t.needsUpdate = true
      ctx.invalidate()
    }
    draw()
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.decoding = 'async'
    im.onload = () => draw(im)
    im.src = ph.url
    const fm = mats.printed(front.t, 0.7)
    ctx.own(front.t, fm)
    const g = new Group()
    g.add(mesh(rbox(PW, 0.08, PH, 0.04, 1), mats.paper))
    const f = mesh(new PlaneGeometry(PW, PH).rotateX(-Math.PI / 2), fm, '', false)
    f.position.y = 0.085
    g.add(f)
    lift.add(part(g, `print.${i}`))
    return {
      g,
      s: spring(0),
      y: spring(0),
      i,
      off: [(hash(i, 41) - 0.5) * 3.2, 0, (hash(i, 42) - 0.5) * 2.6] as [number, number, number],
    }
  })
  /** bottom first */
  let order = prints.map((_, i) => i)
  let upI = -1
  function restack(now = false) {
    order.forEach((pi, k) => aim(prints[pi].y, k * 0.11 + 0.02, now || ctx.reduce))
  }
  restack(true)
  const topI = () => order[order.length - 1]
  // what the pointer is on says what a click does there; it changes when the pile does
  let overP: string | null = null
  function say(p: string | null) {
    overP = p
    const i = p
      ? +p.slice(6)
      : topI()
    o.label('prints', upI === i
      ? 'PUT IT BACK'
      : i === topI()
        ? 'PICK IT UP'
        : 'TO THE TOP')
  }
  function pick(i: number) {
    o.sound?.('paper')
    if (upI >= 0) {
      // put back at the bottom of the pile
      aim(prints[upI].s, 0, ctx.reduce)
      order = [
        upI,
        ...order.filter(x => x !== upI),
      ]
      upI = -1
      restack()
    }
    else if (i === topI()) {
      upI = i
      aim(prints[i].s, 1, ctx.reduce)
      o.read({
        kind: 'print',
        photo: list[i],
        n: i + 1,
        of: o.photos.length,
      })
    }
    else {
      order = [
        ...order.filter(x => x !== i),
        i,
      ]
      restack()
    }
    say(overP)
    ctx.invalidate()
  }
  return {
    id: 'prints',
    root,
    lift,
    step(dt) {
      let moving = false
      for (const p of prints) {
        moving = stepSpring(p.s, 0.14, dt) || moving
        moving = stepSpring(p.y, 0.08, dt) || moving
        const u = p.s.value
        const k = order.indexOf(p.i)
        const r = (hash(p.i, 43) - 0.5) * 0.5
        // picked up, it is held low and toward you, facing you, clear of the printer behind
        p.g.position.set(p.off[0] * (1 - u), p.y.value + u * 8 + Math.sin(Math.PI * u) * 2, p.off[2] * (1 - u) + u * 9)
        p.g.rotation.set(u * 1.0, r * (1 - u), 0)
        p.g.renderOrder = k
      }
      return moving
    },
    click(h) {
      pick(+h.part.slice(6) || 0)
    },
    over: say,
    activate: () => pick(upI >= 0
      ? upI
      : topI()),
    shut() {
      if (upI >= 0)
        pick(upI)
    },
    // the pile, a print at a time: → puts the held one back under it and picks up the next; ← takes the one at the
    // bottom (the one just put back) up again, and the held one goes down where it was
    turn(d) {
      if (upI < 0)
        return
      if (d > 0) {
        pick(upI)
        return pick(topI())
      }
      aim(prints[upI].s, 0, ctx.reduce)
      upI = -1
      const b = order[0]
      order = [
        ...order.slice(1),
        b,
      ]
      restack()
      pick(b)
    },
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The tapes: the latest posts as a stack of cassettes. A hand on the stack fans them up toward you, faces to you, each
// one far enough above the next to point at (44px at least); the one under it comes forward, and a click shows its
// label in the page's window, with the way in.
function buildTapes(ctx: Ctx, o: Things): Thing {
  const { mats } = ctx
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  const posts = o.posts.slice(0, 5)
  const TW = 10.2
  const TD = 6.4
  const TH = 1.25
  const tapes = posts.map((r, i) => {
    const tex = canvasTex(512, 384, (c, w) => {
      // the top label
      c.fillStyle = '#2c2a27'
      c.fillRect(0, 0, w, 384)
      c.fillStyle = '#efe7d2'
      c.fillRect(30, 26, w - 60, 200)
      c.fillStyle = '#c9c1ac'
      c.fillRect(30, 26, w - 60, 34)
      c.fillStyle = '#2a2722'
      c.font = `600 22px ${MONO}`
      c.textBaseline = 'middle'
      c.fillText(`${recordNo(r.no)}`, 44, 44)
      c.textAlign = 'right'
      c.fillText(r.date.slice(0, 10), w - 44, 44)
      c.textAlign = 'left'
      c.fillStyle = '#23304f'
      c.font = `500 34px ${HAND}`
      const t = r.title
      c.fillText(t.slice(0, 20), 44, 104)
      if (t.length > 20) {
        c.fillText(t.slice(20, 40) + (t.length > 40
          ? '…'
          : ''), 44, 150)
      }
      // the window and the two hubs
      c.fillStyle = '#141311'
      c.fillRect(140, 172, 232, 44)
      for (const x of [196, 316]) {
        c.fillStyle = '#e8e2d2'
        c.beginPath()
        c.arc(x, 194, 15, 0, Math.PI * 2)
        c.fill()
      }
      // the spine, at the foot of the canvas
      c.fillStyle = '#efe7d2'
      c.fillRect(0, 320, w, 64)
      c.fillStyle = '#2a2722'
      c.font = `600 26px ${MONO}`
      c.fillText(`${recordNo(r.no)}  ${t.slice(0, 26)}`, 14, 352)
    })
    const lab = mats.printed(tex, 0.7)
    ctx.own(tex, lab)
    const g = new Group()
    g.add(mesh(rbox(TW, TH, TD, 0.25, 2), mats.smoke))
    const top = new PlaneGeometry(TW - 0.3, TD - 0.4).rotateX(-Math.PI / 2)
    const uv = top.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - 320 / 384 + uv.getY(k) * 320 / 384)
    const tm = mesh(top, lab, '', false)
    tm.position.y = TH + 0.005
    const spine = new PlaneGeometry(TW - 0.2, TH * 0.7)
    const su = spine.attributes.uv
    for (let k = 0; k < su.count; k++) su.setY(k, su.getY(k) * 64 / 384)
    const sm = mesh(spine, lab, '', false)
    sm.position.set(0, TH / 2, TD / 2 + 0.01)
    g.add(tm, sm)
    // newest on top
    const k = posts.length - 1 - i
    g.position.set((hash(i, 51) - 0.5) * 1.2, k * TH, (hash(i, 52) - 0.5) * 0.8)
    g.rotation.y = (hash(i, 53) - 0.5) * 0.14
    lift.add(part(g, `tape.${i}`))
    return {
      g,
      r,
      s: spring(0),
      x: g.position.x,
      y: g.position.y,
      z: g.position.z,
      ry: g.rotation.y,
      fan: new Vector3(),
    }
  })
  let over = -1
  const fan = spring(0)
  const STEP = 48
  // and as big as it takes for each face to reach the next, so there is no gap to fall through
  let big = 1
  const top = new Vector3()
  const toYou = new Vector3()
  const up = new Vector3()
  const at = new Vector3()
  const face = new Quaternion()
  const inv = new Quaternion()
  const stand = new Quaternion()
  const e = new Euler()
  const TURN = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)
  return {
    id: 'tapes',
    root,
    lift,
    step(dt) {
      let moving = stepSpring(fan, 0.1, dt)
      const f = fan.value
      if (f > 0) {
        // fanned: a column over the stack, brought toward the camera, each tape a step up and a little further back
        const cam = ctx.camera
        top.set(0, posts.length * TH, 0)
        lift.localToWorld(top)
        toYou.copy(cam.position).sub(top).normalize()
        up.set(0, 1, 0).applyQuaternion(cam.quaternion)
        top.addScaledVector(toYou, 9)
        const s = Math.max(STEP / ctx.pxPerCm(top), TH * 1.4)
        big = Math.max(1, s / (TD * 0.8))
        lift.getWorldQuaternion(inv).invert()
        face.copy(inv).multiply(cam.quaternion).multiply(TURN)
        // the newest at the front, lowest
        tapes.forEach((t, i) => {
          t.fan.copy(top).addScaledVector(up, (i - (tapes.length - 1) / 2 + 1) * s).addScaledVector(toYou, -i * (TH * big + 0.3))
          lift.worldToLocal(t.fan)
        })
        toYou.transformDirection(lift.matrixWorld.clone().invert())
      }
      // the one picked comes most of the way out toward you, squared up, its front lifted off the one below; in the fan,
      // a little toward you
      for (const t of tapes) {
        moving = stepSpring(t.s, 0.08, dt) || moving
        const k = t.s.value
        t.g.position.set(t.x, t.y + k * 0.35, t.z + k * 5.6 * (1 - f))
        t.g.scale.setScalar(1 + (big - 1) * f)
        e.set(-k * 0.07, t.ry * (1 - k), 0)
        if (f > 0) {
          at.copy(t.fan).addScaledVector(toYou, k * 1.2)
          t.g.position.lerp(at, f)
          t.g.quaternion.slerpQuaternions(stand.setFromEuler(e), face, f)
        }
        else {
          t.g.rotation.copy(e)
        }
      }
      return moving
    },
    over(p) {
      const i = p
        ? +p.slice(5)
        : -1
      aim(fan, p
        ? 1
        : 0, ctx.reduce)
      if (i === over)
        return
      over = i
      tapes.forEach((t, k) => aim(t.s, k === i
        ? 1
        : 0, ctx.reduce))
      const t = tapes[i] ?? tapes[0]
      if (t)
        o.label('tapes', `${recordNo(t.r.no)} · ${t.r.title}`)
      ctx.invalidate()
    },
    click(h) {
      const t = tapes[+h.part.slice(5)] ?? tapes[0]
      if (t) {
        o.sound?.('tape')
        o.read({ kind: 'tape', record: t.r })
      }
    },
    activate() {
      if (tapes[0]) {
        o.sound?.('tape')
        o.read({ kind: 'tape', record: tapes[0].r })
      }
    },
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The floor plan: heyanpo's plan on a sheet taped to the desk. A room lights up under the pointer; a click opens /house
// at that room.
function buildPlan(ctx: Ctx, o: Things): Thing {
  const { mats } = ctx
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  const SW = 21
  const SD = 29.7
  const PPC = 28
  const sheet = liveTex(SW * PPC, SD * PPC)
  // the plan picture is drawn at this scale and place on the sheet
  const S = 1.86
  const OX = (sheet.w - 295 * S) / 2
  const OY = 64
  const toPic = (x: number, y: number) => [OX + (PX.x + x * PX.cm) * S, OY + (PX.y + y * PX.cm) * S]
  const paths = housePlan.rooms.map(r => ({
    r,
    p: new Path2D(r.d),
  }))
  let img: HTMLImageElement | null = null
  let yu: HTMLImageElement | null = null
  let lit: string | null = null
  function paint() {
    const { c, w, h } = sheet
    c.fillStyle = '#f1ead7'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#2a2722'
    c.font = `600 17px ${MONO}`
    c.textBaseline = 'middle'
    c.fillText('HEYANPO · 2LDK', 22, 30)
    c.textAlign = 'right'
    c.fillText('SHEET 1/1', w - 22, 30)
    c.textAlign = 'left'
    if (img) {
      c.imageSmoothingEnabled = false
      c.drawImage(img, OX, OY, 295 * S, 420 * S)
    }
    c.save()
    c.setTransform(S * PX.cm, 0, 0, S * PX.cm, OX + PX.x * S, OY + PX.y * S)
    for (const { r, p } of paths) {
      if (r.id !== lit)
        continue
      c.fillStyle = 'rgba(242,224,42,0.42)'
      c.fill(p)
      c.lineWidth = 3 / (S * PX.cm)
      c.strokeStyle = '#1d1b17'
      c.stroke(p)
    }
    c.restore()
    // the admin, at the door, in its white box
    if (yu) {
      const [x, y] = toPic(294, 44)
      c.drawImage(yu, x - 14, y - 20, 28, 34)
      c.strokeStyle = '#ffffff'
      c.lineWidth = 2
      c.strokeRect(x - 18, y - 24, 36, 42)
      c.fillStyle = '#ffffff'
      c.fillRect(x - 18, y - 40, 50, 16)
      c.fillStyle = '#0e0e0d'
      c.font = `600 11px ${MONO}`
      c.fillText('ADMIN', x - 15, y - 32)
    }
    c.fillStyle = '#2a2722'
    c.font = `500 15px ${MONO}`
    const name = housePlan.rooms.find(r => r.id === lit)?.name
    c.fillText(name
      ? `${name} · ${o.tap ? 'TAP' : 'CLICK'} TO OPEN`
      : `${o.tap ? 'TAP' : 'CLICK'} A ROOM`, 22, h - 26)
    c.textAlign = 'right'
    c.fillText('/HOUSE', w - 22, h - 26)
    c.textAlign = 'left'
    sheet.t.needsUpdate = true
    ctx.invalidate()
  }
  const load = (src: string, k: (i: HTMLImageElement) => void) => {
    const i = new Image()
    i.onload = () => {
      k(i)
      paint()
    }
    i.src = src
  }
  load('/assets/house/plan.png', (i) => {
    img = i
  })
  load('/assets/house/yu.png', (i) => {
    yu = i
  })
  paint()
  const mat = mats.printed(sheet.t, 0.92)
  ctx.own(sheet.t, mat)
  const g = new PlaneGeometry(SW, SD, 8, 10).rotateX(-Math.PI / 2)
  {
    // the sheet lies almost flat: its corners lift a little off the wood
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (SW / 2)
      const z = p.getZ(i) / (SD / 2)
      p.setY(i, 0.06 + (x * x * z * z) ** 2 * 0.5 + Math.max(0, z) ** 4 * 0.25)
    }
    g.computeVertexNormals()
  }
  const sheetM = mesh(g, mat)
  lift.add(part(sheetM, 'sheet'))
  // masking tape over the two top corners
  const tape = (x: number, z: number, r: number) => {
    const m = mesh(new PlaneGeometry(6, 2).rotateX(-Math.PI / 2), mats.tape, '', false)
    m.position.set(x, 0.32, z)
    m.rotation.y = r
    lift.add(m)
  }
  tape(-SW / 2 + 1.4, -SD / 2 + 1.2, 0.7)
  tape(SW / 2 - 1.4, -SD / 2 + 1.3, -0.62)

  const hitUv = new Vector2()
  function roomAt(point: Vector3) {
    const l = sheetM.worldToLocal(point.clone())
    hitUv.set((l.x + SW / 2) / SW * sheet.w, (l.z + SD / 2) / SD * sheet.h)
    const c = sheet.c
    c.save()
    c.setTransform(S * PX.cm, 0, 0, S * PX.cm, OX + PX.x * S, OY + PX.y * S)
    const hit = paths.find(({ p }) => c.isPointInPath(p, hitUv.x, hitUv.y))
    c.restore()
    return hit?.r
  }
  let hoverRoom: string | null = null
  return {
    id: 'plan',
    root,
    lift,
    step: () => false,
    over(p, pt) {
      const r = p && pt
        ? roomAt(pt)
        : undefined
      const id = r?.id ?? null
      if (id !== lit) {
        lit = id
        hoverRoom = id
        paint()
      }
      o.label('plan', r
        ? `${r.name} · OPEN IN /HOUSE`
        : `${o.tap ? 'TAP' : 'CLICK'} A ROOM`)
    },
    click(h) {
      const r = roomAt(h.point)
      o.go(r
        ? `/house?room=${r.id}`
        : '/house')
    },
    activate: () => o.go(hoverRoom
      ? `/house?room=${hoverRoom}`
      : '/house'),
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The desk lamp: the room's light, on its own switch, a small toggle on the front of its base that glows faintly while
// the lamp is off, so a hand finds it in the dark. A press anywhere on the lamp flips it; the sky never does. And a pen,
// which carries nothing but light and life.
const PILOT = 0.9
function buildLamp(ctx: Ctx): Thing & { head: Object3D } {
  const { mats } = ctx
  // dark green-grey enamel, so the moonlight still finds its edges at night
  const enamel = mats.tint('#3b3f38', 0.38)
  const inside = mats.tint('#efe6d2', 0.8)
  // lit from the bulb while on: the rim of the shade glows
  inside.emissive.set('#ffd9a0')
  // the toggle's tip: ivory by day, a faint warm point in the dark while the lamp is off
  const pilot = mats.tint('#e9e0cc', 0.4)
  pilot.emissive.set('#ffc98a')
  ctx.own(enamel, inside, pilot)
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
  // the switch: a metal plate on the base's rim where it faces the wide desk's camera, its lever leaning toward the
  // front when on and back when off
  const sw = new Group()
  sw.position.set(3.7, 1.6, 1.9)
  sw.rotation.y = 1.1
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
  const j2 = new Group()
  j2.position.set(0, arm1, 0)
  j2.rotation.z = a2
  j2.add(mesh(new SphereGeometry(0.8, 12, 8), mats.metal))
  j2.add(mesh(new CylinderGeometry(0.4, 0.4, arm2, 10).translate(0, arm2 / 2, 0), enamel))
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
  return {
    id: 'lamp',
    root,
    lift,
    head: at,
    step(dt) {
      aim(lev, ctx.lampOn()
        ? 1
        : 0, ctx.reduce)
      const moving = stepSpring(lev, 0.05, dt)
      show()
      return moving
    },
    click: () => ctx.switchLamp(),
    activate: () => ctx.switchLamp(),
  }
}

function buildPen(ctx: Ctx): Prop {
  const { mats } = ctx
  const root = new Group()
  const body = mesh(join([
    {
      g: new CylinderGeometry(0.45, 0.45, 11, 14),
      at: [0, 0, 0],
    },
    {
      g: new CylinderGeometry(0.45, 0.12, 1.6, 14),
      at: [0, -6.3, 0],
    },
  ]), mats.ink)
  const cap = mesh(join([
    {
      g: new CylinderGeometry(0.5, 0.5, 3.6, 14),
      at: [0, 6.2, 0],
    },
    {
      g: rbox(0.25, 3, 0.4, 0.1, 1),
      at: [0, 4.6, 0.55],
    },
  ]), mats.metal)
  const g = new Group()
  g.add(body, cap)
  g.rotation.x = Math.PI / 2
  g.position.y = 0.48
  root.add(g)
  return { id: 'pen', root, head: g }
}

// ---------------------------------------------------------------------------------------------------------------------
// The mini: a small aluminium box with a row of lights on its front, one for each agent running on it, off when none
// is. The lights only show which are on; their slow breath is the page's (glows: CSS over the canvas, no frames)
const LEDS = 8
export function agentsLine(a: Things['agents']['value']) {
  if (!a?.n)
    return 'ALL ASSETS IDLE'
  const kinds = Object.entries(a.kinds).filter(([, n]) => n > 0).map(([k, n]) => `${k.toUpperCase()} ${n}`)
  return [`${a.n} ${a.n === 1
    ? 'AGENT'
    : 'AGENTS'} RUNNING`, ...kinds].join(' · ')
}
function buildMini(ctx: Ctx, o: Things): Thing {
  const { mats } = ctx
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  // bead-blasted: a light matte grey, which reads as aluminium where there is no sky in it to mirror
  const alu = mats.metal.clone()
  alu.color.set('#d2d3cf')
  alu.metalness = 0.15
  alu.roughness = 0.42
  const off = mats.ink
  const on = mats.ledLamp.clone()
  on.emissiveIntensity = 2
  const W = 12.7
  const H = 3.6
  const FOOT_H = 0.3
  lift.add(mesh(new CylinderGeometry(5.2, 5.2, FOOT_H, 40).translate(0, FOOT_H / 2, 0), mats.ink, '', false))
  lift.add(mesh(rbox(W, H, W, 0.9, 3).translate(0, FOOT_H, 0), alu))
  // its front: the name, small, and the row of lights to the right of it
  const tex = canvasTex(512, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    c.fillStyle = 'rgba(46,46,43,0.85)'
    c.font = `600 40px ${MONO}`
    c.textBaseline = 'middle'
    c.fillText('MINI · ASSETS', 4, h / 2 + 2)
  })
  const label = mats.printed(tex, 0.6)
  label.transparent = true
  ctx.own(alu, on, tex, label)
  const plate = mesh(new PlaneGeometry(5.6, 0.7), label, '', false)
  plate.position.set(-2.6, FOOT_H + H / 2, W / 2 + 0.02)
  lift.add(plate)
  const leds: Mesh[] = []
  for (let i = 0; i < LEDS; i++) {
    const m = mesh(rbox(0.42, 0.42, 0.12, 0.1, 1), off, '', false)
    m.position.set(1.4 + i * 0.62, FOOT_H + H / 2 - 0.21, W / 2 - 0.04)
    lift.add(m)
    leds.push(m)
  }
  let lit = -1
  const at = new Vector3()
  return {
    id: 'mini',
    root,
    lift,
    step() {
      const n = Math.min(LEDS, o.agents.value?.n ?? 0)
      if (n !== lit) {
        lit = n
        leds.forEach((m, i) => (m.material = i < n
          ? on
          : off))
        o.label('mini', agentsLine(o.agents.value))
      }
      return false
    },
    glows: () => leds.slice(0, Math.max(0, lit)).map(m => m.getWorldPosition(at).clone()),
    over: () => o.label('mini', agentsLine(o.agents.value)),
    click: () => o.assets(),
    activate: () => o.assets(),
  }
}

// ---------------------------------------------------------------------------------------------------------------------
export function buildThings(ctx: Ctx, o: Things) {
  const phone = buildPhone(ctx, o)
  const printer = buildPrinter(ctx, o)
  const prints = buildPrints(ctx, o)
  const tapes = buildTapes(ctx, o)
  const plan = buildPlan(ctx, o)
  const lamp = buildLamp(ctx)
  const list: Thing[] = [
    lamp,
    phone,
    printer,
    prints,
    tapes,
    plan,
    buildMini(ctx, o),
  ]
  const props = [
    buildPen(ctx),
  ]
  return {
    list,
    props,
    /** where the lamp's light comes from: inside its shade, looking where it looks */
    lampHead: lamp.head,
    step: (_dt: number, _now: number) => false,
    pace: (_now: number) => Infinity,
    dispose() {},
  }
}

export type Built = ReturnType<typeof buildThings>
