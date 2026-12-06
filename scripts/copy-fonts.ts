import fg from 'fast-glob'
import fs from 'fs-extra'

// The web-fonts preset gives up on a slow download after 2 s and caches the miss, so a build can ship without the body
// font and say nothing; this fails it instead
async function check() {
  const css = (await Promise.all((await fg('dist/assets/*.css')).map(f => fs.readFile(f, 'utf-8')))).join('\n')
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? []
  for (const family of ['IBM Plex Sans', 'IBM Plex Mono']) {
    const n = faces.filter(f => f.includes(family) && /url\(/.test(f)).length
    if (n < 3)
      throw new Error(`${family}: ${n} @font-face in dist, want 3 or more. Clear the web-fonts cache and build again`)
  }
}

async function run() {
  await fs.copy('public/assets/fonts', 'dist/assets/fonts', { overwrite: true })
  await check()
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
