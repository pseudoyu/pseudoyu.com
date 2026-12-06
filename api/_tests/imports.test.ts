import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'

// Vercel runs each function as plain Node ESM, file by file, so a relative import without its extension fails at
// load (ERR_MODULE_NOT_FOUND) even though Vite, tsx and the build resolve it. Type-only imports are erased
const api = new URL('../', import.meta.url)
const sources = (readdirSync(api, { recursive: true }) as string[])
  .filter(f => f.endsWith('.ts') && !f.includes('_tests'))

describe('api functions', () => {
  it('import their own files with an extension, as Node ESM needs', () => {
    const bare: string[] = []
    for (const f of sources) {
      const src = readFileSync(new URL(f, api), 'utf-8')
      for (const m of src.matchAll(/^import (?!type )[^\n]*from '(\.\.?\/[^']+)'|import\('(\.\.?\/[^']+)'\)/gm)) {
        const to = m[1] ?? m[2]
        if (!/\.(?:js|json)$/.test(to))
          bare.push(`${f}: ${to}`)
      }
    }
    assert.deepEqual(bare, [])
  })
})
