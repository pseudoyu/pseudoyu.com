// The rewind's warp, desktop only: while R is held the desk is drawn as always, copied off the canvas and laid back on
// it bent outward from the middle, its colours pulled apart and a few tracking bands running up it. Copying the finished
// picture (not drawing into a target) keeps every material on the program it already has: one more program in all,
// built the first time it is used; a still desk never pays for it.
import type { Camera, Scene, WebGLRenderer } from 'three'
import { FramebufferTexture, Mesh, OrthographicCamera, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`

// the copy is already tone mapped and encoded, so it goes back as it is
const FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uK;
uniform float uTime;
uniform vec2 uAspect;
varying vec2 vUv;
void main() {
  vec2 c = (vUv - .5) * uAspect;
  float r2 = dot(c, c);
  vec2 dir = c / max(1e-4, length(c));
  // bent outward, more toward the edges
  vec2 bend = dir * r2 * .09 * uK / uAspect;
  vec2 uv = vUv - bend;
  // tracking bands running up the picture, as a tape does when it winds back
  float band = smoothstep(.0, .02, fract(vUv.y * 1.7 + uTime * 1.3)) * smoothstep(.06, .02, fract(vUv.y * 1.7 + uTime * 1.3));
  uv.x += band * .012 * uK;
  vec2 off = dir * (.002 + r2 * .012) * uK / uAspect;
  vec3 col = vec3(texture2D(map, uv + off).r, texture2D(map, uv).g, texture2D(map, uv - off).b);
  col *= 1. - band * .25 * uK;
  gl_FragColor = vec4(col, 1.);
}`

export function buildWarp(renderer: WebGLRenderer) {
  const size = new Vector2()
  renderer.getDrawingBufferSize(size)
  let tex = new FramebufferTexture(size.x, size.y)
  const u = {
    map: { value: tex },
    uK: { value: 0 },
    uTime: { value: 0 },
    uAspect: {
      value: new Vector2(1, 1),
    },
  }
  const mat = new ShaderMaterial({
    uniforms: u,
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })
  const quad = new Mesh(new PlaneGeometry(2, 2), mat)
  quad.frustumCulled = false
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  return {
    resize(r: WebGLRenderer) {
      r.getDrawingBufferSize(size)
      if (size.x !== tex.image.width || size.y !== tex.image.height) {
        tex.dispose()
        tex = new FramebufferTexture(size.x, size.y)
        u.map.value = tex
      }
      u.uAspect.value.set(size.x / Math.max(size.x, size.y), size.y / Math.max(size.x, size.y))
    },
    render(scene: Scene, camera: Camera, k: number, t: number) {
      u.uK.value = k
      u.uTime.value = t
      renderer.render(scene, camera)
      renderer.copyFramebufferToTexture(tex)
      renderer.render(quad, cam)
    },
    dispose() {
      tex.dispose()
      mat.dispose()
      quad.geometry.dispose()
    },
  }
}
