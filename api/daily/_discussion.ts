import type { Cheerio, CheerioAPI } from 'cheerio/slim'
import type { AnyNode, Element, Text } from 'domhandler'
import type { DailyComment, DailyCommentMedia, DailyDiscussion } from './_shared.js'
import { createHmac } from 'node:crypto'
import { load } from 'cheerio/slim'
import { ADMIN_USERNAME, CHANNEL, replyMediaUrl } from './_shared.js'
import { backgroundOf, fetchHtml, ratioOf, render } from './_telegram.js'

// The first 50 replies; Telegram's own count says when there are more
const LIMIT = 50
const ADMIN = 'ADMIN'
const ADMINS = new Set([ADMIN_USERNAME, CHANNEL])
// Telegram usernames: 4 (the auctioned ones) to 32 letters, digits and underscores, starting with a letter
const USERNAME = /^[a-z]\w{3,31}$/i
const MENTION = /(?<![\w.])@([a-z]\w{3,31})/gi
const TELEGRAM_HOSTS = new Set(['t.me', 'telegram.me', 'telegram.dog'])
const KINDS: [DailyComment['kind'], string][] = [
  ['photo', '.tgme_widget_message_photo_wrap'],
  ['sticker', '.tgme_widget_message_sticker_wrap'],
  ['voice', '.tgme_widget_message_voice_player'],
  ['video', '.tgme_widget_message_video_player, .tgme_widget_message_roundvideo_player'],
  ['file', '.tgme_widget_message_document_wrap'],
]

export type Author = { username: string } | { name: string }

export function discussionUrl(post: number): string {
  return `https://t.me/${CHANNEL}/${post}?embed=1&discussion=1&comments_limit=${LIMIT}`
}

export async function fetchDiscussion(post: number, key: string): Promise<DailyDiscussion | null> {
  return parseDiscussion(await fetchHtml(discussionUrl(post)), key, post)
}

/**
 * 'NNN-NN-NNNN' from HMAC-SHA256 of the username (any case), or of the display name for people
 * without one. Without the key nobody can tell who a number is, so there is no keyless fallback
 */
