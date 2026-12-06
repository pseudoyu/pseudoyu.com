// Snapshot of every comment on comments.pseudoyu.com, from its open API, so a change to the
// server can be shown to have touched no comment: run before and after, then compare.
//   tsx scripts/remark42-snapshot.ts > before.json
//   tsx scripts/remark42-snapshot.ts --compare before.json
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const SERVER = 'https://comments.pseudoyu.com'
const SITE = 'pseudoyu.com'

export interface SnapshotComment {
  id: string
  pid: string
  text: string
  user: { id: string }
  locator: { url: string }
  score: number
  time: string
  pin?: boolean
  delete?: boolean
}

export interface Snapshot {
  threads: number
  comments: number
  hashes: Record<string, string>
}

export function commentHash(c: SnapshotComment): string {
  const fields = [
    c.id,
    c.pid,
    c.locator.url,
    c.text,
    c.user.id,
    c.time,
    c.score,
    Boolean(c.pin),
    Boolean(c.delete),
  ]
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex')
}

export function snapshotOf(threads: { url: string, comments: SnapshotComment[] }[]): Snapshot {
  const hashes: Record<string, string> = {}
  for (const thread of threads) {
    for (const comment of thread.comments)
      hashes[comment.id] = commentHash(comment)
  }
  return { threads: threads.length, comments: Object.keys(hashes).length, hashes }
}

export function compareSnapshots(before: Snapshot, after: Snapshot) {
  const added = Object.keys(after.hashes).filter(id => !(id in before.hashes)).sort()
  const removed = Object.keys(before.hashes).filter(id => !(id in after.hashes)).sort()
  const changed = Object.keys(before.hashes).filter(id => id in after.hashes && before.hashes[id] !== after.hashes[id]).sort()
  return {
    same: before.threads === after.threads && !added.length && !removed.length && !changed.length,
    added,
    removed,
    changed,
  }
}

async function getJson<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${SERVER}${path}`, {
      signal: AbortSignal.timeout(20_000),
    })
    // the server limits requests per address: wait and ask again
    if (response.status === 429 && attempt < 8) {
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)))
      continue
    }
    if (!response.ok)
      throw new Error(`${response.status} for ${path}`)
    return response.json() as Promise<T>
  }
}

async function take(): Promise<Snapshot> {
  const list = await getJson<{ url: string }[]>(`/api/v1/list?site=${SITE}&limit=100000`)
  const threads: { url: string, comments: SnapshotComment[] }[] = []
  for (const { url } of list) {
    await new Promise(resolve => setTimeout(resolve, 300))
    const { comments } = await getJson<{ comments: SnapshotComment[] }>(`/api/v1/find?site=${SITE}&format=plain&url=${encodeURIComponent(url)}`)
    threads.push({ url, comments })
  }
  return snapshotOf(threads)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const snapshot = await take()
  const index = process.argv.indexOf('--compare')
  if (index > 0) {
    const before = JSON.parse(readFileSync(process.argv[index + 1], 'utf-8')) as Snapshot
    const result = compareSnapshots(before, snapshot)
    console.log(JSON.stringify({
      before: { threads: before.threads, comments: before.comments },
      after: { threads: snapshot.threads, comments: snapshot.comments },
      ...result,
    }, null, 2))
    process.exitCode = result.same ? 0 : 1
  }
  else {
    console.log(JSON.stringify(snapshot, null, 2))
  }
}
