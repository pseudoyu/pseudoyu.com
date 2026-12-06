import { fetchDiscussion } from './_discussion.js'

// The same CDN cache as /api/daily: a reply shows up within five minutes
const CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
const POST_ID = /^[1-9]\d*$/

/**
 * GET /api/daily/comments?post=  the replies under a Daily post in the channel's Telegram discussion,
 * numbered instead of named (api/daily/_discussion.ts)
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const post = params.get('post')
  if ([
    ...params.keys(),
  ].some(name => name !== 'post') || !post || !POST_ID.test(post)) {
    return Response.json({ error: 'Bad request' }, { status: 400 })
  }

  // The designations come from this key; without it the comments stay off rather than numbered by a guessable hash
  const key = process.env.DAILY_ALIAS_KEY
  if (!key) {
    console.error('DAILY_ALIAS_KEY is not set; Daily comments are off')
    return Response.json({ error: 'Daily comments are off' }, { status: 503 })
  }

  try {
    const discussion = await fetchDiscussion(Number(post), key)
    return Response.json(discussion ?? { error: 'Not found' }, {
      status: discussion ? 200 : 404,
      headers: { 'cache-control': CACHE },
    })
  }
  catch (error) {
    console.error(error)
    return Response.json({ error: 'Telegram is unavailable' }, { status: 502 })
  }
}
