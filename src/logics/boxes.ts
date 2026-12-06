/** what the Machine sees in a print (its view, M): in % of the whole image, label IRRELEVANT unless said */
export interface Box {
  x: number
  y: number
  w: number
  h: number
  label?: string
  /** the label inside the box's top, where above it would cover another's */
  in?: boolean
}

/**
 * The boxes as they land in a frame that crops the image (`image` w/h) to `frame` w/h from the centre, as
 * object-fit: cover does. A box mostly cut off is dropped
 */
export function framed(list: Box[] | undefined, image: number, frame = image): Box[] {
  // the share of the image's width and height the frame shows
  const sw = Math.min(1, frame / image)
  const sh = Math.min(1, image / frame)
  return (list ?? []).flatMap((b) => {
    const x0 = Math.max(0, (b.x - 50) / sw + 50)
    const x1 = Math.min(100, (b.x + b.w - 50) / sw + 50)
    const y0 = Math.max(0, (b.y - 50) / sh + 50)
    const y1 = Math.min(100, (b.y + b.h - 50) / sh + 50)
    if ((x1 - x0) * sw < b.w * 0.6 || (y1 - y0) * sh < b.h * 0.6)
      return []
    return [
      {
        ...b,
        x: x0,
        y: y0,
        w: x1 - x0,
        h: y1 - y0,
      },
    ]
  })
}
