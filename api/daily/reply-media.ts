import { discussionUrl, replyFile } from './_discussion.js'
import { isTelegramMedia } from './_shared.js'
import { fetchHtml } from './_telegram.js'

const POST_ID = /^[1-9]\d{0,6}$/
// As Telegram writes a reply's time, and as /api/daily/comments passes it on
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+00:00$/
const FILE = /^(?:photo-\d{1,2}|sticker|sticker-video)$/
const PARAMS = new Set(['post', 'at', 'file'])
// Photos and stickers: Telegram's own stickers top out well below this
const MAX_BYTES = 10 * 1024 * 1024
// Told by their first bytes: Telegram labels a sticker application/octet-stream and its thumbnail image/jpeg
const SIGNATURES: [string, (b: Uint8Array) => boolean][] = [
  [
    'image/jpeg',
    b => b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF,
  ],
  [
    'image/png',
    b => b[0] === 0x89 && ascii(b, 1, 4) === 'PNG',
  ],
  [
    'image/gif',
    b => ascii(b, 0, 4) === 'GIF8',
  ],
  [
    'image/webp',
    b => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP',
  ],
  [
    'video/webm',
    b => b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3,
  ],
]
function fail(body: string, status: number) {
  return new Response(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
}

/**
 * GET /api/daily/reply-media?post=4574&at=2026-08-07T14:23:05+00:00&file=sticker  a photo or sticker of a reply
 * under a Daily post. Its URL is looked up in the post's public discussion, so nothing but that thread's media
 * comes through, and Telegram's tokened address never reaches the page. Served as the type its bytes are, or not at all
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const post = params.get('post') ?? ''
  const at = params.get('at') ?? ''
  const file = params.get('file') ?? ''
  if ([
    ...params.keys(),
  ].some(name => !PARAMS.has(name)) || !POST_ID.test(post) || !AT.test(at) || !FILE.test(file)) {
    return new Response('Bad request', { status: 400 })
  }

  let target: string | undefined
  try {
    target = replyFile(await fetchHtml(discussionUrl(Number(post))), at, file)
  }
  catch {
    return fail('Telegram is unavailable', 502)
  }
  if (!target)
    return fail('Not found', 404)
  if (!isTelegramMedia(target))
    return fail('Not allowed', 403)

  let bytes: Uint8Array
  try {
    // A followed redirect could land outside Telegram's CDN
    const upstream = await fetch(target, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
    if (!upstream.ok || Number(upstream.headers.get('content-length')) > MAX_BYTES)
      return fail('Upstream fetch failed', 502)
    bytes = new Uint8Array(await upstream.arrayBuffer())
  }
  catch {
    return fail('Upstream fetch failed', 502)
  }
  const type = SIGNATURES.find(([, matches]) => matches(bytes))?.[0]
  if (!type || bytes.length > MAX_BYTES)
    return fail('Unsupported media', 502)

  return new Response(bytes, {
    headers: {
      'content-type': type,
      'cache-control': 'public, max-age=86400, s-maxage=86400',
      'x-content-type-options': 'nosniff',
    },
  })
}

function ascii(bytes: Uint8Array, from: number, to: number): string {
  return String.fromCharCode(...bytes.subarray(from, to))
}
