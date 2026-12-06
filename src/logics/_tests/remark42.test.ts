import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { createClient, RequestError, threadUrl, Unauthorized } from '../remark42.js'

const HOST = 'https://comments.example'

interface Call { url: string, init: RequestInit }

/** A fetch that answers /xsrf with the next token and everything else with `api(url, call number)` */
function stub(api: (url: string, n: number) => Response, tokens = ['t1', 't2', 't3']) {
  const calls: Call[] = []
  let issued = 0
  let n = 0
  const fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input)
    calls.push({ url, init })
    if (url === `${HOST}/xsrf`)
      return new Response(tokens[issued++] ?? '')
    return api(url, n++)
  }
  const xsrfCalls = () => calls.filter(c => c.url === `${HOST}/xsrf`).length
  const apiCalls = () => calls.filter(c => c.url !== `${HOST}/xsrf`)
  return {
    fetch: fetch as typeof globalThis.fetch,
    calls,
    xsrfCalls,
    apiCalls,
  }
}
const header = (call: Call) => new Headers(call.init.headers).get('X-XSRF-TOKEN')
const json = (body: unknown, status = 200) => Response.json(body, { status })

describe('threadUrl', () => {
  it('files every thread under the live site with a trailing slash, as the old embed did', () => {
    assert.equal(threadUrl('/zh/2025/03/18/weekly_review_87'), 'https://www.pseudoyu.com/zh/2025/03/18/weekly_review_87/')
    assert.equal(threadUrl('/posts/hello/'), 'https://www.pseudoyu.com/posts/hello/')
  })
})

describe('createClient', () => {
  it('asks /xsrf once and sends its token with every request, cookies included', async () => {
    const s = stub(() => json({ url: 'u', count: 3 }))
    const client = createClient({ host: HOST, site: 'pseudoyu.com', fetch: s.fetch })
    await client.count('https://www.pseudoyu.com/a/')
    await client.count('https://www.pseudoyu.com/b/')

    assert.equal(s.xsrfCalls(), 1)
    assert.ok(s.calls.every(c => c.init.credentials === 'include'))
    assert.deepEqual(s.apiCalls().map(header), ['t1', 't1'])
    assert.equal(s.apiCalls()[0].url, `${HOST}/api/v1/count?site=pseudoyu.com&url=https%3A%2F%2Fwww.pseudoyu.com%2Fa%2F`)
  })

  it('sends no token header when /xsrf has none (signed out, or another origin)', async () => {
    const s = stub(() => json({
      comments: [],
      info: { url: 'u', count: 0 },
    }), [''])
    await createClient({ host: HOST, fetch: s.fetch }).find('https://www.pseudoyu.com/a/')
    assert.equal(header(s.apiCalls()[0]), null)
  })

  it('on a 401 fetches a fresh token once and retries', async () => {
    const s = stub((_, n) => n === 0
      ? new Response('', { status: 401 })
      : json({
          id: 'github_1',
          name: 'n',
          picture: '',
          admin: false,
        }))
    const user = await createClient({ host: HOST, fetch: s.fetch }).user()

    assert.equal(user?.id, 'github_1')
    assert.equal(s.xsrfCalls(), 2)
    assert.deepEqual(s.apiCalls().map(header), ['t1', 't2'])
  })

  it('treats a second 401 as signed out, once, without looping', async () => {
    const s = stub(() => new Response('', { status: 401 }))
    let signedOut = 0
    const client = createClient({
      host: HOST,
      fetch: s.fetch,
      onSignedOut: () => signedOut++,
    })

    assert.equal(await client.user(), null)
    await assert.rejects(client.vote('c1', 'https://www.pseudoyu.com/a/', 1), Unauthorized)
    assert.equal(s.apiCalls().length, 4)
    assert.equal(signedOut, 2)
  })

  it('does not retry other errors', async () => {
    const s = stub(() => new Response('too many', { status: 429 }))
    const error = await createClient({ host: HOST, fetch: s.fetch }).find('https://www.pseudoyu.com/a/').catch(e => e)
    assert.ok(error instanceof RequestError)
    assert.equal(error.status, 429)
    assert.equal(s.apiCalls().length, 1)
  })

  it('reads a thread as a tree in the asked order', async () => {
    const s = stub(() => json({
      comments: [],
      info: { url: 'u', count: 0 },
    }))
    await createClient({ host: HOST, fetch: s.fetch }).find('https://www.pseudoyu.com/a/', '-time')
    assert.equal(s.apiCalls()[0].url, `${HOST}/api/v1/find?site=pseudoyu.com&url=https%3A%2F%2Fwww.pseudoyu.com%2Fa%2F&format=tree&sort=-time`)
  })

  it('posts a reply with its thread and parent', async () => {
    const s = stub(() => json({ id: 'c2' }))
    await createClient({ host: HOST, fetch: s.fetch }).post({ text: 'hi', url: 'https://www.pseudoyu.com/a/', pid: 'c1' })
    const [call] = s.apiCalls()
    assert.equal(call.url, `${HOST}/api/v1/comment?site=pseudoyu.com`)
    assert.equal(call.init.method, 'POST')
    assert.deepEqual(JSON.parse(String(call.init.body)), {
      text: 'hi',
      pid: 'c1',
      locator: { site: 'pseudoyu.com', url: 'https://www.pseudoyu.com/a/' },
    })
  })

  it('asks for a new token after signing in or out, since the session changed', async () => {
    const s = stub(() => json({
      id: 'anonymous_x',
      name: 'reader',
      picture: '',
      admin: false,
    }))
    const client = createClient({ host: HOST, fetch: s.fetch })
    await client.anonymousLogin('reader')
    await client.user()
    await client.logout()
    await client.user()

    const login = new URL(s.apiCalls()[0].url)
    assert.equal(`${login.origin}${login.pathname}`, `${HOST}/auth/anonymous/login`)
    assert.deepEqual(Object.fromEntries(login.searchParams), { user: 'reader', aud: 'pseudoyu.com', site: 'pseudoyu.com' })
    assert.equal(s.apiCalls()[2].url, `${HOST}/auth/logout?site=pseudoyu.com`)
    assert.deepEqual(s.apiCalls().map(header), ['t1', 't2', 't2', 't3'])
  })

  it('builds the popup address for an OAuth provider, coming back to a page that closes itself', () => {
    const client = createClient({ host: HOST })
    assert.equal(client.loginUrl('github'), `${HOST}/auth/github/login?from=${encodeURIComponent(`${HOST}/web/iframe.html?selfClose`)}&site=pseudoyu.com`)
  })
})
