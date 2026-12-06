import { useLocalStorage } from '@vueuse/core'

// God mode for 24 h, as the payphone gives it to whoever answers line 4 (2x21): until then, in this browser only. The
// status line counts it down, and a tap there does what holding G does (a phone has no G)
const DAY = 864e5
export const godUntil = useLocalStorage('machine.god-until', 0)
export function grantGod(now = Date.now()) {
  godUntil.value = godGrant(godUntil.value, now)
}
/** What is left of it, in ms; 0 once it has run out (or was never given) */
export function godLeft(until: number, now = Date.now()) {
  return Math.max(0, Math.min(DAY, until - now))
}
/** An answer gives a day from now; one while it still holds gives nothing more */
export function godGrant(until: number, now = Date.now()) {
  return godLeft(until, now)
    ? until
    : now + DAY
}
/** 23:59:59 at the start, never 00:00:00 while it holds */
export function godClock(ms: number) {
  const s = Math.min(Math.ceil(ms / 1000), DAY / 1000 - 1)
  return [s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':')
}

// God mode's labels (machine.ts god(), which loads this the first time G is held): one layer over the page, each label
// whole, over no other label, no link's words and not the top nav
let godTags: HTMLElement | undefined
export function labels(on: boolean) {
  godTags?.remove()
  godTags = undefined
  // let go before this file came: nothing to put up
  if (!on || !document.documentElement.classList.contains('god'))
    return
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  Object.assign(layer.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    zIndex: '70',
    pointerEvents: 'none',
  })
  document.body.appendChild(layer)
  godTags = layer
  const nav = document.querySelector('header.bar')?.getBoundingClientRect().bottom ?? 0
  // only the links on screen now, and the controls and plates the Machine has a name for (the hero's, the CRT's): a
  // label for one out of sight would only be in the way
  const links = [
    ...document.querySelectorAll<HTMLElement>('main a[href]:not(.header-anchor), main [data-lock]:not(a)'),
  ].filter((a) => {
    const r = a.getBoundingClientRect()
    return r.width && r.bottom > nav && r.top < innerHeight
  })
  // what the labels keep clear of: each other, every word on screen, and links of only a picture or an icon. A line of
  // text counts as its letters' height (one em), not its line's: a title's leading is room for a label
  const tight = (r: DOMRect, el: Element | null) => {
    const em = el
      ? Number.parseFloat(getComputedStyle(el).fontSize)
      : r.height
    const d = Math.max(0, (r.height - em) / 2)
    return new DOMRect(r.left, r.top + d, r.width, r.height - 2 * d)
  }
  const range = document.createRange()
  const taken: DOMRect[] = []
  const main = document.querySelector('main')
  const walk = main && document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.textContent?.trim()
      ? NodeFilter.FILTER_ACCEPT
      : NodeFilter.FILTER_REJECT,
  })
  while (walk?.nextNode()) {
    const node = walk.currentNode
    range.selectNodeContents(node)
    taken.push(...[
      ...range.getClientRects(),
    ].filter(r => r.width && r.height && r.bottom > nav && r.top < innerHeight).map(r => tight(r, node.parentElement)))
  }
  for (const a of links) {
    if (!a.textContent?.trim())
      taken.push(a.getBoundingClientRect())
  }
  const meets = (r: DOMRect, t: DOMRect) => r.left < t.right + 2 && t.left < r.right + 2 && r.top < t.bottom + 1 && t.top < r.bottom + 1
  const hits = (r: DOMRect) => r.top < nav || r.left < 0 || r.right > innerWidth || taken.some(t => meets(r, t))
  // the things on the page (the CRT, the desk's objects): a label stays off any but the one its link is part of
  const objs = [
    ...document.querySelectorAll('main .obj'),
  ]
  for (const a of links) {
    // a run of text is as tall as its letters too, line by line, so its label can sit in the leading above or below it
    const lines = getComputedStyle(a).display === 'inline'
      ? [
          ...a.getClientRects(),
        ].map(r => tight(r, a))
      : [
          a.getBoundingClientRect(),
        ]
    const x0 = Math.min(...lines.map(r => r.left))
    const y0 = Math.min(...lines.map(r => r.top))
    const box = new DOMRect(x0, y0, Math.max(...lines.map(r => r.right)) - x0, Math.max(...lines.map(r => r.bottom)) - y0)
    const href = a.getAttribute('href') || ''
    const tag = document.createElement('span')
    const full = a.tagName !== 'A'
      ? a.dataset.lock!
      : /^https?:/.test(href)
        ? href.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
        : href
    Object.assign(tag.style, {
      position: 'absolute',
      padding: '1px 5px',
      font: '500 11px/13px var(--font-mono)',
      background: 'var(--color-title)',
      color: 'var(--color-title-text)',
      whiteSpace: 'nowrap',
    })
    layer.appendChild(tag)
    const free = (r: DOMRect) => !hits(r) && !objs.some(o => !o.contains(a) && meets(r, o.getBoundingClientRect()))
    // above the link, below it, beside it, or in its own box's free corner; where the whole name has no room, its first
    // part ("activity 1/8" of "activity 1/8 · click for another"); a label with nowhere free is left off
    let spot: DOMRect | undefined
    for (const text of new Set([full, full.split(/ · |: /)[0]])) {
      tag.textContent = text
      const { width: w, height: h } = tag.getBoundingClientRect()
      spot = [
        [box.left - 2, box.top - h - 3],
        [box.left - 2, box.bottom + 3],
        [box.right + 6, box.top],
        [box.right - w + 2, box.top - h - 3],
        [box.right - w + 2, box.bottom + 3],
        [box.right - w - 4, box.top + 4],
        [box.right - w - 4, box.bottom - h - 4],
      ].map(([x, y]) => new DOMRect(Math.min(Math.max(x, 0), innerWidth - w), y, w, h)).find(free)
      if (spot)
        break
    }
    if (!spot) {
      tag.remove()
      continue
    }
    taken.push(spot)
    tag.style.left = `${spot.left + scrollX}px`
    tag.style.top = `${spot.top + scrollY}px`
  }
}
