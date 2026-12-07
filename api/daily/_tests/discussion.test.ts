import type { DailyComment } from '../_shared.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { designationOf, parseDiscussion, replyFile } from '../_discussion.js'
import { replyMediaUrl } from '../_shared.js'

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf-8')
const KEY = 'test-alias-key'
// the post a fixture is the discussion of: its number, or any for the crafted ones
const parse = (name: string, key = KEY) => parseDiscussion(fixture(name), key, Number(name.match(/\d+/)?.[0] ?? 1))!
const DESIGNATION = /^\d{3}-\d{2}-\d{4}$/

describe('parseDiscussion', () => {
  it('reads each comment of a real thread, with ADMIN for Yu and the reply it answers', () => {
    const { comments, total } = parse('discussion-4680.html')
    assert.equal(total, 3)
    assert.deepEqual(comments.map(c => [c.admin, c.kind, c.html, c.time]), [
      [
        false,
        'text',
        '这么硬核',
        '2026-11-25T17:08:03+00:00',
      ],
      [
        false,
        'text',
        '诶时间顺序的话是伊利亚特先？',
        '2026-11-25T22:59:22+00:00',
      ],
      [
        true,
        'text',
        '对的 我是想起来前段时间奥德赛电影上映才有点想先看一下，发现很有意思就继续往前读了',
        '2026-11-25T23:28:47+00:00',
      ],
    ])
    assert.match(comments[0].designation, DESIGNATION)
    assert.match(comments[1].designation, DESIGNATION)
    assert.notEqual(comments[0].designation, comments[1].designation)
    assert.equal(comments[2].designation, 'ADMIN')
    assert.equal(comments[2].replyTo, comments[1].designation)
    assert.equal(comments[0].replyTo, undefined)
  })

  it('shows a sticker through our own address, never Telegram\'s', () => {
    const { comments } = parse('discussion-4691.html')
    const sticker = comments.find(c => c.kind === 'sticker')!
    assert.equal(sticker.html, '')
    assert.deepEqual(sticker.media, [
      {
        src: replyMediaUrl(4691, '2026-12-05T18:55:13+00:00', 'sticker'),
        ratio: 100 / 111.7903930131,
      },
    ])
    assert.match(sticker.designation, DESIGNATION)
    assert.equal(comments[1].replyTo, comments[0].designation)
  })

  it('gives a still to every kind of sticker, and a moving one\'s WebM to play over it', () => {
    const at = (time: string) => parse('discussion-4574.html').comments.find(c => c.time === time)!
    assert.deepEqual(at('2026-08-07T14:23:05+00:00').media, [
      {
        src: replyMediaUrl(4574, '2026-08-07T14:23:05+00:00', 'sticker'),
        ratio: 1,
      },
    ])
    assert.deepEqual(at('2026-08-07T14:24:11+00:00').media, [
      {
        src: replyMediaUrl(4574, '2026-08-07T14:24:11+00:00', 'sticker'),
        video: replyMediaUrl(4574, '2026-08-07T14:24:11+00:00', 'sticker-video'),
        ratio: 100 / 73.828125,
      },
    ])
    // a Lottie (.tgs) sticker has no file a browser can draw: Telegram's own still of it stands in
    assert.deepEqual(at('2026-08-10T13:53:14+00:00').media, [
      {
        src: replyMediaUrl(4574, '2026-08-10T13:53:14+00:00', 'sticker'),
        ratio: 1,
      },
    ])
  })

  it('keeps a photo with its caption as the text, and leaves text replies without media', () => {
    const { comments } = parse('discussion-4583.html')
    const [captioned, bare, text] = comments
    assert.equal(captioned.kind, 'photo')
    assert.ok(captioned.html.startsWith('Yu&#39;s 看过 《妇女一直在工作》没'), captioned.html)
    assert.deepEqual(captioned.media, [
      {
        src: replyMediaUrl(4583, '2026-09-11T06:26:50+00:00', 'photo-0'),
        ratio: 100 / 81.5,
      },
    ])
    assert.equal(bare.html, '')
    assert.deepEqual(bare.media, [
      {
        src: replyMediaUrl(4583, '2026-09-11T06:26:56+00:00', 'photo-0'),
        ratio: 100 / 87.375,
      },
    ])
    assert.equal(text.media, undefined)
  })

  it('returns no comments for a post nobody answered, and null where Telegram has no discussion', () => {
    assert.deepEqual(parse('discussion-4690.html'), { comments: [], total: 0 })
    assert.equal(parseDiscussion(fixture('discussion-unavailable.html'), KEY, 1), null)
  })

  it('throws when the page has neither comments nor an empty notice, so a new layout is not "no comments"', () => {
    assert.throws(() => parseDiscussion('<html><body><div class="tgme_page">Something new</div></body></html>', KEY, 1))
  })

  it('sends nothing that names or points to a commenter', () => {
    const json = JSON.stringify([
      'discussion-crafted.html',
      'discussion-4680.html',
      'discussion-4691.html',
      'discussion-4574.html',
      'discussion-4583.html',
    ].map(name => parse(name)))
    for (const leak of [
      // names, usernames (either case), the forward's source, the reply quote's author
      'Alpha',
      'Bravo',
      'Charlie',
      'Delta',
      'Channel Display Name',
      'Maker Fullname',
      'Maker Renamed',
      'Nameonly',
      'Hidden Person',
      'Forward Source',
      'forward_source',
      'Someone Earlier',
      'Service Person',
      'reader_',
      'quiet_friend',
      'mention_maker',
      'Mention_Maker',
      // avatars, photos, user ids, message ids, links to single comments
      'telesco.pe',
      'token',
      '.tgs',
      'avatar',
      'tg://',
      '987654321',
      '?comment=',
      '2000',
      '1204',
      '1205',
      '1207',
      'data-',
      // the quoted text of the replied-to message is not repeated
      '更早的一条',
      // markup outside the allowlist
      '<script',
      'onerror',
      '<img',
    ])
      assert.ok(!json.includes(leak), `found ${leak}`)
  })

  it('gives the same person the same designation on every post, whatever the case of their username', () => {
    const { comments } = parse('discussion-crafted.html')
    const byMaker = comments.filter((_, i) => i === 1 || i === 3)
    assert.equal(byMaker[0].designation, byMaker[1].designation)
    assert.equal(byMaker[0].designation, designationOf({ username: 'Mention_Maker' }, KEY))
    assert.equal(parse('discussion-4680.html').comments[0].designation, parse('discussion-4680.html').comments[0].designation)
  })

  it('makes designations from the key: another key, other numbers', () => {
    const one = designationOf({ username: 'someone' }, KEY)
    assert.match(one, DESIGNATION)
    assert.notEqual(one, designationOf({ username: 'someone' }, 'other-key'))
    assert.notEqual(designationOf({ name: 'someone' }, KEY), one)
    assert.throws(() => designationOf({ username: 'someone' }, ''))
  })

  it('replaces mentions with designations, ADMIN or [REDACTED], and keeps ordinary links', () => {
    const [channel, mentions, photo, forward, voice] = parse('discussion-crafted.html').comments
    assert.equal(channel.admin, true)
    assert.equal(channel.designation, 'ADMIN')
    assert.equal(channel.html, '频道身份补充一句<br><b>加粗</b>')

    assert.equal(mentions.replyTo, 'ADMIN')
    assert.ok(mentions.html.startsWith(`@${designationOf({ username: 'quiet_friend' }, KEY)} 你看 @ADMIN 也在，还有 @${mentions.designation} 自己和 [REDACTED]，`))
    assert.ok(mentions.html.includes('<a href="https://example.com/a?b=1" target="_blank" rel="noopener">example</a>'))

    assert.equal(photo.kind, 'photo')
    assert.equal(photo.html, '配图说明')
    assert.equal(photo.replyTo, mentions.designation)
    assert.equal(photo.designation, designationOf({ name: 'Nameonly Person🍭' }, KEY))

    assert.equal(forward.html, '转发过来的一段')
    assert.equal(voice.kind, 'voice')
    assert.equal(voice.admin, true)
    // it answers a comment that is not on this page
    assert.equal(voice.replyTo, undefined)
  })

  it('names nobody through any other form of Telegram link or a four-letter username', () => {
    const text = [
      '<a href="https://t.me/someone_here?start=x1">a</a>',
      '<a href="https://telegram.me/someone_here">b</a>',
      '<a href="https://telegram.dog/someone_here/">c</a>',
      '<a href="https://someone_here.t.me/">d</a>',
      '<a href="https://t.me/+819012345678">e</a>',
      '<a href="https://t.me/joinchat/AbCdEf">f</a>',
      '<a href="https://t.me/pseudoyulife/3999">g</a>',
      '@abcd',
    ].join(' ')
    const page = fixture('discussion-crafted.html').replace(/(data-post-id="20002">[\s\S]*?js-message_text" dir="auto">)[\s\S]*?(<\/div>)/, `$1${text}$2`)
    const html = parseDiscussion(page, KEY, 1)!.comments[1].html
    const someone = `@${designationOf({ username: 'someone_here' }, KEY)}`
    assert.equal(html.split(someone).length - 1, 4, html)
    assert.ok(!/someone_here|819012345678|AbCdEf|abcd/i.test(html), html)
    assert.equal(html.split('[REDACTED]').length - 1, 2, html)
    assert.ok(html.includes(`@${designationOf({ username: 'abcd' }, KEY)}`), html)
    // a post of this channel is the channel's own, public: it stays a link
    assert.ok(html.includes('href="https://t.me/pseudoyulife/3999"'), html)
  })

  it('leaves service messages out and keeps only the fields the page may have', () => {
    const { comments, total } = parse('discussion-crafted.html')
    assert.equal(comments.length, 5)
    assert.equal(total, 6)
    const allowed: (keyof DailyComment)[] = [
      'designation',
      'admin',
      'time',
      'html',
      'kind',
      'replyTo',
      'media',
    ]
    for (const comment of comments)
      assert.deepEqual(Object.keys(comment).filter(k => !allowed.includes(k as keyof DailyComment)), [])
  })
})

describe('replyFile', () => {
  const page = fixture('discussion-4574.html')
  it('finds a file of the reply sent at that second on Telegram\'s CDN', () => {
    assert.match(replyFile(page, '2026-08-07T14:23:05+00:00', 'sticker')!, /^https:\/\/cdn5\.telesco\.pe\/file\/eb184326bda288ee49f3732a\.webp\?token=/)
    assert.match(replyFile(page, '2026-08-07T14:24:11+00:00', 'sticker-video')!, /\.webm\?token=/)
    assert.equal(replyFile(page, '2026-08-07T14:24:11+00:00', 'sticker'), 'https://cdn5.telesco.pe/file/c833ec712ed2c2cc1c6d1f02')
    assert.equal(replyFile(page, '2026-08-10T13:53:14+00:00', 'sticker'), 'https://cdn4.telesco.pe/file/52cd22dc9da292301e81ec76')
    assert.equal(replyFile(fixture('discussion-4583.html'), '2026-09-11T06:26:50+00:00', 'photo-0'), 'https://cdn5.telesco.pe/file/75b1d4831a49574618d77d49.jpg')
  })

  it('has nothing for a reply that is gone or a file it does not have, and never an avatar', () => {
    assert.equal(replyFile(page, '2026-08-07T14:23:06+00:00', 'sticker'), undefined)
    assert.equal(replyFile(page, '2026-08-10T13:53:14+00:00', 'sticker-video'), undefined)
    assert.equal(replyFile(page, '2026-08-07T14:23:05+00:00', 'photo-0'), undefined)
    assert.equal(replyFile(fixture('discussion-4583.html'), '2026-09-11T08:45:57+00:00', 'photo-0'), undefined)
  })
})
