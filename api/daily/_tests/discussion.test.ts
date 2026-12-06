import type { DailyComment } from '../_shared.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { designationOf, parseDiscussion } from '../_discussion.js'

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf-8')
const KEY = 'test-alias-key'
const parse = (name: string, key = KEY) => parseDiscussion(fixture(name), key)!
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

  it('keeps a sticker as its kind only', () => {
    const { comments } = parse('discussion-4691.html')
    const sticker = comments.find(c => c.kind === 'sticker')!
    assert.equal(sticker.html, '')
    assert.match(sticker.designation, DESIGNATION)
    assert.equal(comments[1].replyTo, comments[0].designation)
  })

  it('returns no comments for a post nobody answered, and null where Telegram has no discussion', () => {
    assert.deepEqual(parse('discussion-4690.html'), { comments: [], total: 0 })
    assert.equal(parseDiscussion(fixture('discussion-unavailable.html'), KEY), null)
  })

  it('throws when the page has neither comments nor an empty notice, so a new layout is not "no comments"', () => {
    assert.throws(() => parseDiscussion('<html><body><div class="tgme_page">Something new</div></body></html>', KEY))
  })

  it('sends nothing that names or points to a commenter', () => {
    const json = JSON.stringify(['discussion-crafted.html', 'discussion-4680.html', 'discussion-4691.html'].map(name => parse(name)))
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
    const html = parseDiscussion(page, KEY)!.comments[1].html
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
    ]
    for (const comment of comments)
      assert.deepEqual(Object.keys(comment).filter(k => !allowed.includes(k as keyof DailyComment)), [])
  })
})
