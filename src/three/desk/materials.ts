// The theme's Machine light materials made physical: moulded beige plastic with a slight texture and worn edges, black
// rubber, the terminal's navy, cream paper. Every one is a MeshStandardMaterial with a map and nothing else, so the
// whole desk draws with one program (a new flag would compile another; count them before and after).
import type { Texture } from 'three'
import { Color, MeshStandardMaterial, RepeatWrapping } from 'three'
import { canvasTex, grain, hash } from './kit'

/** Theme tokens (sRGB, as written in tokens.css); three turns them linear */
export const TOKEN = {
  bg: '#d4ccb8',
  fill: '#c9c1ac',
  fillStrong: '#bdb49d',
  edgeLo: '#8c8471',
  edgeK: '#3b362d',
  term: '#0c1a3d',
  termText: '#ece4cf',
  termDim: '#8d93a8',
  termEdge: '#2a3f73',
  sel: '#f2e02a',
  ok: '#5ec98b',
  paper: '#f3ecd9',
  title: '#0e0e0d',
} as const

/** Moulded plastic: a fine speck, a few soft blots from the mould, and edges worn a little lighter where hands go */
function plasticMap() {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#f2f2f2'
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 0.05, w * h / 3, 14)
    // worn edges: every face of a rounded box runs 0 to 1 across, so its rim is the texture's rim
    const rim = (x0: number, y0: number, x1: number, y1: number) => {
      const g = c.createLinearGradient(x0, y0, x1, y1)
      g.addColorStop(0, 'rgba(255,255,255,0.55)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }
    rim(0, 0, 0, 9)
    rim(0, h, 0, h - 9)
    rim(0, 0, 9, 0)
    rim(w, 0, w - 9, 0)
    // a few scuffs
    for (let i = 0; i < 18; i++) {
      c.strokeStyle = `rgba(90,80,60,${0.05 + hash(i, 11) * 0.06})`
      c.lineWidth = 0.6
      c.beginPath()
      const x = hash(i, 12) * w
      const y = hash(i, 13) * h
      c.moveTo(x, y)
      c.lineTo(x + (hash(i, 14) - 0.5) * 30, y + (hash(i, 15) - 0.5) * 8)
      c.stroke()
    }
  })
}

function paperMap() {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#fbfbfb'
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 0.05, w * h / 2, 10)
    // fibres
    for (let i = 0; i < 160; i++) {
      c.strokeStyle = `rgba(120,110,90,${0.04 + hash(i, 21) * 0.05})`
      c.lineWidth = 0.5
      c.beginPath()
      const x = hash(i, 22) * w
      const y = hash(i, 23) * h
      const a = hash(i, 24) * Math.PI
      c.moveTo(x, y)
      c.quadraticCurveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4 + 2, x + Math.cos(a) * 9, y + Math.sin(a) * 9)
      c.stroke()
    }
  })
}

function rubberMap() {
  return canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#e8e8e8'
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 0.12, w * h / 1.5, 4)
  })
}

/** The desk: dark oiled wood, its grain running across */
function woodMap() {
  const t = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#b8b0a6'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 1) {
      const v = Math.sin(y * 0.09 + Math.sin(y * 0.013) * 6) * 0.5 + 0.5
      const n = hash(y, 31)
      c.fillStyle = `rgba(${v > 0.7
        ? '255,250,240'
        : '40,28,18'},${(Math.abs(v - 0.5) * 0.16 + n * 0.05).toFixed(3)})`
      c.fillRect(0, y, w, 1)
    }
    for (let i = 0; i < 260; i++) {
      const y = hash(i, 32) * h
      const x = hash(i, 33) * w
      c.strokeStyle = `rgba(30,20,12,${0.08 + hash(i, 34) * 0.14})`
      c.lineWidth = 0.7 + hash(i, 35) * 1.2
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(x + 80, y + (hash(i, 36) - 0.5) * 6, x + 180, y + (hash(i, 37) - 0.5) * 6, x + 260 + hash(i, 38) * 200, y + (hash(i, 39) - 0.5) * 4)
      c.stroke()
    }
    grain(c, w, h, 0.05, w * h / 8, 8)
  })
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(1.6, 1.6)
  return t
}

function wallMap() {
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#eeeeee'
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 0.06, w * h / 2, 12)
  })
}

export type Mats = ReturnType<typeof createMaterials>

export function createMaterials() {
  const plastic = plasticMap()
  const paper = paperMap()
  const rubber = rubberMap()
  const white = canvasTex(4, 4, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 4, 4)
  })
  const std = (color: string, map: Texture, rough: number, metal = 0, extra: Partial<MeshStandardMaterial> = {}) =>
    Object.assign(new MeshStandardMaterial({
      color: new Color(color),
      map,
      roughness: rough,
      metalness: metal,
    }), extra)

  const m = {
    plastic: std('#ddd5c1', plastic, 0.56),
    plasticDeep: std(TOKEN.fillStrong, plastic, 0.6),
    plasticDark: std('#8c8471', plastic, 0.55),
    rubber: std('#1f1d1a', rubber, 0.9),
    ink: std('#26241f', rubber, 0.45),
    smoke: std('#2c2a27', white, 0.3),
    metal: std('#c9c5bb', white, 0.3, 0.75),
    paper: std(TOKEN.paper, paper, 0.95),
    desk: std('#5a4532', woodMap(), 0.58),
    wall: std('#8a8273', wallMap(), 1),
    navy: std(TOKEN.term, white, 0.25, 0, {
      emissive: new Color(TOKEN.term),
      emissiveIntensity: 0.25,
    }),
    tape: std('#e9dcb4', paper, 0.9, 0, { transparent: true, opacity: 0.9 }),
    lamp: std('#cfc8b8', white, 0.35, 0, {
      emissive: new Color('#ffd9a0'),
      emissiveIntensity: 0,
    }),
    ledGreen: std('#1d3324', white, 0.3, 0, {
      emissive: new Color(TOKEN.ok),
      emissiveIntensity: 0,
    }),
    ledYellow: std('#3a3412', white, 0.3, 0, {
      emissive: new Color(TOKEN.sel),
      emissiveIntensity: 0,
    }),
    ledRed: std('#3a1512', white, 0.3, 0, {
      emissive: new Color('#ff5a3c'),
      emissiveIntensity: 0,
    }),
  }
  return {
    ...m,
    /** Paper with something printed on it */
    printed: (map: Texture, rough = 0.9) => std('#ffffff', map, rough),
    /** Plastic in another colour */
    tint: (color: string, rough = 0.56) => std(color, plastic, rough),
    textures: [plastic, paper, rubber, white],
  }
}
