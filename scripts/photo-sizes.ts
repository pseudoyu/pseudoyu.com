// The size of every print on /photos (photos/files.ts), so each holds its box before it arrives (photos/data.ts gives
// it to the views). Read with image-sizes.ts's reader, first bytes only, and kept in photos/sizes.json (committed); run
// this after adding prints: `pnpm photos:sizes`. A print it cannot read is left out and loads unsized, as before
import fs from 'fs-extra'
import { baseUrl, remotePhotoFiles } from '../photos/files'
import { probe } from './image-sizes'

const OUT = 'photos/sizes.json'

async function run() {
  const known: Record<string, [number, number]> = {}
  const failed: string[] = []
  for (const file of remotePhotoFiles) {
    const size = await probe(baseUrl + file).catch(() => null)
    if (size && size[0] > 0 && size[1] > 0)
      known[file.replace(/\.\w+$/, '')] = size
    else
      failed.push(file)
  }
  // one print a line, laid out as the repo's JSON lint wants it
  const lines = Object.entries(known).sort(([a], [b]) => a.localeCompare(b)).map(([n, [w, h]]) => `  ${JSON.stringify(n)}: [${w}, ${h}]`)
  await fs.writeFile(OUT, `{\n${lines.join(',\n')}\n}\n`)
  console.log(`photo sizes: ${Object.keys(known).length} read, ${failed.length} unread`)
  for (const f of failed) console.log(`  unread ${f}`)
}

run()
