import fg from 'fast-glob'
import fs from 'fs-extra'

// The faces are written out in src/styles/machine.css and their files sit in public/: this fails the build when a face
// goes missing from the CSS or a file it names did not reach dist
async function check() {
  const css = (await Promise.all((await fg('dist/assets/*.css')).map(f => fs.readFile(f, 'utf-8')))).join('\n')
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? []
  for (const family of ['IBM Plex Sans', 'IBM Plex Mono']) {
    const n = faces.filter(f => f.includes(family) && /url\(/.test(f)).length
    if (n < 3)
      throw new Error(`${family}: ${n} @font-face in dist, want 3 or more`)
  }
  for (const [, file] of css.matchAll(/url\(['"]?(\/assets\/fonts\/[^)'"]+)/g)) {
    if (!await fs.pathExists(`dist${file}`))
      throw new Error(`${file} is named in the CSS but is not in dist`)
  }
}

check().catch((e) => {
  console.error(e)
  process.exit(1)
})
