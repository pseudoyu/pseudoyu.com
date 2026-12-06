// The blog's own comments UI talks to Remark42 (comments.pseudoyu.com) directly. Its session cookies are host-only on
// comments.pseudoyu.com, so www's script cannot read the XSRF token from document.cookie; the nginx in front of
// Remark42 hands it out at GET /xsrf, to https://www.pseudoyu.com only (docs/artideck/specs/2026-12-06-comments-design.md)

export const HOST = 'https://comments.pseudoyu.com'
export const SITE = 'pseudoyu.com'

export interface R42User {
  id: string
  name: string
  picture: string
  admin: boolean
  block?: boolean
  verified?: boolean
}

export interface R42Comment {
  id: string
  pid: string
  /** HTML Remark42 rendered and sanitized */
  text: string
  orig?: string
  user: R42User
  locator: { site: string, url: string }
  score: number
  /** The signed-in reader's own vote: 1, -1 or 0 */
  vote?: number
  time: string
  edit?: { time: string, summary: string }
  pin?: boolean
  delete?: boolean
}

export interface R42Node {
  comment: R42Comment
  replies?: R42Node[]
}

export interface R42Thread {
  comments: R42Node[]
  info: { url: string, count: number, read_only?: boolean, first_time?: string, last_time?: string }
}

export interface R42Config {
  edit_duration: number
  max_comment_size: number
  admins: string[]
  auth_providers: string[]
  readonly_age: number
  anon_vote: boolean
  low_score: number
  critical_score: number
}

export type R42Sort = '+time' | '-time' | '-score'
export type R42Provider = 'github' | 'twitter'

/** The session ended: the reader shows as signed out */
export class Unauthorized extends Error {}

export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

/**
 * The address Remark42 files a post's thread under: always the live site's, with a trailing slash, so a preview or
 *  a local copy shows the real thread
 */
export function threadUrl(path: string): string {
  const url = `https://www.pseudoyu.com${path}`
  return url.endsWith('/')
    ? url
    : `${url}/`
}

interface Options {
  host?: string
  site?: string
  fetch?: typeof globalThis.fetch
  /** A request was refused twice with a fresh token: the session is gone */
  onSignedOut?: () => void
}