export function designationOf(author: Author, key: string): string {
  if (!key)
    throw new Error('DAILY_ALIAS_KEY is not set')
  const id = 'username' in author
    ? `u:${author.username.toLowerCase()}`
    : `n:${author.name.normalize('NFC').trim()}`
  const digits = String(createHmac('sha256', key).update(id).digest().readBigUInt64BE(0) % 1_000_000_000n).padStart(9, '0')
  return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`
}

/**
 * Parses t.me's discussion embed of a channel post. Returns null where the post has no discussion,
 * and throws when the page is neither a list of replies nor an empty one: a new layout must not
 * look like "no comments"
 */
export function parseDiscussion(html: string, key: string, post: number): DailyDiscussion | null {
  if (!key)
    throw new Error('DAILY_ALIAS_KEY is not set')
  const $ = load(html)
  const history = $('.js-message_history')
  const notice = history.find('.tme_no_messages_found')
  if (/not available/i.test(notice.text()))
    return null
  const messages = history.find('.tgme_widget_message[data-post-id]').toArray().map(element => $(element)).filter(message => !message.hasClass('service_message'))
  if (!history.length || (!messages.length && !notice.length))
    throw new Error('Telegram discussion page has neither replies nor an empty notice; did the layout change?')

  const mention = (username: string) => ADMINS.has(username.toLowerCase())
    ? ADMIN
    : designationOf({ username }, key)
  const designations = new Map<string, string>()
  const parsed = messages.map((message) => {
    const author = authorOf(message)
    const designation = 'username' in author && ADMINS.has(author.username.toLowerCase())
      ? ADMIN
      : designationOf(author, key)
    designations.set(message.attr('data-post-id')!, designation)
    return { message, designation }
  })

  const comments = parsed.flatMap(({ message, designation }): DailyComment[] => {
    const kind = KINDS.find(([, selector]) => message.find(selector).length)?.[0] ?? 'text'
    const html = textOf($, message.find('.js-message_text').first(), mention)
    const time = message.find('.tgme_widget_message_date time').attr('datetime')
    if (!time || (kind === 'text' && !html))
      return []
    const replyTo = designations.get(message.find('.js-reply_to').attr('data-reply-to') ?? '')
    const files = filesOf($, message)
    const media = [...files].filter(([name]) => name !== 'sticker-video').map(([name, { ratio }]): DailyCommentMedia => ({
      src: replyMediaUrl(post, time, name),
      ...(name === 'sticker' && files.has('sticker-video') && {
        video: replyMediaUrl(post, time, 'sticker-video'),
      }),
      ...(ratio && { ratio }),
    }))
    return [
      {
        designation,
        admin: designation === ADMIN,
        time,
        html,
        kind,
        ...(replyTo && { replyTo }),
        ...(media.length && { media }),
      },
    ]
  })
  const count = Number($('.js-header').first().text().match(/\d+/)?.[0] ?? 0)
  return {
    comments,
    total: Math.max(count, comments.length),
  }
}

/**
 * What a link into Telegram says about a person: their username (t.me/name, name.t.me, telegram.me/name?start=…),
 * 'redact' for anything else that could lead to someone (a phone number, an invite), or undefined for a link
 * that is not Telegram's, or is a post of this channel
 */
export function telegramLink(href: string): { username: string } | 'redact' | undefined {
  if (/^tg:/i.test(href))
    return 'redact'
  let url: URL
  try {
    url = new URL(href)
  }
  catch {
    return
  }
  const host = url.hostname.toLowerCase()
  const sub = host.endsWith('.t.me') && host.slice(0, -'.t.me'.length)
  if (!sub && !TELEGRAM_HOSTS.has(host))
    return
  if (sub) {
    return USERNAME.test(sub)
      ? { username: sub }
      : 'redact'
  }
  const path = url.pathname.split('/').filter(Boolean)
  if (path.length === 1 && USERNAME.test(path[0]))
    return { username: path[0] }
  if (path.length === 2 && path[0].toLowerCase() === CHANNEL && /^\d+$/.test(path[1]))
    return
  return 'redact'
}

/**
 * The Telegram URL of a reply's file, named as in replyMediaUrl, found by the second the reply was sent;
 * undefined once the reply is gone
 */
export function replyFile(html: string, at: string, file: string): string | undefined {
  const $ = load(html)
  for (const element of $('.js-message_history .tgme_widget_message[data-post-id]').toArray()) {
    const message = $(element)
    const url = message.find('.tgme_widget_message_date time').attr('datetime') === at
      ? filesOf($, message).get(file)?.url
      : undefined
    if (url)
      return url
  }
  return undefined
}

/**
 * A reply's photos and sticker on Telegram's CDN, by the names /api/daily/reply-media takes. A sticker's
 * image is the sticker itself, a moving one's still, or for a Lottie one Telegram's thumbnail of it; avatars
 * and the quoted message's thumbnail are never among them
 */
function filesOf($: CheerioAPI, message: Cheerio<Element>): Map<string, { url: string, ratio?: number }> {
  const files = new Map<string, { url: string, ratio?: number }>()
  message.find('.tgme_widget_message_photo_wrap').each((i, element) => {
    const url = backgroundOf($(element).attr('style'))
    if (url) {
      files.set(`photo-${i}`, {
        url,
        ratio: ratioOf($(element).find('.tgme_widget_message_photo').attr('style')),
      })
    }
  })
  const sticker = message.find('.tgme_widget_message_sticker_wrap').first()
  if (!sticker.length)
    return files
  const ratio = ratioOf(sticker.find('[style*="padding-top"]').first().attr('style'))
  const video = sticker.find('video.js-videosticker_video').first()
  const still = sticker.find('.js-sticker_image').attr('data-webp')
    || video.find('img').attr('src')
    || message.find('.js-reply_tpl .js-sticker_thumb').attr('data-webp')
  if (still)
    files.set('sticker', { url: still, ratio })
  if (video.attr('src')) {
    files.set('sticker-video', {
      url: video.attr('src')!,
      ratio,
    })
  }
  return files
}

function authorOf(message: Cheerio<Element>): Author {
  const author = message.find('.tgme_widget_message_author_name').first()
  const link = telegramLink(author.attr('href') ?? '')
  const username = typeof link === 'object' && link.username
  return username
    ? { username }
    : {
        name: (author.find('.name').first().text() || author.text()).trim(),
      }
}

/** The comment's text through the /api/daily allowlist, with every way to name a person replaced */
function textOf($: CheerioAPI, text: Cheerio<Element>, mention: (username: string) => string): string {
  if (!text.length)
    return ''
  // explicit casts: Vercel's TypeScript build does not narrow domhandler nodes by `type`
  const walk = (node: AnyNode) => {
    if (node.type === 'text')
      (node as Text).data = (node as Text).data.replace(MENTION, (_, username: string) => `@${mention(username)}`)
    else if (node.type === 'tag')
      (node as Element).children.forEach(walk)
  }
  text.contents().toArray().forEach(walk)
  text.find('a').each((_, element) => {
    const link = telegramLink(element.attribs.href ?? '')
    if (typeof link === 'object')
      $(element).replaceWith(`@${mention(link.username)}`)
    else if (link === 'redact')
      $(element).replaceWith('[REDACTED]')
  })
  return text.contents().toArray().map(node => render($, node)).join('').trim()
}
