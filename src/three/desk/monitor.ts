import type { BufferGeometry } from 'three'
// The CRT, the desk's hero: a beige moulded case with a thick bezel, curved glass that holds the window, vents, screws,
// two knobs with detents, channel buttons, degauss and power. Its picture is a canvas drawn in IBM Plex Mono and laid
// on the glass by one shader (barrel, scanlines, phosphor glow, colour fringes at the edges, the roll, the collapse).
import type { Ref } from 'vue'
import type { DailyPost } from '../../../api/daily/_shared'
import type { Terminal } from '../../logics/crt'
import type { Ctx, Hit, Thing } from './thing'
import { BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Group, LinearFilter, Mesh, PlaneGeometry, PointLight, ShaderMaterial, Shape, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3 } from 'three'
import { CAMS } from '../../logics/house'
import { dailyText, jst } from '../../logics/machine'
import { aim, detent, spring, stepSpring } from './ease'
import { canvasTex, HAND, hash, join, mesh, MONO, part, rbox, taper } from './kit'
import { TOKEN } from './materials'

export interface CrtData {
  term: Terminal
  daily: Ref<DailyPost[]>
  /** the hidden textarea has the keyboard */
  focused: () => boolean
  /** hand it the keyboard */
  focus: () => void
  /** a long press on power: the rewind, on a phone */
  hold: (on: boolean) => void
  /** says the channel and power to whoever reads the screen aloud */
  status: (text: string) => void
  /** what the marks say for the part under the pointer, or '' for the whole set */
  label: (text: string) => void
}

// the case, in cm: the front housing, the glass in its hole, the control strip under it
const W = 44
const H = 40
const BASE = 1.2
const FRONT = 21.2
const HOLE = { w: 32, h: 24, y: 25.5, r: 2.6 }
const GLASS = {
  w: 31.2,
  h: 23.2,
  z: 18.6,
  bulge: 1.3,
}
const PANEL = {
  w: 38,
  h: 6.2,
  y: 6.4,
  z: FRONT + 0.5,
}
// x of each control on the strip
const X = {
  plate: -15.4,
  bright: -8.6,
  vhold: -3.9,
  ch: [0.9, 3.2, 5.5, 7.8],
  degauss: 11.7,
  led: 14.6,
  power: 16.9,
}
const BRIGHT_STOPS = 11
const VHOLD_STOPS = 9

function roundRect(s: Shape | import('three').Path, w: number, h: number, r: number, cx = 0, cy = 0) {
  const x = cx - w / 2
  const y = cy - h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

/** UVs from 0 to 1 across the geometry's front, so a texture's rim is the part's rim */
function fitUv(g: BufferGeometry) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y))
  return g
}

/** A plate with a rounded hole, bevelled front and back */
function holed(w: number, h: number, r: number, hole: { w: number, h: number, r: number, y: number }, depth: number, bevel: number, cy: number) {
  const s = roundRect(new Shape(), w, h, r, 0, cy)
  const p = new Shape()
  roundRect(p, hole.w, hole.h, hole.r, 0, hole.y)
  s.holes.push(p)
  return fitUv(new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  }))
}

const VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vView;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uOn;       // 0 dark glass, 1 a picture
uniform float uCollapse; // 0 whole, 0.6 a line, 1 a dot, 1.5 gone
uniform float uBright;
uniform float uRoll;
uniform float uDegauss;
uniform float uFlick;
uniform float uDay;
uniform float uTime;
varying vec2 vUv;
varying vec3 vView;

float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}

vec3 pic(vec2 uv) {
  return texture2D(map, uv).rgb;
}

