// What Yu's computers say right now, from heyanpo.com (5 minutes delayed there), trimmed to what pseudoyu.com shows:
// counts and kinds of agents, never what they work on; the weather and days of Asakusa, never closer

const SOURCE = 'https://heyanpo.com/api'
const CACHE = 's-maxage=60, stale-while-revalidate=300'
const TIMEOUT = 3000
const KINDS = ['claude', 'codex', 'gemini', 'alma'] as const
const TRACKS = 12

type Obj = Record<string, unknown>
function obj(v: unknown): Obj | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
    ? v as Obj
    : null
}
function text(v: unknown, max = 120) {
  return typeof v === 'string' && v.trim()
    ? v.trim().slice(0, max)
    : null
}
function num(v: unknown) {
  return typeof v === 'number' && Number.isFinite(v)
    ? v
    : null
}
function count(v: unknown) {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 999
    ? v
    : 0
}
function lamp(v: unknown) {
  return v === 'on'
    ? true
    : v === 'off'
      ? false
      : null
}
function link(v: unknown) {
  return typeof v === 'string' && /^https:\/\//.test(v)
    ? v
    : null
}
function list(v: unknown) {
  return Array.isArray(v)
    ? v.map(obj).filter(x => x !== null)
    : []
}
// the playlists' sleeves only ever come from Spotify's image host
const COVER = /^https:\/\/i\.scdn\.co\/image\/[A-Za-z0-9]+$/
const SPOTIFY_ID = /^[A-Z0-9]{22}$/i

async function get(path: string): Promise<Obj | null> {
  try {
    const response = await fetch(`${SOURCE}/${path}`, {
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { accept: 'application/json' },
    })
    return response.ok
      ? obj(await response.json())
      : null
  }
  catch {
    return null
  }
}

// heyanpo sends the song as "title · artist"
function song(v: unknown) {
  const o = obj(v)
  if (o) {
    const title = text(o.title)
    return title
      ? { title, artist: text(o.artist) ?? '' }
      : null
  }
  const line = text(v)
  if (!line)
    return null
  const cut = line.lastIndexOf(' · ')
  return cut > 0
    ? {
        title: line.slice(0, cut),
        artist: line.slice(cut + 3),
      }
    : { title: line, artist: '' }
}

function node(host: unknown, on: boolean | null) {
  const h = obj(host)
  const load = h?.load === 'idle' || h?.load === 'busy' || h?.load === 'full'
    ? h.load
    : null
  const power = h?.power === 'ac' || h?.power === 'battery'
    ? h.power
    : null
  // `up` is hours since it started
  return {
    on,
    load,
    power,
    up: num(h?.up),
  }
}

function playlist(v: unknown) {
  const p = obj(v)
  const id = text(p?.id)
  if (!p || !id || !SPOTIFY_ID.test(id))
    return null
  const tracks = list(p.tracks).slice(0, TRACKS).flatMap((t) => {
    const title = text(t.title)
    if (!title)
      return []
    const tid = text(t.id)
    const cover = text(t.cover, 200)
    return [
      {
        title,
        artist: text(t.artist) ?? '',
        cover: cover && COVER.test(cover)
          ? cover
          : null,
        id: tid && SPOTIFY_ID.test(tid)
          ? tid
          : null,
      },
    ]
  })
  return {
    id,
    name: text(p.name, 80) ?? '',
    total: count(p.total) || tracks.length,
    tracks,
  }
}

export function trim(home: Obj | null, records: Obj | null, at: number) {
  const mini = obj(home?.mini)
  const peers = obj(home?.peers)
  const hosts = obj(home?.hosts)
  const kinds = obj(mini?.kinds)
  const weather = obj(home?.weather)
  const days = obj(home?.days)
  const leaves = obj(home?.leaves)
  const by = leaves?.by
  // heyanpo counts the mini away after a quarter hour without a push; away, nothing it last said counts
  const live = mini?.live === true
  return {
    at,
    admin: mini
      ? {
          online: live,
          screen: live
            ? lamp(mini.display)
            : null,
        }
      : null,
    agents: mini
      ? {
          n: live
            ? count(mini.agents)
            : 0,
          kinds: Object.fromEntries(KINDS.map(k => [
            k,
            live
              ? count(kinds?.[k])
              : 0,
          ])) as Record<(typeof KINDS)[number], number>,
        }
      : null,
    song: live
      ? song(mini.song)
      : null,
    nodes: home
      ? {
          mini: node(hosts?.mini, mini ? live : null),
          mbp: node(hosts?.mbp, lamp(peers?.mbp)),
          arch: node(hosts?.arch, lamp(peers?.arch)),
        }
      : null,
    weather: weather
      ? {
          temp: num(weather.temp),
          kind: text(weather.kind, 24),
          code: num(weather.code),
          cloud: num(weather.cloud),
          day: typeof weather.day === 'boolean'
            ? weather.day
            : null,
          sunrise: text(weather.sunrise, 5),
          sunset: text(weather.sunset, 5),
        }
      : null,
    days: days
      ? {
          today: list(days.today).map(d => ({
            en: text(d.en),
            zh: text(d.zh),
            url: link(d.url),
          })),
          next: list(days.next).slice(0, 2).map(d => ({
            en: text(d.en),
            zh: text(d.zh),
            from: text(d.from, 10),
            url: link(d.url),
          })),
        }
      : null,
    leaves: leaves
      ? {
          trees: list(leaves.trees).map(t => ({
            tree: text(t.tree, 24),
            turned: text(t.turned, 10),
          })),
          by: text(obj(by)?.en ?? by, 160),
          url: link(leaves.url),
        }
      : null,
    playlists: records
      ? {
          likes: playlist(records.likes),
          lake: playlist(records.lake),
        }
      : null,
  }
}

export type Now = ReturnType<typeof trim>

/** GET /api/now  Yu's live state, one trimmed object; a source that fails leaves its parts null */
export async function GET(): Promise<Response> {
  const at = Math.floor(Date.now() / 1000)
  const [home, records] = await Promise.all([
    get('home'),
    get('records'),
  ])
  const headers = { 'cache-control': CACHE }
  if (!home && !records)
    return Response.json({ at, down: true }, { headers })
  return Response.json(trim(home, records, at), { headers })
}
