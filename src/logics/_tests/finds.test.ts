import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { clueSlip, FINDS, nearest } from '../finds-list.js'

const SRC = fileURLToPath(new URL('../..', import.meta.url))

/** Every found('<id>') in src, outside the tests */
function calls() {
  const ids = new Set<string>()
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) {
        if (e.name !== '_tests')
          walk(p)
      }
      else if (/\.(?:ts|vue)$/.test(e.name)) {
        for (const m of readFileSync(p, 'utf8').matchAll(/\bfound\(\s*['"]([\w-]+)['"]/g))
          ids.add(m[1])
      }
    }
  }
  walk(SRC)
  return ids
}

describe('finds', () => {
  it('has unique ids, a name and two hints each', () => {
    assert.equal(new Set(FINDS.map(f => f.id)).size, FINDS.length)
    for (const f of FINDS) {
      assert.ok(f.name && f.name === f.name.toUpperCase(), f.id)
      assert.equal(f.hint.length, 2, f.id)
      assert.ok(f.hint.every(h => h.length > 0 && h.length <= 80), f.id)
    }
  })
  it('calls found() for every id somewhere in src, so no egg is orphaned', () => {
    const called = calls()
    const orphans = FINDS.map(f => f.id).filter(id => !called.has(id))
    assert.deepEqual(orphans, [], `no found() call yet for: ${orphans.join(', ')}`)
  })
  it('knows every id src calls found() with', () => {
    const known = new Set(FINDS.map(f => f.id))
    const typos = [
      ...calls(),
    ].filter(id => !known.has(id))
    assert.deepEqual(typos, [])
  })
  it('hands the operator one that can be found where the visitor is', () => {
    assert.equal(nearest('/house')?.near, '/house')
    assert.equal(nearest('/')?.near, '/')
    assert.ok(nearest('/nowhere'))
  })
  it('prints a clue slip with the name hidden, the vague hint quoted', () => {
    const s = clueSlip()
    assert.match(s, /^INTERCEPT · \?{4} · ".+"$/)
    assert.ok(FINDS.some(f => s.endsWith(`"${f.hint[0]}"`)))
  })
})
