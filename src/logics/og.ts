// The link previews: what a chat app or a feed reader shows when a page of the site is shared. Each page has its card
// (scripts/og/render.ts draws it at build time) and the words beside it. Pure, so the build and the tests share it

export const SITE = 'https://www.pseudoyu.com'
export const SITE_NAME = 'pseudoyu'

/** What one card shows; everything the drawing depends on, so its file name changes when any of it does */
export type OgCard
  = | { kind: 'home', records: number, since: number }
    | { kind: 'section', name: string, path: string, line?: string, cmd?: string, note?: string, glyph: string, count?: string }
    | { kind: 'post', title: string, no: number, date: string, type: string, lang?: string, length?: string }
    | { kind: 'lost' }

/** The page's path on the site, from its file under pages/ */
export function routeOf(file: string) {
  const path = file.replace(/^.*?\bpages\//, '').replace(/\.md$/, '').replace(/(?:^|\/)index$/, '')
  return `/${path}`
}

// FNV-1a, 32 bits: enough to tell one drawing from the next, and the same in the build and the browser
function hash(s: string) {
  let h = 0x811C9DC5
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}

/**
 * Where a page's card lives: named after the page and a hash of what is drawn on it and of the drawing itself
 * (version), so a changed card is a new address and a chat app that kept the old picture fetches the new one
 */
export function ogFile(route: string, card: OgCard | Record<string, unknown>, version: string) {
  const slug = route === '/'
    ? 'home'
    : route === '/[...404]'
      ? '404'
      : route.slice(1).replace(/[[\]]/g, '').replace(/[^\w-]+/g, '-')
  return `/og/${slug}-${hash(`${version}\n${JSON.stringify(card)}`)}.png`
}

/** The week of its year a Tokyo day falls in, counted from 1 January: 1 to 53 */
export function weekOf(day: string) {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  const doy = (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5 + 1
  return Math.floor((doy - 1) / 7) + 1
}

/**
 * A post's first paragraph of prose, as plain words: what a preview shows under its title when the post has no
 * description of its own (none does). Headings, pictures, lists, quotes, tables, html and code are passed over;
 * past max characters it is cut at the last sentence end, or at a word with an ellipsis
 */
export function excerpt(markdown: string, max = 120) {
  const blocks = markdown.replace(/```[\s\S]*?```/g, '').split(/\n\s*\n/)
  const prose = blocks.map(b => b.trim()).find(b => b && !/^(?:[#<|>{]|!\[|[-*+] |\d+\. |:::|\$\$)/.test(b))
  if (!prose)
    return ''
  const text = prose
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__|\*|_|~~)(\S[\s\S]*?)\1/g, '$2')
    .replace(/<[^>]+>/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim()
  const chars = [...text]
  if (chars.length <= max)
    return text
  const head = chars.slice(0, max).join('')
  const end = Math.max(...['。', '！', '？', '. ', '! ', '? '].map(p => head.lastIndexOf(p)))
  if (end > max / 3)
    return head.slice(0, end + 1).trim()
  const cut = chars.slice(0, max - 1).join('')
  const space = cut.lastIndexOf(' ')
  return `${(space > max / 2
    ? cut.slice(0, space)
    : cut).trim()}…`
}
