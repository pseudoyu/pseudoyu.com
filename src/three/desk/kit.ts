// Small tools the desk is built with: rounded boxes, a taper, parts merged into one mesh, textures drawn on a canvas.
import type { BufferGeometry, Material, Object3D } from 'three'
import { CanvasTexture, LinearMipmapLinearFilter, Mesh, SRGBColorSpace } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** A rounded box standing on y = 0, its middle at x = z = 0 */
export function rbox(w: number, h: number, d: number, r: number, seg = 3) {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) - 1e-3)
  g.translate(0, h / 2, 0)
  return g
}

/** Narrows a geometry toward its back (-z): at the back it is `k` of its size across and up, about (0, `cy`) */
export function taper(g: BufferGeometry, k: number, cy: number) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = (max.z - p.getZ(i)) / (max.z - min.z)
    const s = 1 - (1 - k) * t * t
    p.setX(i, p.getX(i) * s)
    p.setY(i, cy + (p.getY(i) - cy) * s)
  }
  g.computeVertexNormals()
  return g
}

/** Parts of one material, placed with their own `at`, joined into one geometry */
export function join(parts: { g: BufferGeometry, at?: [number, number, number], rot?: [number, number, number] }[]) {
  const gs = parts.map(({ g, at, rot }) => {
    const c = g.index
      ? g.toNonIndexed()
      : g.clone()
    if (rot)
      c.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2])
    if (at)
      c.translate(...at)
    // every part carries the same attributes, so they merge
    for (const k of Object.keys(c.attributes)) {
      if (!['position', 'normal', 'uv'].includes(k))
        c.deleteAttribute(k)
    }
    return c
  })
  return mergeGeometries(gs)!
}

export function mesh(g: BufferGeometry, m: Material, name = '', shadow = true) {
  const o = new Mesh(g, m)
  o.name = name
  o.castShadow = shadow
  o.receiveShadow = true
  return o
}

/** Names a part for the picker: a hit on it, or on anything inside it, says `part` */
export function part<T extends Object3D>(o: T, name: string): T {
  o.userData.part = name
  return o
}

/** A texture drawn on a canvas; `draw` gets the context at the canvas's size */
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d')!
  draw(c, w, h)
  const t = new CanvasTexture(cv)
  t.colorSpace = SRGBColorSpace
  t.minFilter = LinearMipmapLinearFilter
  t.anisotropy = 4
  return t
}

/** The same random number for the same seed */
export function hash(x: number, y = 0) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Grain on a canvas: `n` specks of `±a` grey around what is there, and `blots` soft patches */
export function grain(c: CanvasRenderingContext2D, w: number, h: number, a: number, n = w * h / 6, blots = 0) {
  for (let i = 0; i < blots; i++) {
    const x = hash(i, 1) * w
    const y = hash(i, 2) * h
    const r = (0.08 + hash(i, 3) * 0.2) * Math.max(w, h)
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    const v = hash(i, 4) > 0.5
      ? 255
      : 0
    g.addColorStop(0, `rgba(${v},${v},${v},${a * 0.6})`)
    g.addColorStop(1, `rgba(${v},${v},${v},0)`)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  for (let i = 0; i < n; i++) {
    const v = hash(i, 9) > 0.5
      ? 255
      : 0
    c.fillStyle = `rgba(${v},${v},${v},${a * hash(i, 7)})`
    c.fillRect(hash(i, 5) * w, hash(i, 6) * h, 1, 1)
  }
}

export const MONO = '"IBM Plex Mono", "SF Mono", ui-monospace, Menlo, monospace'
export const SANS = '"IBM Plex Sans", system-ui, sans-serif'
/** Yu's hand on a sticky note: a marker font the system has, else the mono slanted */
export const HAND = '"Bradley Hand", "Segoe Print", "Ink Free", "Chalkboard SE", "Comic Sans MS", cursive'
