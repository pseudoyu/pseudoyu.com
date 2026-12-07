import type { Rec } from '../crt-intent.js'
import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { ASKED, completion, intent, REFUSAL, SELF_LINES, spelled, swipeTo, topTopics, tune, typingLine, WHERE, yearsOf } from '../crt-intent.js'
import { swipeOf } from '../eggs-more.js'
import { isLocate, openAt } from '../locate.js'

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
    ]) {
      const a = ask(q)
      assert.equal(a.k, 'say', q)
      assert.equal(a.k === 'say' && a.lines.length, 3, q)
      assert.match(a.k === 'say'
        ? a.lines.join('\n')
        : '', /PSEUDOYU[\s\S]*CLASS[\s\S]*ASAKUSA, TOKYO[\s\S]*RECORDS {2}10 SINCE 2020/)
    }
  })

  it('answers who it is as itself, then offers the admin\'s file', () => {
    for (const q of [
      'who are you',
      'who are you?',
      '你是谁',
      'what are you',
    ]) {
      const a = ask(q)
      assert.deepEqual(a, { k: 'say', lines: SELF_LINES }, q)
    }
    assert.match(SELF_LINES[0], /^I AM THE MACHINE/)
    // the offer it ends on is a line that gives the file
    const file = ask(SELF_LINES.at(-1)!.split(': TYPE ')[1])
    assert.match(file.k === 'say'
      ? file.lines[0]
      : '', /^ADMIN {4}PSEUDOYU/)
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
      '你在哪家公司上班',
      'where is your office',
      // "living" is no living room here, and no word of it opens a camera
      'what does pseudoyu do for a living',
      'what do you do for a living?',
      'what is his day job',
      'what does yu do for work',
      'what do you do for money',
      'how does the admin make money',
      'what does pseudoyu do?',
      'pseudoyu 做什么工作',
      'pseudoyu 是干什么的',
      '他在哪上班',
      '靠什么赚钱',
    ]) {
      assert.deepEqual(ask(q), {
        k: 'say',
        lines: [REFUSAL],
      }, q)
    }
  })

  it('still opens the living room, and the admin\'s doings that are not work', () => {
    assert.deepEqual(ask('living room'), { k: 'channel', n: 3, cam: 1 })
    assert.notDeepEqual(ask('what does pseudoyu do for fun'), {
      k: 'say',
      lines: [REFUSAL],
    })
  })

  it('answers questions put to the Machine in its own voice, never a search miss', () => {
    const cases: [string, number][] = [
      ['why do you watch me', 0],
      ['why does it watch me so closely', 0],
      ['are you watching me?', 0],
      ['can you see me', 0],
      ['why am i being watched', 0],
      ['你为什么看着我', 0],
      ['你在看我吗', 0],
      ['are you alive', 1],
      ['are you real?', 1],
      ['你是活的吗', 1],
      ['machine, can you hear me', 2],
      ['你听得到我吗', 2],
    ]
    for (const [q, k] of cases)
      assert.deepEqual(ask(q), { k: 'say', lines: ASKED[k][1] }, q)
    for (const q of ['what are you', '你是谁'])
      assert.deepEqual(ask(q), { k: 'say', lines: SELF_LINES }, q)
    // terse capitals, each line one short sentence or two
    for (const [, lines] of ASKED) {
      for (const l of lines) {
        assert.equal(l, l.toUpperCase(), l)
        assert.ok(l.length <= 40, l)
      }
    }
  })

  it('leaves a job question to the refusal, not LOCATE, so it is refused once', () => {
    for (const q of [
      '你在哪家公司上班',
      '公司在哪',
      'where is your office',
      'locate the company',
    ])
      assert.equal(isLocate(q), false, q)
    for (const q of ['locate 捏捏', '捏捏在哪', 'where is 饭饭'])
      assert.equal(isLocate(q), true, q)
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

describe('the search behind a question', () => {
  // titles as the archive has them, newest first
  const S: [string, string][] = [
    ['/zh/2023/06/01/weekly_review_20230601', '周报 #40 - 东京'],
    ['/zh/2022/07/01/two_phase_commit_contract_practice_in_solidity', '通过状态锁在 Solidity 智能合约中实现两阶段提交'],
    ['/zh/2022/06/09/learn_solidity_from_scratch_hardhat', 'Solidity 智能合约开发 - Hardhat 框架使用'],
    ['/zh/2022/06/08/learn_solidity_from_scratch_ethersjs', 'Solidity 智能合约开发 - 玩转 ethers.js'],
    ['/zh/2022/05/22/migrate_your_files_to_onedrive_using_mover_io', '通过 mover.io 服务无缝迁移云端网盘文件至 OneDrive'],
    ['/zh/2021/04/02/docker_self_host_notes', 'Docker 自建服务笔记'],
  ]
  const rs: Rec[] = S.map(([path, title], i) => ({
    path,
    title,
    date: '2022-01-01T12:00:00+09:00',
    no: S.length - i,
  }))
  const q = (s: string) => intent(s, rs, 2026)
  const nomatch = (s: string) => {
    const a = q(s)
    assert.equal(a.k, 'say', s)
    assert.ok(a.k === 'say' && a.miss && /^NO MATCH IN 6 RECORDS\. TRY /.test(a.lines[0]), s)
  }

  it('matches whole words, so "so" is not in Solidity', () => {
    const a = q('so closely')
    assert.ok(!(a.k === 'list' && a.hits.some(r => /solidity/i.test(r.title))))
    nomatch('so closely')
  })

  it('does not take "move" for mover.io, and offers the closest by the one rare word', () => {
    const a = q('how did pseudoyu decide to move to tokyo')
    assert.ok(!(a.k === 'list' && /mover/.test(a.hits[0].title)))
    // one word of three (tokyo) is under half: no match, but tokyo is rare and strong, so its record is the closest
    assert.equal(a.k, 'list')
    assert.ok(a.k === 'list' && a.miss)
    assert.equal(a.k === 'list' && a.lead, 'NO MATCH IN 6 RECORDS.')
    assert.equal(a.k === 'list' && a.head, 'CLOSEST: TOKYO')
    assert.deepEqual(a.k === 'list' && a.hits.map(r => r.no), [6])
    // no rare word: still no match
    nomatch('how did they decide to go there')
  })

  it('drops stopwords and Latin words under three letters', () => {
    nomatch('is it so')
    nomatch('me an ox')
    assert.equal(q('ethers').k, 'list')
  })

  it('ranks by how many of the words a record holds', () => {
    const a = q('solidity hardhat')
    assert.equal(a.k === 'list' && a.hits[0].title, 'Solidity 智能合约开发 - Hardhat 框架使用')
    // half the words is enough to be listed, behind the record that holds both
    assert.equal(a.k === 'list' && a.head, '3 MATCHES IN 6 RECORDS')
    // a plural holds its singular, and a topic counts though no title says it
    const b = q('docker contracts')
    assert.deepEqual(b.k === 'list' && b.hits.map(r => r.no), [1, 5])
    assert.equal((q('tokyo') as any).hits?.[0]?.no, 6)
  })

  it('splits a long Chinese run into the words the titles hold, ranked by coverage', () => {
    const cn: Rec[] = [
      ['/a', '周报 #40 - 东京'],
      ['/b', '周报 #68 - 关于写博客这件事与我生活的色彩'],
      ['/c', '在东京的生活'],
      ['/d', '稳定币是什么？'],
    ].map(([path, title], i) => ({
      path,
      title,
      date: '2023-01-01T12:00:00+09:00',
      no: i + 1,
    }))
    const a = intent('东京生活', cn, 2026)
    assert.equal(a.k, 'list')
    assert.equal(a.k === 'list' && a.head, '3 MATCHES IN 4 RECORDS')
    // the record holding both first, then each holding one
    assert.deepEqual(a.k === 'list' && a.hits.map(r => r.no), [3, 1, 2])
  })

  it('puts a run\'s rarer word before its common one, so 生活 alone does not drown 东京', () => {
    // newest first: four records hold only 生活, then one only 东京, the oldest holds both
    const cn: Rec[] = [
      ['/a', '被遗忘的生活一隅'],
      ['/b', '工作随想与被吞噬的生活'],
      ['/c', '生活之书与读书笔记'],
      ['/d', '生活的界限'],
      ['/e', '日本旅行小记 - 东京'],
      ['/f', '在东京的生活'],
    ].map(([path, title], i) => ({
      path,
      title,
      date: '2023-01-01T12:00:00+09:00',
      no: 6 - i,
    }))
    const a = intent('东京生活', cn, 2026)
    assert.equal(a.k, 'list')
    // the record holding both parts of the run, then the one holding the rarer part, then the common part's
    assert.deepEqual(a.k === 'list' && a.hits.map(r => r.no), [1, 2, 6])
  })

  it('finds a long Chinese phrase by half its pairs of characters', () => {
    const a = q('智能合约的开发框架')
    assert.equal(a.k, 'list')
    assert.match(a.k === 'list'
      ? a.hits[0].title
      : '', /智能合约开发/)
  })
})

describe('lists longer than they show', () => {
  const many: Rec[] = Array.from({ length: 30 }, (_, i) => ({
    path: `/zh/2023/01/${i}/weekly_review_${i}`,
    title: `周报 #${i}`,
    date: '2023-01-01T12:00:00+09:00',
    no: 30 - i,
  }))
  it('keeps the matches past the three shown for a +K MORE row', () => {
    const a = intent('weekly', many, 2026)
    assert.equal(a.k === 'list' && a.head, '30 MATCHES IN 30 RECORDS')
    assert.equal(a.k === 'list' && a.hits.length, 3)
    assert.equal(a.k === 'list' && a.rest?.length, 27)
  })
  it('and a year\'s records past the five', () => {
    const a = intent('2023', many, 2026)
    assert.equal(a.k === 'list' && a.hits.length, 5)
    assert.equal(a.k === 'list' && a.rest?.length, 25)
  })
})

describe('one spelling on the glass', () => {
  it('says IRRELEVANT, and a field in capitals like its value', () => {
    assert.equal(spelled('Category: NON-RELEVANT'), 'CATEGORY: IRRELEVANT')
    assert.equal(spelled('Probability: 81%'), 'PROBABILITY: 81%')
    assert.equal(spelled('Time Frame: 2020–2026'), 'TIME FRAME: 2020–2026')
    assert.equal(spelled('CLASS: non-relevant'), 'CLASS: IRRELEVANT')
    // a line that is not a record field keeps its case
    assert.equal(spelled('ls [-a]     every section; -a, the rest'), 'ls [-a]     every section; -a, the rest')
    assert.equal(spelled('Hyperledger Fabric: notes on it'), 'Hyperledger Fabric: notes on it')
  })
})

describe('LOCATE on a short glass', () => {
  it('opens on the question over the subject line until anything else is asked', () => {
    const answer = [
      { t: 'help', p: true },
      { t: 'ASK IN PLAIN WORDS' },
      { t: 'locate 捏捏', p: true },
      { t: 'SUBJECT: 捏捏 · CLASS: ASSET · CAT', head: true },
      { t: '12 SIGHTINGS' },
      { t: '捏捏' },
      { t: '[R-195] …' },
    ]
    assert.equal(openAt(answer), 2)
    assert.equal(openAt([
      ...answer,
      { t: 'ls', p: true },
      { t: 'posts/' },
    ]), -1)
    assert.equal(openAt(answer.slice(0, 2)), -1)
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

describe('Tab at the prompt', () => {
  const cmds = [
    'help',
    'ls',
    'cd',
    'cat',
    'cam',
    'ch',
    'can you hear me?',
  ]
  const dirs = [
    'posts',
    'notes',
    'photos',
    'projects',
    'whoami',
  ]
  const tab = (v: string, listed = '') => completion(v, cmds, dirs, listed)

  it('completes a command, and what cd and cam take', () => {
    assert.deepEqual(tab('he'), { to: 'help ' })
    assert.deepEqual(tab('can'), { to: 'can you hear me?' })
    assert.deepEqual(tab('cd no'), { to: 'cd notes' })
    assert.deepEqual(tab('cd pr'), { to: 'cd projects' })
    assert.deepEqual(tab('cam '), {
      list: ['1', '2', '3', '4', '5', '6'],
    })
    assert.deepEqual(tab('cd p'), {
      list: ['posts', 'photos', 'projects'],
    })
    assert.deepEqual(tab('c'), {
      list: [
        'cd',
        'cat',
        'cam',
        'ch',
        'can you hear me?',
      ],
    })
    assert.deepEqual(tab('ca'), {
      list: ['cat', 'cam', 'can you hear me?'],
    })
  })

  // a keyboard that came into the prompt must be able to leave it: Tab is the prompt's only where it does something
  it('lets the focus move on where there is nothing to complete', () => {
    assert.equal(tab('help '), null)
    assert.equal(tab('posts about rsshub'), null)
    assert.equal(tab('cd notes'), null)
    assert.equal(tab('cam 4'), null)
    assert.equal(tab('cd zz'), null)
  })

  it('lists the matches once, then lets the focus move on', () => {
    assert.equal(tab('cd p', 'cd p'), null)
    assert.deepEqual(tab('cd p', 'c'), {
      list: ['posts', 'photos', 'projects'],
    })
  })
})

describe('a finger across the glass changes channel, as ryOS swipes between windows on a phone', () => {
  const chans = [1, 2, 3, 4]
  it('swiped left the next channel, right the one before', () => {
    assert.equal(swipeTo(chans, 2, swipeOf(-60, 5, 200)), 3)
    assert.equal(swipeTo(chans, 2, swipeOf(60, -5, 200)), 1)
  })
  it('follows the panel\'s order, hidden channels included once open', () => {
    assert.equal(swipeTo([1, 2, 3, 4, 5, 0], 5, 'ArrowLeft'), 0)
  })
  it('a short swipe, a tap, or one more down than across (the scrollback), is not one', () => {
    assert.equal(swipeTo(chans, 2, swipeOf(-30, 0, 200)), null)
    assert.equal(swipeTo(chans, 2, swipeOf(-60, 70, 200)), null)
    assert.equal(swipeTo(chans, 2, swipeOf(2, 1, 90)), null)
  })
  it('nothing past either end', () => {
    assert.equal(swipeTo(chans, 4, 'ArrowLeft'), null)
    assert.equal(swipeTo(chans, 1, 'ArrowRight'), null)
  })
})
