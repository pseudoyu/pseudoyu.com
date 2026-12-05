import type { Rec } from '../crt-intent.js'
import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { intent, REFUSAL, topTopics, tune, typingLine, WHERE, yearsOf } from '../crt-intent.js'

// newest first, as machineRecords gives them
const T: [string, string, string][] = [
  ['/posts/weekly_review_109', '周报 #109 - 搬家', '2025-11-30'],
  ['/zh/2024/11/18/rsshub_telegram_channel_integration', 'RSSHub 开发实践 #01：Telegram 频道 RSS 订阅实现与部署方案', '2024-11-18'],
  ['/zh/2024/08/18/weekly_review_20240818', '周报 #68 - 关于写博客这件事与我生活的色彩', '2024-08-18'],
  ['/zh/2023/12/31/yearly_review_2023', '2023 年末回顾', '2023-12-31'],
  ['/zh/2023/06/01/weekly_review_20230601', '周报 #40 - 东京', '2023-06-01'],
  ['/zh/2023/04/18/weekly_review_20230418', '周报 #37 - 浮生半月闲', '2023-04-18'],
  ['/zh/2022/08/15/stablecoin_explaination', '稳定币是什么？', '2022-08-15'],
  ['/zh/2022/06/08/learn_solidity_from_scratch_ethersjs', 'Solidity 智能合约开发 - 玩转 ethers.js', '2022-06-08'],
  ['/zh/2021/03/20/blockchain_hyperledger_fabric_structure', 'Hyperledger Fabric 系统架构详解', '2021-03-20'],
  ['/zh/2020/10/04/comp7404_topic2', 'COMP7404 Topic 2 Beyond Classical Search', '2020-10-04'],
]
const records: Rec[] = T.map(([path, title, date], i) => ({
  path,
  title,
  date: `${date}T12:00:00+09:00`,
  no: T.length - i,
}))
const ask = (q: string) => intent(q, records, 2026)

describe('the CRT in plain words', () => {
  it('does nothing with an empty line', () => {
    assert.deepEqual(ask(''), { k: 'none' })
    assert.deepEqual(ask('   '), { k: 'none' })
  })

  it('picks a record for whoever asks what to read', () => {
    for (const q of [
      'what should I read?',
      'recommend me something',
      '推荐一篇',
      '看什么',
    ])
      assert.equal(ask(q).k, 'random', q)
  })

  it('shows the house, and a named room on its camera', () => {
    for (const q of [
      'show me the house',
      'cameras',
      '房子',
      '家',
    ])
      assert.deepEqual(ask(q), { k: 'channel', n: 3 }, q)
    assert.deepEqual(ask('the kitchen'), { k: 'channel', n: 3, cam: 2 })
    assert.deepEqual(ask('living room'), { k: 'channel', n: 3, cam: 1 })
    assert.deepEqual(ask('卧室'), { k: 'channel', n: 3, cam: 4 })
  })

  it('tunes to the Daily feed', () => {
    for (const q of ['what is on the daily feed?', 'today', '日常'])
      assert.deepEqual(ask(q), { k: 'channel', n: 2 }, q)
  })

  it('goes to the photos', () => {
    for (const q of ['photos', '照片'])
      assert.deepEqual(ask(q), { k: 'go', path: '/photos' }, q)
  })

  it('answers who in a three-line file', () => {
    for (const q of [
      'who is pseudoyu?',
      'about',
      'who are you',
      '你是谁',
    ]) {
      const a = ask(q)
      assert.equal(a.k, 'say', q)
      assert.equal(a.k === 'say' && a.lines.length, 3, q)
      assert.match(a.k === 'say'
        ? a.lines.join('\n')
        : '', /PSEUDOYU[\s\S]*CLASS[\s\S]*ASAKUSA, TOKYO[\s\S]*RECORDS {2}10 SINCE 2020/)
    }
  })

  it('says where only to the city', () => {
    for (const q of ['where do you live?', 'where', '你住哪里']) {
      assert.deepEqual(ask(q), {
        k: 'say',
        lines: [WHERE],
      }, q)
    }
  })

  it('never answers about work but with the refusal', () => {
    for (const q of [
      'where do you work?',
      'who is your employer',
      'what company',
      'what is your job',
      'do you work at a company in tokyo',
      'who do you work for? read',
      '你在哪工作',
      '你的公司',
      '2023 work',
      '工作',
    ]) {
      assert.deepEqual(ask(q), {
        k: 'say',
        lines: [REFUSAL],
      }, q)
    }
  })

  it('counts a year and lists its latest five', () => {
    const a = ask('2023')
    assert.equal(a.k, 'list')
    assert.equal(a.k === 'list' && a.head, '2023 · 3 RECORDS')
    assert.deepEqual(a.k === 'list' && a.hits.map(r => r.no), [7, 6, 5])
    assert.equal(ask('posts from 2022').k, 'list')
    assert.equal(ask('2023年').k, 'list')
    // outside the archive's years it is only a search
    assert.notEqual(ask('2019').k === 'list' && (ask('2019') as any).head.startsWith('2019 ·'), true)
  })

  it('searches titles, file names and topics, the first ready for Enter', () => {
    const a = ask('posts about rsshub')
    assert.equal(a.k, 'list')
    assert.equal(a.k === 'list' && a.hits[0].no, 9)
    assert.equal(a.k === 'list' && a.first, true)
    const b = ask('solidity')
    assert.equal(b.k === 'list' && b.hits[0].no, 3)
    assert.ok(b.k === 'list' && b.hits.length <= 3)
  })

  it('finds a record by its Chinese title', () => {
    for (const q of ['稳定币', '关于稳定币的文章', '系统架构']) {
      const a = ask(q)
      assert.equal(a.k, 'list', q)
      assert.ok(a.k === 'list' && /稳定币|系统架构/.test(a.hits[0].title), q)
    }
  })

  it('offers the commonest topics when nothing matches', () => {
    const a = ask('zebra crossing')
    assert.equal(a.k, 'say')
    assert.match(a.k === 'say'
      ? a.lines[0]
      : '', /^NO MATCH IN 10 RECORDS\. TRY weekly, \w+, \w+$/)
  })
})

describe('the knobs', () => {
  it('notches the years that have records and the commonest topics', () => {
    assert.deepEqual(yearsOf(records), [2020, 2021, 2022, 2023, 2024, 2025])
    assert.equal(topTopics(records)[0], 'weekly')
    assert.ok(topTopics(records).length <= 8)
  })

  it('tunes a year, a topic and both', () => {
    assert.equal(tune(records, 2023, null).head, '2023 · 3 RECORDS')
    assert.equal(tune(records, 2023, 'weekly').head, '2023 · WEEKLY · 2 RECORDS')
    assert.equal(tune(records, null, 'weekly').head, 'ALL YEARS · WEEKLY · 4 RECORDS')
    assert.equal(tune(records, 2020, 'weekly').head, '2020 · WEEKLY · 0 RECORDS')
    assert.ok(tune(records, null, null).hits.length === 5)
  })
})

describe('the typing profile', () => {
  it('says nothing before 40 characters', () => {
    assert.deepEqual(typingLine(39, 10000, 0), [])
  })
  it('counts characters a minute and guesses', () => {
    assert.deepEqual(typingLine(52, 10000, 3), ['TYPING 312 CPM · ERRORS 3 · PROFILE: DEVELOPER, PROBABLY'])
    assert.match(typingLine(40, 20000, 0)[0], /^TYPING 120 CPM · ERRORS 0 · PROFILE: CAREFUL/)
    assert.match(typingLine(60, 10000, 20)[0], /PROFILE: IN A HURRY$/)
  })
})
