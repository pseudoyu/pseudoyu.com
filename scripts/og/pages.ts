// Every page's link preview: its card (what scripts/og/render.ts draws), where the card's picture lives and the words
// beside it. vite.config.ts puts them in each page's head, scripts/og/build.ts draws the pictures; both read this
import type { OgCard } from '../../src/logics/og'
import { readFileSync } from 'node:fs'
import fg from 'fast-glob'
import matter from 'gray-matter'
import { jst } from '../../src/logics/jst'
import { excerpt, ogFile, routeOf, SITE } from '../../src/logics/og'

export interface OgPage {
  route: string
  card: OgCard
  /** the picture's path under public/ and on the site */
  image: string
  description: string
  /** a post's time, for article:published_time */
  published?: string
}

// the sections by path: the name the nav gives them, their drawing, and the terminal line for the pages whose head
// doesn't print one (SubNav.vue's tabs)
const SECTIONS: Record<string, { name: string, glyph: string, cmd?: string, note?: string }> = {
  '/posts': {
    name: 'Blog',
    glyph: 'posts',
    cmd: 'ls -t posts/',
    note: 'written down',
  },
  '/notes': {
    name: 'Notes',
    glyph: 'notes',
    cmd: 'ls -t notes/',
    note: 'shorter ones',
  },
  '/talks': {
    name: 'Talks',
    glyph: 'talks',
    cmd: 'ls talks/',
    note: 'said out loud',
  },
  '/daily': { name: 'Daily', glyph: 'daily' },
  '/photos': { name: 'Photos', glyph: 'photos' },
  '/projects': { name: 'Projects', glyph: 'projects' },
  '/media': { name: 'Media', glyph: 'media' },
  '/friends': { name: 'Friends', glyph: 'friends' },
  '/house': {
    name: 'House',
    glyph: 'house',
    cmd: 'walk house/',
    note: '2LDK',
  },
  '/chat': { name: 'Chat', glyph: 'chat' },
}

const RENDERER = new URL('./render.ts', import.meta.url)
/** the drawing's own version: its source, so a change to how cards look renames every picture */
export const VERSION = readFileSync(RENDERER, 'utf-8')

/** Every page's preview, read from pages/; posts numbered as the CRT numbers them (machineRecords, oldest R-001) */
export function ogPages(cwd = process.cwd()): OgPage[] {
  const files = fg.sync('pages/**/*.md', { cwd })
  const read = files.map((file) => {
    const { data, content } = matter(readFileSync(`${cwd}/${file}`, 'utf-8'))
    return {
      route: routeOf(file),
      fm: data as Record<string, any>,
      content,
    }
  })
  const records = read
    .filter(p => /^\/(?:posts|zh|notes)\//.test(p.route) && p.fm.date && !p.fm.draft && !p.fm.redirect)
    .sort((a, b) => +new Date(b.fm.date) - +new Date(a.fm.date))
  const no = new Map(records.map((p, i) => [p.route, records.length - i]))
  const count = (type: string) => records.filter(p => String(p.fm.type || 'blog').split('+').includes(type)).length
  const since = Math.min(...records.map(p => +jst(p.fm.date).slice(0, 4)))

  const pages: OgPage[] = []
  for (const { route, fm, content } of read) {
    let card: OgCard | undefined
    let description = String(fm.description || '')
    if (no.has(route)) {
      card = {
        kind: 'post',
        title: String(fm.title).trim(),
        no: no.get(route)!,
        date: jst(fm.date).slice(0, 10),
        type: String(fm.type || 'blog'),
        lang: fm.lang,
        length: fm.duration,
      }
      description ||= excerpt(content)
    }
    else if (route === '/') {
      card = { kind: 'home', records: records.length, since }
    }
    else if (route === '/[...404]') {
      card = { kind: 'lost' }
    }
    else {
      const s = SECTIONS[route]
      if (!s)
        continue
      card = {
        kind: 'section',
        name: s.name,
        path: route,
        line: String(fm.description || fm.subtitle || ''),
        cmd: s.cmd ?? fm.cmd,
        // the note's first part: the rest tells how to use the page (keys), not what it is
        note: s.note ?? fm.cmdNote?.split(' · ')[0],
        glyph: s.glyph,
        count: route === '/posts'
          ? `${count('blog')} records`
          : route === '/notes'
            ? `${count('note')} records`
            : undefined,
      }
    }
    pages.push({
      route,
      card,
      image: ogFile(route, card, VERSION),
      description,
      published: card.kind === 'post'
        ? jst(fm.date)
        : undefined,
    })
  }
  // a daily post's page is the feed's shell (vercel.json sends every /daily/:id to it): it shares the feed's preview
  const feed = pages.find(p => p.route === '/daily')
  if (feed)
    pages.push({ ...feed, route: '/daily/[id]' })
  return pages
}

/** The meta a page's head carries for its preview: Open Graph and the X card, all absolute */
export function ogMeta(page: OgPage, title: string) {
  const url = page.route === '/daily/[id]' || page.route === '/[...404]'
    ? undefined
    : `${SITE}${page.route === '/'
      ? ''
      : page.route}`
  const meta: Record<string, string>[] = [
    { property: 'og:site_name', content: 'pseudoyu' },
    {
      property: 'og:type',
      content: page.card.kind === 'post'
        ? 'article'
        : 'website',
    },
    { property: 'og:title', content: title },
    { name: 'twitter:title', content: title },
    { property: 'og:image', content: `${SITE}${page.image}` },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: title },
    { name: 'twitter:image', content: `${SITE}${page.image}` },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:site', content: '@pseudo_yu' },
  ]
  if (url)
    meta.push({ property: 'og:url', content: url })
  if (page.description) {
    meta.push(
      { name: 'description', content: page.description },
      { property: 'og:description', content: page.description },
      { name: 'twitter:description', content: page.description },
    )
  }
  if (page.published)
    meta.push({ property: 'article:published_time', content: page.published }, { property: 'article:author', content: 'pseudoyu' })
  if (page.card.kind === 'post' && page.card.lang) {
    meta.push({
      property: 'og:locale',
      content: page.card.lang === 'zh'
        ? 'zh_CN'
        : 'en_US',
    })
  }
  return {
    meta,
    link: url
      ? [
          { rel: 'canonical', href: url },
        ]
      : [],
  }
}
