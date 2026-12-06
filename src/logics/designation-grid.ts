// The picture in a Daily commenter's box: a 5×5 face, mirrored, drawn from their number. Not their avatar, which could
// say who they are; the number already says nothing without the server's key (api/daily/_discussion.ts)

/** The filled cells, [x, y] from the top left */
export function gridCells(designation: string): [number, number][] {
  // FNV-1a over the characters, then a xorshift-multiply step per cell
  let h = 2166136261
  for (const ch of designation)
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  const cells: [number, number][] = []
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
      if (h & 1) {
        cells.push([x, y])
        if (x < 2)
          cells.push([4 - x, y])
      }
    }
  }
  // an empty box would read as nobody
  return cells.length
    ? cells
    : [
        [2, 2],
      ]
}