void main() {
  vec2 c = vUv * 2. - 1.;
  float r2 = dot(c, c);
  // the tube's curve: the picture bulges toward its middle
  vec2 uv = c * (1. + 0.045 * r2) * 0.5 + 0.5;
  // degauss: the picture swims and its colours slide apart, then settle
  uv.x += sin(uv.y * 22. + uTime * 46.) * 0.012 * uDegauss;
  uv.y += sin(uv.x * 9. + uTime * 31.) * 0.006 * uDegauss;
  // vertical hold off centre: the picture rolls, a black bar where it wraps
  float ry = fract(uv.y + uRoll);
  float bar = uRoll != 0. ? smoothstep(0., .03, ry) * smoothstep(1., .985, ry) : 1.;
  uv.y = ry;
  // power off: down to a line, then to a dot
  float sy = mix(1., .008, smoothstep(0., .6, uCollapse));
  float sx = mix(1., .012, smoothstep(.6, 1., uCollapse));
  vec2 q = (uv - .5) / vec2(sx, sy) + .5;
  float inPic = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
  // colour fringes only toward the edges, where a real tube's convergence goes
  vec2 off = (q - .5) * r2 * .006 + vec2(.004, 0.) * uDegauss;
  vec3 col = vec3(pic(q + off).r, pic(q).g, pic(q - off).b);
  // phosphor glow: the picture's light bleeding a little around itself
  vec2 px = vec2(1. / 768., 1. / 576.) * 2.5;
  vec3 glow = pic(q + vec2(px.x, 0.)) + pic(q - vec2(px.x, 0.)) + pic(q + vec2(0., px.y)) + pic(q - vec2(0., px.y));
  col += glow * .09 * (.6 + uBright);
  col *= .55 + uBright * .9;
  // scanlines, three screen pixels apart whatever the size on screen
  float per = max(fwidth(vUv.y), 1e-5) * 3.;
  col *= .8 + .2 * sin(vUv.y / per * 6.2832);
  col *= 1. - uFlick;
  float white = smoothstep(.25, .6, uCollapse);
  col = mix(col, vec3(1.25, 1.22, 1.15), white);
  float fade = 1. - smoothstep(1., 1.5, uCollapse);
  col *= inPic * bar * fade * uOn;
  // the glass itself: dark, a little green, darker toward its rounded corners
  float d = box(c * vec2(1.333, 1.), vec2(1.333, 1.), .16);
  float edge = smoothstep(.0, -.08, d);
  vec3 glass = vec3(.016, .02, .022);
  col = (col + glass) * mix(.35, 1., smoothstep(.0, -.35, d));
  // the window across the room, held in the curve: a soft slanted patch at the top left, out of focus, by day
  vec2 w = vUv - vec2(.2, .8) + c * r2 * .03;
  w.x += w.y * .45;
  float pane = smoothstep(.07, -.03, box(w, vec2(.09, .1), .05));
  float streak = smoothstep(.06, .0, abs(vUv.x * .8 + vUv.y - 1.32)) * smoothstep(.2, .7, vUv.y);
  float sheen = smoothstep(.9, .0, length((vUv - vec2(.2, .85)) * vec2(1., 1.6))) * .05;
  vec3 refl = vec3(1., .86, .66) * (pane * .07 + streak * .025 + sheen) * uDay + vec3(.5, .6, .9) * sheen * .3 * (1. - uDay);
  col += refl;
  gl_FragColor = vec4(col * edge, 1.);
  #include <colorspace_fragment>
}`

export interface Crt extends Thing {
  light: PointLight
  /** 0 by day, 1 at night: the glow takes the room */
  setNight: (n: number) => void
  /** the terminal's lines or the typed command changed */
  dirty: () => void
  setCh: (n: number, cam?: number) => void
  /** "can you hear me?" across the whole glass, a line at a time */
  hear: (lines: string[]) => void
  isOn: () => boolean
}

export function buildCrt(ctx: Ctx, data: CrtData): Crt {
  const { mats } = ctx
  const root = new Group()
  const lift = new Group()
  root.add(lift)
  root.name = 'crt'

  // ---- the case ----
  const housing = rbox(W, H, 14.6, 2.4, 4)
  housing.translate(0, BASE, 11)
  const rear = taper(rbox(38, 33, 23, 3.2, 4), 0.6, 20)
  rear.translate(0, BASE + 3.4, -7.5)
  const vents = Array.from({ length: 11 }, (_, i) => ({
    g: rbox(0.7, 0.4, 8.4, 0.2, 1),
    at: [-11 + i * 2.2, BASE + H - 0.25, 10] as [number, number, number],
  }))
  const sideVents = Array.from({ length: 6 }, (_, i) => [-1, 1].map(s => ({
    g: rbox(0.4, 0.55, 7, 0.2, 1),
    at: [s * (W / 2 - 0.15), 22 + i * 1.6, 8] as [number, number, number],
  }))).flat()
  lift.add(mesh(join([
    { g: housing },
    { g: rear },
  ]), mats.plastic))
  lift.add(mesh(join([
    ...vents,
    ...sideVents,
  ]), mats.ink, '', false))

  const plate = holed(W - 0.6, H - 0.6, 2.4, HOLE, 2.2, 0.6, BASE + H / 2)
  plate.translate(0, 0, FRONT - 2.8)
  lift.add(part(mesh(plate, mats.plastic), 'body'))

  // the black gasket the glass sits in
  const gs = roundRect(new Shape(), HOLE.w + 0.6, HOLE.h + 0.6, HOLE.r, 0, HOLE.y)
  const gh = new Shape()
  roundRect(gh, GLASS.w - 0.6, GLASS.h - 0.6, 2.2, 0, HOLE.y)
  gs.holes.push(gh)
  const gasket = new ExtrudeGeometry(gs, { depth: 1.6, bevelEnabled: false, curveSegments: 10 })
  gasket.translate(0, 0, GLASS.z - 0.6)
  lift.add(mesh(fitUv(gasket), mats.rubber, '', false))

  // screws: four on the plate, the slot turned any way
  const screw = (x: number, y: number, a: number) => [
    {
      g: new CylinderGeometry(0.5, 0.55, 0.3, 14),
      at: [x, y, FRONT + 0.15] as [number, number, number],
      rot: [Math.PI / 2, 0, 0] as [number, number, number],
    },
    {
      g: rbox(0.9, 0.12, 0.12, 0.04, 1),
      at: [x, y - 0.06, FRONT + 0.27] as [number, number, number],
      rot: [0, 0, a] as [number, number, number],
    },
  ]
  lift.add(mesh(join([
    ...screw(-W / 2 + 2.2, H + BASE - 2.2, 0.4),
    ...screw(W / 2 - 2.2, H + BASE - 2.2, 1.3),
    ...screw(-W / 2 + 2.2, 11.4, 2.1),
    ...screw(W / 2 - 2.2, 11.4, 0.9),
  ]), mats.metal, '', false))

  // feet, and the mains cord out of the back, off the desk
  const feet = [
    [-17, 16],
    [17, 16],
    [-14, -14],
    [14, -14],
  ].map(([x, z]) => ({
    g: new CylinderGeometry(1.3, 1.4, BASE, 16),
    at: [x, BASE / 2, z] as [number, number, number],
  }))
  const cord = new TubeGeometry(new CatmullRomCurve3([
    new Vector3(4, 9, -18.5),
    new Vector3(5, 5, -22),
    new Vector3(7, 0.45, -26),
    new Vector3(16, 0.45, -36),
    new Vector3(30, 0.45, -70),
  ]), 40, 0.42, 8)
  lift.add(mesh(join(feet), mats.rubber))
  const cordM = mesh(cord, mats.rubber)
  cordM.userData.nobox = true
  lift.add(cordM)

  // ---- the control strip, its labels printed on it ----
  const pw = 1024
  const ph = Math.round(pw * PANEL.h / PANEL.w)
  const pxX = (x: number) => (x + PANEL.w / 2) / PANEL.w * pw
  const pxY = (y: number) => (1 - y / PANEL.h) * ph
  const panelTex = canvasTex(pw, ph, (c) => {
    c.fillStyle = TOKEN.fill
    c.fillRect(0, 0, pw, ph)
    // the name plate
    c.fillStyle = '#1d1b17'
    c.fillRect(pxX(X.plate - 3.3), pxY(4.5), pxX(3.3) - pxX(-3.3), pxY(1.7) - pxY(4.5))
    c.fillStyle = TOKEN.termText
    c.font = `600 25px ${MONO}`
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillText('PSEUDOYU', pxX(X.plate), pxY(3.55))
    c.fillStyle = TOKEN.termDim
    c.font = `500 15px ${MONO}`
    c.fillText('MODEL 4', pxX(X.plate), pxY(2.35))
    c.fillStyle = TOKEN.edgeK
    c.font = `600 15px ${MONO}`
    c.fillText('BRIGHT', pxX(X.bright), pxY(0.8))
    c.fillText('V-HOLD', pxX(X.vhold), pxY(0.8))
    X.ch.forEach((x, i) => c.fillText(String(i + 1), pxX(x), pxY(5.2)))
    c.fillText('CH', pxX(X.ch[0] - 1.9), pxY(2.75))
    c.fillText('DEGAUSS', pxX(X.degauss), pxY(5.2))
    c.fillText('POWER', pxX(X.power), pxY(5.2))
    // tick marks round the knobs, one a stop
    const ticks = (x: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = (-135 + 270 * i / (n - 1)) * Math.PI / 180
        const r0 = 2.15
        const r1 = i === 0 || i === n - 1 || (n % 2 && i === (n - 1) / 2)
          ? 2.6
          : 2.4
        c.strokeStyle = TOKEN.edgeK
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(pxX(x + Math.sin(a) * r0), pxY(3.45 + Math.cos(a) * r0))
        c.lineTo(pxX(x + Math.sin(a) * r1), pxY(3.45 + Math.cos(a) * r1))
        c.stroke()
      }
    }
    ticks(X.bright, BRIGHT_STOPS)
    ticks(X.vhold, VHOLD_STOPS)
    grain(c)
  })
  function grain(c: CanvasRenderingContext2D) {
    for (let i = 0; i < 3000; i++) {
      c.fillStyle = `rgba(0,0,0,${hash(i, 3) * 0.05})`
      c.fillRect(hash(i, 1) * pw, hash(i, 2) * ph, 1, 1)
    }
  }
  const panelMat = mats.printed(panelTex, 0.6)
  ctx.own(panelTex, panelMat)
  const panel = rbox(PANEL.w, PANEL.h, 1, 0.3, 2)
  panel.translate(0, PANEL.y - PANEL.h / 2, FRONT)
  lift.add(part(mesh(panel, panelMat), 'body'))

  // knobs: a knurled skirt, a cap, a cream line that says where it points
  function knob(name: string, x: number) {
    const g = new Group()
    g.position.set(x, PANEL.y - PANEL.h / 2 + 3.45, PANEL.z)
    const skirt = new CylinderGeometry(1.75, 1.9, 1.3, 40, 1)
    const p = skirt.attributes.position
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i))
      const k = 1 + 0.035 * Math.sign(Math.sin(a * 20))
      p.setX(i, p.getX(i) * k)
      p.setZ(i, p.getZ(i) * k)
    }
    skirt.computeVertexNormals()
    const turn = new Group()
    turn.add(mesh(join([
      {
        g: skirt,
        at: [0, 0.65, 0],
      },
      {
        g: new CylinderGeometry(1.45, 1.6, 0.35, 32),
        at: [0, 1.45, 0],
      },
    ]), mats.rubber))
    turn.add(mesh(rbox(0.28, 0.12, 1.25, 0.05, 1).translate(0, 1.6, -0.75), mats.paper, '', false))
    turn.rotation.x = Math.PI / 2
    const holder = new Group()
    holder.add(turn)
    g.add(part(holder, name))
    lift.add(g)
    return holder
  }
  const knobB = knob('knob.b', X.bright)
  const knobV = knob('knob.v', X.vhold)

  // push buttons: the channels, degauss, and the power rocker
  const btnY = PANEL.y - PANEL.h / 2 + 2.7
  // each has an unseen hit area as wide as its place on the strip and the strip's height, so the small ones can be hit
  // from across the desk
  function button(name: string, x: number, w: number, h: number, hitW: number, mat = mats.plastic) {
    const g = new Group()
    g.position.set(x, btnY, PANEL.z - 0.2)
    g.add(mesh(rbox(w, h, 1, 0.25, 2).translate(0, -h / 2, 0), mat))
    const hit = new Mesh(new BoxGeometry(hitW, PANEL.h - 0.4, 2), mat)
    hit.position.set(0, PANEL.y - btnY, 0.6)
    hit.visible = false
    g.add(hit)
    lift.add(part(g, name))
    return g
  }
  const chBtns = X.ch.map((x, i) => button(`ch.${i + 1}`, x, 1.9, 1.7, 2.3))
  const degaussBtn = button('degauss', X.degauss, 3.2, 1.5, 3.8, mats.plasticDeep)
  const powerBtn = button('power', X.power, 2.3, 2.6, 3.2, mats.plasticDark)
  const led = mesh(new SphereGeometry(0.32, 12, 8), mats.ledGreen, '', false)
  led.position.set(X.led, btnY + 0.2, PANEL.z + 0.05)
  lift.add(led)

  // the sticky note on the bezel, in Yu's hand; its bottom curls off the plastic
  const noteTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#f4ecd0'
    c.fillRect(0, 0, w, h)
    const g = c.createLinearGradient(0, 0, 0, 40)
    g.addColorStop(0, 'rgba(120,100,60,0.12)')
    g.addColorStop(1, 'rgba(120,100,60,0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, 40)
    c.fillStyle = '#23304f'
    c.textAlign = 'center'
    c.font = `600 52px ${HAND}`
    c.fillText('type', w / 2 - 8, 104)
    c.fillText('help', w / 2 + 6, 160)
    c.strokeStyle = '#23304f'
    c.lineWidth = 4
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(70, 196)
    c.quadraticCurveTo(52, 226, 22, 234)
    c.moveTo(22, 234)
    c.lineTo(38, 220)
    c.moveTo(22, 234)
    c.lineTo(40, 240)
    c.stroke()
  })
  const noteMat = mats.printed(noteTex, 0.92)
  ctx.own(noteTex, noteMat)
  const noteG = new PlaneGeometry(6.6, 6.6, 6, 6)
  {
    const p = noteG.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = (3.3 - p.getY(i)) / 6.6
      p.setZ(i, v > 0.55
        ? (v - 0.55) ** 2 * 2.6
        : 0)
    }
    noteG.computeVertexNormals()
  }
  const note = mesh(noteG, noteMat)
  note.position.set(14.4, 37.6, FRONT + 0.32)
  note.rotation.z = -0.13
  lift.add(part(note, 'note'))

  // ---- the glass and its picture ----
  const SW = 768
  const SH = 576
  const cv = document.createElement('canvas')
  cv.width = SW
  cv.height = SH
  const g2 = cv.getContext('2d')!
  const screenTex = new CanvasTexture(cv)
  screenTex.colorSpace = SRGBColorSpace
  screenTex.minFilter = LinearFilter
  screenTex.generateMipmaps = false
  const u = {
    map: { value: screenTex },
    uOn: { value: 1 },
    uCollapse: { value: 0 },
    uBright: { value: 0.5 },
    uRoll: { value: 0 },
    uDegauss: { value: 0 },
    uFlick: { value: 0 },
    uDay: { value: 1 },
    uTime: { value: 0 },
  }
  const screenMat = new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG })
  ctx.own(screenTex, screenMat)
  const glassG = new PlaneGeometry(GLASS.w, GLASS.h, 32, 24)
  {
    const p = glassG.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (GLASS.w / 2)
      const y = p.getY(i) / (GLASS.h / 2)
      p.setZ(i, GLASS.bulge * (1 - (x * x + y * y) / 2))
    }
    glassG.computeVertexNormals()
  }
  const glass = new Mesh(glassG, screenMat)
  glass.position.set(0, HOLE.y, GLASS.z)
  lift.add(part(glass, 'screen'))

  // its cool light on the desk and on what stands beside it
  const light = new PointLight(new Color('#7f9ee8'), 0, 140, 1.2)
  light.position.set(0, HOLE.y - 4, FRONT + 10)
  lift.add(light)

  // ---- state ----
  let on = true
  let ch = 1
  let cam = 0
  const bright = spring(0.5)
  const vhold = spring(0)
  let brightV = 0.5
  let vholdV = 0
  const collapse = spring(0)
  let degaussAt = -1e9
  let roll = 0
  let night = 0
  let dirty = true
  let lastDraw = 0
  let flickUntil = 0
  const press: Record<string, ReturnType<typeof spring>> = {}
  for (const n of [
    'ch.1',
    'ch.2',
    'ch.3',
    'ch.4',
    'degauss',
    'power',
  ])
    press[n] = spring(0)

  // channel 2 reveals a row at a time; 4 is static with a line in it now and then; "can you hear me?" fills the glass
  let dailyShown = 0
  let dailyAt = 0
  let hear: { lines: string[], at: number } | null = null
  const camImgs = CAMS.map((c) => {
    const im = new Image()
    im.src = c.src
    im.onload = () => {
      if (ch === 3)
        mark()
    }
    return im
  })
  const GHOST = ['NOTHING ON THIS CHANNEL', 'THE TAPE IS STILL RUNNING']
  const noise = document.createElement('canvas')
  noise.width = 192
  noise.height = 144
  const nc = noise.getContext('2d')!
  const nimg = nc.createImageData(192, 144)

  function mark() {
    dirty = true
    ctx.invalidate()
  }

  function bg() {
    const g = g2.createRadialGradient(SW / 2, SH * 0.45, 20, SW / 2, SH / 2, SW * 0.7)
    g.addColorStop(0, '#13265a')
    g.addColorStop(0.55, TOKEN.term)
    g.addColorStop(1, '#060d22')
    g2.fillStyle = g
    g2.fillRect(0, 0, SW, SH)
  }
  const COL: Record<string, string> = { d: TOKEN.termDim, ok: TOKEN.ok }
  const CW = 17
  const LH = 38
  const PAD = 34
  const COLS = Math.floor((SW - PAD * 2) / CW)
  // at a space where there is one; a two-column line (help) carries on under its second column
  function wrap(t: string, first: number) {
    const m = /^\S+(?: \S+)?\s{2,}/.exec(t)
    const hang = m && m[0].length < COLS / 2
      ? m[0].length
      : 0
    const out: string[] = []
    let s = t
    let n = COLS - first
    while (s.length > n) {
      let cut = s.lastIndexOf(' ', n)
      if (cut <= hang)
        cut = n
      out.push(s.slice(0, cut))
      s = ' '.repeat(hang) + s.slice(cut).trimStart()
      n = COLS
    }
    out.push(s)
    return out
  }
  function text(t: string, x: number, y: number, color: string) {
    g2.fillStyle = color
    g2.fillText(t, x, y)
  }

  function drawTerm(now: number) {
    g2.font = `400 28px ${MONO}`
    g2.textBaseline = 'alphabetic'
    g2.textAlign = 'left'
    const lines: { t: string, c: string, x: number }[][] = []
    for (const l of data.term.lines.value) {
      const typed = l.p ? 3 : 0
      wrap(l.t + (l.bar
        ? `  ${l.bar}`
        : ''), typed).forEach((t, i) => {
        const first = l.p && i === 0
        lines.push([
          ...(first
            ? [
                { t: '>#', c: TOKEN.sel, x: PAD },
              ]
            : []),
          { t, c: COL[l.c || ''] || TOKEN.termText, x: PAD + (first
            ? CW * 3
            : 0) },
        ])
      })
    }
    // bottom up, above the prompt
    const maxRows = Math.floor((SH - PAD * 2 - LH * 1.6) / LH)
    let y = SH - PAD - LH * 1.6
    for (const line of lines.slice(-maxRows).reverse()) {
      for (const r of line) text(r.t, r.x, y, r.c)
      y -= LH
    }
    // the prompt
    const py = SH - PAD
    text('>#', PAD, py, TOKEN.sel)
    const cmd = data.term.cmd.value.slice(-(COLS - 5))
    text(cmd, PAD + CW * 3, py, TOKEN.termText)
    const blink = !data.focused() || Math.floor(now / 530) % 2 === 0
    if (blink) {
      g2.fillStyle = data.focused()
        ? TOKEN.sel
        : 'rgba(242,224,42,0.45)'
      g2.fillRect(PAD + CW * (3 + cmd.length), py - 24, CW - 1, 30)
    }
  }

  function drawDaily(now: number) {
    g2.font = `500 19px ${MONO}`
    g2.textAlign = 'left'
    text('CH 2 · INTERCEPTS · @pseudoyulife', PAD, PAD + 4, TOKEN.termDim)
    const rows = data.daily.value.slice(0, 11)
    if (!rows.length) {
      g2.font = `400 20px ${MONO}`
      text('NO SIGNAL. THE CHANNEL IS QUIET.', PAD, PAD + 50, TOKEN.termDim)
      return
    }
    if (now - dailyAt > (ctx.reduce ? 0 : 420) && dailyShown < rows.length) {
      dailyShown++
      dailyAt = now
    }
    g2.font = `400 25px ${MONO}`
    rows.slice(0, dailyShown).forEach((p, i) => {
      const at = jst(p.datetime)
      const y = PAD + 56 + i * 38
      text(`${at.slice(5, 10)} ${at.slice(11, 16)}`, PAD, y, TOKEN.termDim)
      text(dailyText(p).slice(0, COLS - 13), PAD + CW * 12.5, y, TOKEN.termText)
    })
  }

  function drawCam(now: number) {
    const c = CAMS[cam]
    const im = camImgs[cam]
    if (im.complete && im.naturalWidth) {
      g2.filter = 'grayscale(0.55) contrast(1.15) brightness(0.9)'
      g2.drawImage(im, 0, 0, SW, SH)
      g2.filter = 'none'
    }
    g2.fillStyle = 'rgba(12,26,61,0.38)'
    g2.fillRect(0, 0, SW, SH)
    g2.strokeStyle = TOKEN.termText
    g2.lineWidth = 2
    g2.font = `600 13px ${MONO}`
    for (const b of c.boxes) {
      const x = b.x / 100 * SW
      const y = b.y / 100 * SH
      g2.strokeRect(x, y, b.w / 100 * SW, b.h / 100 * SH)
      const tw = g2.measureText(b.t).width + 10
      g2.fillStyle = TOKEN.termText
      g2.fillRect(x - 1, y - 20, tw, 20)
      text(b.t, x + 4, y - 5, TOKEN.term)
    }
    g2.font = `500 17px ${MONO}`
    text(`CAM 0${c.n} · ${c.room}`, PAD, PAD + 6, TOKEN.termText)
    g2.textAlign = 'right'
    text('REC', SW - PAD, PAD + 6, TOKEN.termText)
    text(`${c.n}/${CAMS.length} · 3 FOR NEXT`, SW - PAD, SH - PAD + 4, TOKEN.termText)
    g2.textAlign = 'left'
    const stamp = `${jst(new Date(Date.now()).toISOString()).slice(0, 19).replace('T', ' ')} JST`
    text(stamp, PAD, SH - PAD + 4, TOKEN.termText)
    if (Math.floor(now / 700) % 2 === 0) {
      g2.fillStyle = TOKEN.termText
      g2.beginPath()
      g2.arc(SW - PAD - 52, PAD, 6, 0, Math.PI * 2)
      g2.fill()
    }
  }

  function drawStatic(now: number) {
    const d = nimg.data
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.random() * 200 | 0
      d[i] = v * 0.85
      d[i + 1] = v * 0.9
      d[i + 2] = v
      d[i + 3] = 255
    }
    nc.putImageData(nimg, 0, 0)
    g2.imageSmoothingEnabled = true
    g2.drawImage(noise, 0, 0, SW, SH)
    const k = Math.floor(now / 2600)
    if (now % 2600 > 700 && now % 2600 < 1600) {
      g2.fillStyle = 'rgba(6,13,34,0.75)'
      g2.fillRect(0, SH / 2 - 26, SW, 44)
      g2.font = `500 19px ${MONO}`
      g2.textAlign = 'center'
      text(GHOST[k % 2], SW / 2, SH / 2 + 3, TOKEN.termText)
      g2.textAlign = 'left'
    }
  }

  // each line of "can you hear me?" holds the glass this long
  const HEAR_MS = 750
  function drawHear(now: number) {
    const h = hear!
    const i = Math.floor((now - h.at) / HEAR_MS)
    if (i >= h.lines.length) {
      const said = h.lines
      hear = null
      data.term.type(said)
      return drawTerm(now)
    }
    g2.fillStyle = '#060d22'
    g2.fillRect(0, 0, SW, SH)
    const t = h.lines[i]
    const size = t.length > 22
      ? 34
      : 52
    g2.font = `600 ${size}px ${MONO}`
    g2.textAlign = 'center'
    g2.textBaseline = 'middle'
    const fadeIn = Math.min(1, (now - h.at - i * HEAR_MS) / 160)
    g2.globalAlpha = fadeIn
    text(t, SW / 2, SH / 2, i === 0
      ? TOKEN.sel
      : TOKEN.termText)
    g2.globalAlpha = 1
    g2.textBaseline = 'alphabetic'
    g2.textAlign = 'left'
  }

  function draw(now: number) {
    bg()
    g2.save()
    if (hear)
      drawHear(now)
    else if (ch === 1)
      drawTerm(now)
    else if (ch === 2)
      drawDaily(now)
    else if (ch === 3)
      drawCam(now)
    else
      drawStatic(now)
    g2.restore()
    screenTex.needsUpdate = true
  }

  function setCh(n: number, c?: number) {
    if (!on)
      return
    if (n === 3 && ch === 3 && c === undefined)
      cam = (cam + 1) % CAMS.length
    if (c !== undefined)
      cam = c
    ch = n
    dailyShown = 0
    dailyAt = 0
    pressOnly(`ch.${n}`)
    flickUntil = performance.now() + 240
    data.status(`Channel ${n}: ${[
      'terminal',
      'Daily',
      `camera ${cam + 1}, ${CAMS[cam].room.toLowerCase()}`,
      'static',
    ][n - 1]}`)
    mark()
  }
  function pressOnly(name: string) {
    for (let i = 1; i <= 4; i++) {
      aim(press[`ch.${i}`], name === `ch.${i}`
        ? 1
        : 0, ctx.reduce)
    }
  }
  pressOnly('ch.1')

  function power() {
    on = !on
    data.term.stop()
    if (!on) {
      aim(collapse, 1.5, ctx.reduce)
      data.status('Power off')
    }
    else {
      collapse.value = 0.7
      aim(collapse, 0, ctx.reduce)
      data.term.clear()
      ch = 0
      setCh(1)
      data.term.boot()
      data.status('Power on')
    }
    aim(press.power, on ? 0 : 1, ctx.reduce)
    mark()
  }

  function degauss() {
    if (!on)
      return
    degaussAt = performance.now()
    tap('degauss')
    mark()
  }
  function tap(name: string) {
    press[name].value = 1
    aim(press[name], 0)
    if (ctx.reduce)
      aim(press[name], 0, true)
    ctx.invalidate()
  }

  // ---- the hand on it ----
  let dragging: 'b' | 'v' | null = null
  let v0 = 0
  let powerHeld: ReturnType<typeof setTimeout> | undefined
  let rewound = false
  function setKnob(which: 'b' | 'v', raw: number) {
    if (which === 'b') {
      brightV = detent(raw, BRIGHT_STOPS)
      aim(bright, brightV, ctx.reduce)
    }
    else {
      vholdV = detent((raw + 1) / 2, VHOLD_STOPS) * 2 - 1
      aim(vhold, vholdV, ctx.reduce)
    }
    ctx.invalidate()
  }

  return {
    id: 'crt',
    root,
    lift,
    light,
    setNight(n) {
      night = n
      u.uDay.value = 1 - n
      ctx.invalidate()
    },
    step(dt, now) {
      let moving = false
      moving = stepSpring(bright, 0.06, dt) || moving
      moving = stepSpring(vhold, 0.06, dt) || moving
      moving = stepSpring(collapse, on ? 0.12 : 0.22, dt) || moving
      for (const k in press) moving = stepSpring(press[k], 0.05, dt) || moving
      knobB.rotation.z = -(bright.value * 270 - 135) * Math.PI / 180
      knobV.rotation.z = -(vhold.value * 135) * Math.PI / 180
      chBtns.forEach((b, i) => (b.position.z = PANEL.z - 0.2 - press[`ch.${i + 1}`].value * 0.45))
      degaussBtn.position.z = PANEL.z - 0.2 - press.degauss.value * 0.5
      powerBtn.position.z = PANEL.z - 0.2 - press.power.value * 0.35
      powerBtn.rotation.x = press.power.value * 0.12
      u.uBright.value = bright.value
      u.uCollapse.value = collapse.value
      u.uOn.value = on || collapse.value < 1.5
        ? 1
        : 0
      const dg = Math.max(0, 1 - (now - degaussAt) / 900)
      u.uDegauss.value = dg * dg
      if (dg > 0)
        moving = true
      if (Math.abs(vhold.value) >= 0.12 && on && !ctx.reduce) {
        roll = (roll + dt * vhold.value * 0.9) % 1
        moving = true
      }
      else if (roll !== 0) {
        roll = 0
      }
      u.uRoll.value = roll
      u.uTime.value = now / 1000
      const lit = on
        ? 1
        : Math.max(0, 1 - collapse.value / 1.2)
      light.intensity = lit * (26 + 94 * night) * (0.45 + bright.value)
      mats.ledGreen.emissiveIntensity = on ? 2.2 : 0
      // the picture is drawn again when it changed, at most 30 times a second, and flickers only then
      const live = on && (ch === 4 || ch === 3 || hear || (ch === 2 && dailyShown < Math.min(9, data.daily.value.length)))
      const want = dirty || live || (on && ch === 1 && data.focused())
      const gap = ch === 3
        ? 1000 / 1.4
        : ch === 1 && !dirty
          ? 265
          : 1000 / 30
      if (want && now - lastDraw >= gap - 4) {
        draw(now)
        lastDraw = now
        const changing = dirty
        dirty = false
        u.uFlick.value = changing && !ctx.reduce
          ? hash(now) * 0.06
          : 0
        if (changing)
          flickUntil = Math.max(flickUntil, now + 100)
      }
      else if (now > flickUntil) {
        u.uFlick.value = 0
      }
      if (now < flickUntil)
        moving = true
      return moving
    },
    pace(now) {
      if (!on)
        return Infinity
      if (hear || ch === 4)
        return Math.max(0, 1000 / 30 - (now - lastDraw))
      if (ch === 2 && dailyShown < Math.min(11, data.daily.value.length))
        return 420
      if (ch === 3)
        return 714
      if (dirty)
        return Math.max(0, 1000 / 30 - (now - lastDraw))
      if (ch === 1 && data.focused())
        return 265
      return Infinity
    },
    down(h, e) {
      if (h.part === 'knob.b' || h.part === 'knob.v') {
        dragging = h.part === 'knob.b'
          ? 'b'
          : 'v'
        v0 = dragging === 'b'
          ? brightV
          : vholdV
        return true
      }
      if (h.part.startsWith('ch.') || h.part === 'degauss')
        aim(press[h.part], 1)
      if (h.part === 'power') {
        rewound = false
        aim(press.power, on ? 0.6 : 1)
        // a long press is the rewind on a phone, where there is no R to hold
        if (e.pointerType === 'touch') {
          powerHeld = setTimeout(() => {
            rewound = true
            data.hold(true)
          }, 550)
        }
        return true
      }
      ctx.invalidate()
      return false
    },
    drag(_dx, dy) {
      if (dragging) {
        setKnob(dragging, dragging === 'b'
          ? v0 - dy / 120
          : v0 - dy / 80)
      }
    },
    up() {
      dragging = null
      clearTimeout(powerHeld)
      if (rewound) {
        data.hold(false)
        rewound = false
        aim(press.power, on ? 0 : 1)
      }
    },
    click(h: Hit) {
      if (h.part.startsWith('ch.'))
        setCh(+h.part.slice(3))
      else if (h.part === 'degauss')
        degauss()
      else if (h.part === 'power' && !rewound)
        power()
      else if (!h.part.startsWith('knob'))
        this.activate()
    },
    wheel(h, dy) {
      if (h.part === 'knob.b') {
        setKnob('b', brightV - Math.sign(dy) / (BRIGHT_STOPS - 1))
        return true
      }
      if (h.part === 'knob.v') {
        setKnob('v', vholdV - Math.sign(dy) * 2 / (VHOLD_STOPS - 1))
        return true
      }
      return false
    },
    over(p) {
      const say: Record<string, string> = {
        'knob.b': 'BRIGHT · SCROLL OR DRAG',
        'knob.v': 'V-HOLD · SCROLL OR DRAG',
        'degauss': 'DEGAUSS',
        'power': on ? 'POWER · OFF' : 'POWER · ON',
      }
      data.label(p?.startsWith('ch.')
        ? `CHANNEL ${p.slice(3)}`
        : (p && say[p]) || '')
    },
    cursor(p) {
      return p.startsWith('knob')
        ? 'ns-resize'
        : p === 'screen' || p === 'body' || p === 'note'
          ? 'text'
          : 'pointer'
    },
    activate() {
      if (!on)
        power()
      if (ch !== 1)
        setCh(1)
      data.focus()
      mark()
    },
    dirty: mark,
    setCh,
    hear(lines) {
      if (!on)
        return
      ch = 1
      hear = {
        lines: lines.filter(Boolean),
        at: performance.now(),
      }
      mark()
    },
    isOn: () => on,
  }
}