export function createClient({ host = HOST, site = SITE, fetch = (...args) => globalThis.fetch(...args), onSignedOut }: Options = {}) {
  let token: Promise<string> | undefined

  // Empty when there is no session (or this page is not on www): requests then go without the header
  const xsrf = () => token ??= fetch(`${host}/xsrf`, { credentials: 'include' })
    .then(r => r.ok
      ? r.text()
      : '')
    .catch(() => '')

  async function request(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
    const headers = new Headers(init.headers)
    const value = await xsrf()
    if (value)
      headers.set('X-XSRF-TOKEN', value)
    const response = await fetch(`${host}${path}`, { ...init, headers, credentials: 'include' })
    if (response.status === 401) {
      // The token may predate a sign-in in another tab: one fresh token, then the session is over
      token = undefined
      if (retry)
        return request(path, init, false)
      onSignedOut?.()
      throw new Unauthorized('Signed out')
    }
    if (!response.ok)
      throw new RequestError(response.status, await response.text().catch(() => ''))
    return response
  }

  const query = (params: Record<string, string | number | undefined>) =>
    new URLSearchParams(Object.entries({ site, ...params }).filter(([, v]) => v !== undefined).map(([k, v]) => [
      k,
      String(v),
    ])).toString()
  const get = async <T>(path: string, params: Record<string, string | number | undefined> = {}) =>
    (await request(`${path}?${query(params)}`)).json() as Promise<T>
  const send = async <T>(method: string, path: string, params: Record<string, string | number | undefined>, body?: unknown) => {
    const response = await request(`${path}?${query(params)}`, {
      method,
      ...(body !== undefined && {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
    return response.json() as Promise<T>
  }
  // Signing in or out changes the session, and with it the token
  const session = async <T>(path: string, params: Record<string, string | number | undefined>) => {
    try {
      return await get<T>(path, params)
    }
    finally {
      token = undefined
    }
  }

  return {
    config: () => get<R42Config>('/api/v1/config'),
    find: (url: string, sort: R42Sort = '+time') => get<R42Thread>('/api/v1/find', { url, format: 'tree', sort }),
    count: (url: string) => get<{ url: string, count: number }>('/api/v1/count', { url }),
    /** The signed-in reader, or null */
    user: () => get<R42User>('/api/v1/user').catch((error) => {
      if (error instanceof Unauthorized)
        return null
      throw error
    }),

    post: ({ text, url, pid }: { text: string, url: string, pid?: string }) =>
      send<R42Comment>('POST', '/api/v1/comment', {}, {
        text,
        ...(pid && { pid }),
        locator: { site, url },
      }),
    edit: (id: string, url: string, text: string) =>
      send<R42Comment>('PUT', `/api/v1/comment/${encodeURIComponent(id)}`, { url }, { text, summary: '' }),
    remove: (id: string, url: string) =>
      send<R42Comment>('PUT', `/api/v1/comment/${encodeURIComponent(id)}`, { url }, { delete: true }),
    vote: (id: string, url: string, direction: 1 | -1) =>
      send<{ id: string, score: number }>('PUT', `/api/v1/vote/${encodeURIComponent(id)}`, { url, vote: direction }),
    /** Remark42's rendering of the Markdown, as HTML it sanitized */
    preview: async (text: string, url: string) =>
      (await request(`/api/v1/preview?${query({})}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          text,
          locator: { site, url },
        }),
      })).text(),
    /** Uploads an image; returns the address to put in the Markdown */
    picture: async (file: Blob) => {
      const form = new FormData()
      form.append('file', file)
      const { id } = await (await request(`/api/v1/picture?${query({})}`, { method: 'POST', body: form })).json() as { id: string }
      return `${host}/api/v1/picture/${id}`
    },

    admin: {
      pin: (id: string, url: string, on: boolean) =>
        send<unknown>('PUT', `/api/v1/admin/pin/${encodeURIComponent(id)}`, {
          url,
          pin: on ? 1 : 0,
        }),
      remove: (id: string, url: string) =>
        send<unknown>('DELETE', `/api/v1/admin/comment/${encodeURIComponent(id)}`, { url }),
      /** ttl in minutes as Remark42's own UI sends it ('1440m', '10080m'); omitted blocks for good */
      block: (userId: string, on: boolean, ttl?: string) =>
        send<unknown>('PUT', `/api/v1/admin/user/${encodeURIComponent(userId)}`, {
          block: on ? 1 : 0,
          ttl,
        }),
      readOnly: (url: string, on: boolean) =>
        send<unknown>('PUT', '/api/v1/admin/readonly', {
          url,
          ro: on ? 1 : 0,
        }),
    },

    /** Opened in a popup; Remark42 comes back to its own page, which closes itself */
    loginUrl: (provider: R42Provider) =>
      `${host}/auth/${provider}/login?${new URLSearchParams({ from: `${host}/web/iframe.html?selfClose`, site })}`,
    anonymousLogin: (name: string) => session<R42User>('/auth/anonymous/login', { user: name, aud: site }),
    /** Step 1 of 2: open t.me/<bot>?start=<token>, then poll telegramCheck */
    telegramStart: () => get<{ token: string, bot: string }>('/auth/telegram/login'),
    telegramCheck: (tokenValue: string) => session<R42User>('/auth/telegram/login', { token: tokenValue }),
    /** Step 1 of 2: Remark42 mails a token to the address */
    emailStart: (address: string, name: string) => get<unknown>('/auth/email/login', { address, user: name }),
    emailConfirm: (tokenValue: string) => session<R42User>('/auth/email/login', { token: tokenValue }),
    /** A sign-in finished elsewhere (the OAuth popup): the next request asks for the new session's token */
    refresh: () => {
      token = undefined
    },
    logout: () => session<unknown>('/auth/logout', {}),
  }
}

export type Remark42Client = ReturnType<typeof createClient>
