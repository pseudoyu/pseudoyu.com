// What every object on the desk is to the scene: where it stands, the part of it that lifts, and how it answers a hand.
import type { Group, Material, Texture, Vector3 } from 'three'
import type { DeskId } from './layout'
import type { Mats } from './materials'

export interface Hit {
  /** the named part under the pointer (kit.part), or 'body' */
  part: string
  point: Vector3
}

export interface Ctx {
  mats: Mats
  /** asks for a picture */
  invalidate: () => void
  reduce: boolean
  /** the room is at night (the Screen look) */
  night: () => boolean
  /** materials and textures made by an object, freed with the scene */
  own: (...x: (Material | Texture)[]) => void
}

export interface Thing {
  id: DeskId
  /** placed by the layout */
  root: Group
  /** what lifts on hover and sinks on press */
  lift: Group
  /** one step of what it does by itself; true while anything still moves */
  step: (dt: number, now: number) => boolean
  /** ms until it needs a picture again by itself, Infinity when it does not */
  pace?: (now: number) => number
  /** a press on it; true keeps the pointer for a drag */
  down?: (h: Hit, e: PointerEvent) => boolean
  /** the pointer moved while kept, by this many CSS pixels since `down` */
  drag?: (dx: number, dy: number, e: PointerEvent) => void
  up?: (e: PointerEvent, moved: boolean) => void
  click?: (h: Hit) => void
  wheel?: (h: Hit, dy: number) => boolean
  /** which part the pointer is over, or null */
  over?: (part: string | null, point?: Vector3) => void
  /** Enter on its button in the list */
  activate: () => void
  /** what the cursor looks like over a part */
  cursor?: (part: string) => string
  dispose?: () => void
}
