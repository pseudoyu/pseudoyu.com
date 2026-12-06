// The year record on home (YearRecord.vue): GitHub's contribution calendar for the year, and the public repositories
// committed to with their stars and main language, read without a token from github.com's public pages and REST API.
// It passes on counts only, never a repository's name. When the calendar can't be read it serves the snapshot in
// _data (scripts/year-snapshot.ts writes it); when only the repositories can't, the snapshot's repositories
import type { YearInput } from '../src/logics/year-stats'
import snapshot from './_data/year-snapshot.json' with { type: 'json' }

const USER = 'pseudoyu'
const CACHE = 's-maxage=21600, stale-while-revalidate=86400'
const CACHE_SNAPSHOT = 's-maxage=600, stale-while-revalidate=3600'
const TIMEOUT = 8000
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; year-record)' }

export type Year = YearInput & { live: boolean }

async function page(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, {
    headers: {
      ...HEADERS,
      ...headers,
    },
    signal: AbortSignal.timeout(TIMEOUT),
  })
  if (!r.ok)
    throw new Error(`${r.status} ${url.replace(/\?.*/, '')}`)
  return r.text()
}

/** Each day's count from the contributions page: the cells carry the date, their tooltips the count */
export function parseCalendar(html: string, year: number) {
  const dates = new Map<string, string>()
  for (const m of html.matchAll(/data-date="(\d{4}-\d\d-\d\d)" id="([^"]+)"/g))
    dates.set(m[2], m[1])
  const counts = new Map<string, number>()
  for (const m of html.matchAll(/<tool-tip[^>]+\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const date = dates.get(m[1])
    if (date?.startsWith(`${year}-`))
      counts.set(date, Number(/^([\d,]+) contribution/.exec(m[2])?.[1].replace(/,/g, '') ?? 0))
  }
  const days = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000)
  if (counts.size !== days)
    throw new Error(`calendar has ${counts.size} of ${days} days`)
  return [...counts].sort((a, b) => a[0].localeCompare(b[0])).map(([, n]) => n)
}

/** Commits per public repository from one month of the profile's activity */
export function parseActivity(html: string) {
  const commits = new Map<string, number>()
  for (const m of html.matchAll(/href="\/([\w.-]+\/[\w.-]+)\/commits\?author=[\w-]+&amp;since=[^"]*"[^>]*>\s*([\d,]+) commits?</g))
    commits.set(m[1], (commits.get(m[1]) ?? 0) + Number(m[2].replace(/,/g, '')))
  return commits
}

/** The public repositories committed to this year, by name only in here: commits, stars, main language */
export async function readRepos(year: number, asOf: string) {
  const last = Number(asOf.slice(5, 7))
  const months = await Promise.all(Array.from({ length: last }, (_, i) => {
    const from = `${year}-${String(i + 1).padStart(2, '0')}-01`
    const to = new Date(Date.UTC(year, i + 1, 0)).toISOString().slice(0, 10)
    // the profile's own request for its activity: without the header the profile comes back without it
    return page(`https://github.com/${USER}?action=show&controller=profiles&tab=contributions&user_id=${USER}&from=${from}&to=${to}`, { 'x-requested-with': 'XMLHttpRequest' })
  }))
  const commits = new Map<string, number>()
  for (const [name, n] of months.flatMap(html => [
    ...parseActivity(html),
  ]))
    commits.set(name, (commits.get(name) ?? 0) + n)
  if (!commits.size)
    throw new Error('no repositories in the activity')
  return Promise.all([...commits].map(async ([name, n]) => {
    const r = JSON.parse(await page(`https://api.github.com/repos/${name}`, { accept: 'application/vnd.github+json' })) as { stargazers_count?: unknown, language?: unknown }
    if (typeof r.stargazers_count !== 'number')
      throw new TypeError('repository without stars')
    return {
      commits: n,
      stars: r.stargazers_count,
      language: typeof r.language === 'string'
        ? r.language
        : null,
    }
  }))
}

export async function readCalendar(year: number) {
  return parseCalendar(await page(`https://github.com/users/${USER}/contributions?from=${year}-01-01&to=${year}-12-31`), year)
}

/** The year as GitHub has it now; throws when the calendar can't be read */
export async function readYear(now = new Date()): Promise<Year> {
  const year = now.getUTCFullYear()
  const asOf = now.toISOString().slice(0, 10)
  const [daily, list] = await Promise.all([
    readCalendar(year),
    readRepos(year, asOf).catch(() => null),
  ])
  return {
    year,
    asOf,
    daily,
    repos: list ?? (snapshot.year === year
      ? snapshot.repos
      : []),
    live: true,
  }
}

/** GET /api/year  the year record, live or the snapshot; never an error */
export async function GET(): Promise<Response> {
  try {
    return Response.json(await readYear(), {
      headers: { 'cache-control': CACHE },
    })
  }
  catch {
    return Response.json({ ...snapshot, live: false }, {
      headers: { 'cache-control': CACHE_SNAPSHOT },
    })
  }
}
