// The air: dust drifting in the sun that comes through the window, and a faint haze in the CRT's glow. One Points mesh,
// one program, one draw: each mote a soft Gaussian splat, added on with premultiplied alpha. A mote lives in the beam
// (a place in the window's opening and how far toward the desk), so the shafts follow the sun as the sky moves; it
// shines only where the window lets the sun through it (traced in the vertex shader), so the bars show.
import type { Ctx } from './thing'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector3 } from 'three'
import { hash } from './kit'

const VERT = /* glsl */ `
attribute vec4 seed; // phase, speed, size (cm), kind (0 dust, 1 haze)
uniform float uTime;
uniform float uScale;
uniform vec3 uSunDir;
uniform vec3 uWin;
uniform vec3 uWinX;
uniform vec3 uWinY;
uniform vec3 uGlowAt;
uniform float uSun;
uniform float uGlow;
varying float vA;
varying float vKind;

void main() {
  float ph = seed.x * 6.2832;
  float sp = seed.y;
  vec3 at = position;
  if (seed.w < .5) {
    // x, y in the window's opening, z how far along the ray from it to the desk
    vec3 start = uWin + uWinX * position.x + uWinY * position.y;
    at = start - uSunDir * (start.y / max(.05, uSunDir.y)) * position.z;
    at.y = max(1., at.y);
  }
  vec3 p = at + vec3(
    sin(uTime * .11 * sp + ph) * 2.6 + sin(uTime * .37 * sp + ph * 2.) * .5,
    sin(uTime * .07 * sp + ph * 1.3) * 2. + sin(uTime * .23 + ph) * .4,
    cos(uTime * .09 * sp + ph * .7) * 2.2);
  float a;
  if (seed.w < .5) {
    // traced back toward the sun: does it pass through the opening of the window, and not a bar of it?
    vec3 n = normalize(cross(uWinX, uWinY));
    float t = dot(uWin - p, n) / max(1e-3, dot(uSunDir, n));
    vec3 q = p + uSunDir * t - uWin;
    vec2 w = vec2(dot(q, normalize(uWinX)), dot(q, normalize(uWinY)));
    float open = smoothstep(58., 52., abs(w.x)) * smoothstep(46., 40., abs(w.y));
    float bars = smoothstep(2.4, 4., abs(abs(w.x) - 19.)) * smoothstep(2., 3.6, abs(w.y - 8.));
    float glint = pow(.5 + .5 * sin(uTime * 2.3 * sp + ph * 3.), 3.);
    a = open * bars * uSun * (.12 + glint * .5);
  }
  else {
    float d = length(p - uGlowAt);
    a = uGlow * smoothstep(40., 8., d) * .018;
  }
  vA = a;
  vKind = seed.w;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float px = seed.z * uScale / -mv.z;
  vA *= min(1., px * px / 6.);
  gl_PointSize = a > .002 ? max(2., px) : 0.;
  gl_Position = projectionMatrix * mv;
}`

const FRAG = /* glsl */ `
uniform vec3 uSunColor;
uniform vec3 uGlowColor;
varying float vA;
varying float vKind;
void main() {
  vec2 c = gl_PointCoord * 2. - 1.;
  float g = exp(-dot(c, c) * 4.);
  float a = g * vA;
  vec3 col = vKind < .5 ? uSunColor * 1.4 : uGlowColor;
  gl_FragColor = vec4(col * a, a);
  #include <colorspace_fragment>
}`

export interface Beam { at: Vector3, x: Vector3, y: Vector3, sun: Vector3 }

export function buildDust(ctx: Ctx, max: number, beam: Beam, glowAt: Vector3) {
  if (!max)
    return null
  const pos = new Float32Array(max * 3)
  const seed = new Float32Array(max * 4)
  const hazeN = Math.round(max * 0.14)
  const v = new Vector3()
  for (let i = 0; i < max; i++) {
    const haze = i < hazeN
    if (haze) {
      v.set((hash(i, 61) - 0.5) * 50, 8 + hash(i, 62) * 34, glowAt.z - 2 + hash(i, 63) * 22).add(new Vector3(glowAt.x, 0, 0))
    }
    else {
      // a point in the window's opening, and how far it is carried back along the sun's ray toward the desk
      v.set((hash(i, 64) - 0.5) * 108, (hash(i, 65) - 0.5) * 84, 0.18 + hash(i, 66) * 0.78)
    }
    pos.set([
      v.x,
      v.y,
      v.z,
    ], i * 3)
    seed.set([
      hash(i, 67),
      0.5 + hash(i, 68),
      haze
        ? 9 + hash(i, 69) * 9
        : 0.14 + hash(i, 70) ** 3 * 0.32,
      haze ? 1 : 0,
    ], i * 4)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('seed', new BufferAttribute(seed, 4))
  const u = {
    uTime: { value: 0 },
    uScale: { value: 400 },
    uSunDir: {
      value: beam.sun.clone(),
    },
    uWin: {
      value: beam.at.clone(),
    },
    uWinX: {
      value: beam.x.clone(),
    },
    uWinY: {
      value: beam.y.clone(),
    },
    uGlowAt: {
      value: glowAt.clone(),
    },
    uSun: { value: 1 },
    uGlow: { value: 1 },
    uSunColor: {
      value: new Color(1, 0.7, 0.45),
    },
    uGlowColor: {
      value: new Color('#7f9ee8'),
    },
  }
  const mat = new ShaderMaterial({
    uniforms: u,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
    toneMapped: false,
  })
  ctx.own(mat)
  const points = new Points(g, mat)
  points.frustumCulled = false
  points.renderOrder = 5
  g.setDrawRange(0, max)
  return {
    points,
    step(dt: number) {
      u.uTime.value += dt
    },
    light(k: number, color: [number, number, number], b: Beam) {
      u.uSun.value = k
      u.uSunColor.value.setRGB(...color)
      u.uSunDir.value.copy(b.sun).normalize()
      u.uWin.value.copy(b.at)
      u.uWinX.value.copy(b.x)
      u.uWinY.value.copy(b.y)
    },
    glow(k: number, at: Vector3) {
      u.uGlow.value = k
      u.uGlowAt.value.copy(at)
    },
    resize(heightPx: number, fov: number) {
      u.uScale.value = heightPx / (2 * Math.tan(fov * Math.PI / 360))
    },
    count(n: number) {
      g.setDrawRange(0, Math.min(max, n))
    },
  }
}

export type Dust = NonNullable<ReturnType<typeof buildDust>>
