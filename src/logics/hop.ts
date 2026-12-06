// A move from one page to the next, cut the way the show cuts between scenes: through the Machine's own feed. For
// 300 ms the window reads as a camera (its feed number, the Tokyo timecode, the frame zooming in) and the yellow box
// jumps from what was pressed to the new page's title. Fixed and out of flow, moved by transform only, so nothing on
// the page shifts; skipped under reduced motion, on a first load, and for back and forward pressed within a second
import type { Router } from 'vue-router'
import type { MachineRecord } from './machine'
import { PAGES } from './machine'
import { feedOf, timecode } from './watch'

const MS = 300

export function startHops(router: Router, records: MachineRecord[], skip: () => boolean) {
  // what was pressed last, and when: the box starts from it
  let pressed: { r: DOMRect, at: number } | undefined
  const press = (e: Event) => {
    const a = (e.target as HTMLElement | null)?.closest?.('a, button')
    if (a) {
      pressed = {
        r: a.getBoundingClientRect(),
        at: Date.now(),
      }
    }
  }
  document.addEventListener('pointerdown', press, { capture: true, passive: true })
  document.addEventListener('keydown', e => e.key === 'Enter' && press(e), { capture: true, passive: true })
  let popped = 0
  window.addEventListener('popstate', () => popped = Date.now())
  let last = Date.now()

  router.afterEach((to, from, failure) => {
    const now = Date.now()
    const prev = last
    last = now
    // back or forward (a popstate since the last move) pressed within a second of arriving: no cut
    const back = popped > prev && popped - prev < 1000
    if (failure || !from.matched.length || to.path === from.path || skip() || back)
      return
    const src = pressed && now - pressed.at < 2000
      ? pressed.r
      : undefined
    pressed = undefined
    // the new page is in once Vue has drawn it and the scroller has put it at its top
    requestAnimationFrame(() => requestAnimationFrame(() => cut(to.path, src, records)))
  })
}

function el(tag: string, cls: string, text?: string) {
  const e = document.createElement(tag)
  e.className = cls
  if (text)
    e.textContent = text
  return e
}

function cut(path: string, src: DOMRect | undefined, records: MachineRecord[]) {
  const vw = innerWidth
  const vh = innerHeight
  // the title's words, not its whole line
  const head = document.querySelector('main h1')
  const words = head && document.createRange()
  words?.selectNodeContents(head!)
  const h1 = words?.getBoundingClientRect()
  const dst = h1 && h1.width && h1.bottom > 0 && h1.top < vh
    ? h1
    : new DOMRect(vw / 2 - 60, vh / 2 - 30, 120, 60)
  const from = src ?? new DOMRect(vw / 2 - 6, vh / 2 - 6, 12, 12)
  const pad = 6
  const box = (r: DOMRect) => ({
    x: r.left - pad,
    y: r.top - pad,
    w: r.width + pad * 2,
    h: r.height + pad * 2,
  })
  const a = box(from)
  const b = box(dst)
  const feed = feedOf(path, records, PAGES)

  const root = el('div', 'hop')
  root.setAttribute('aria-hidden', 'true')
  // the feed's frame starts under the top strip, whatever its height there
  root.style.setProperty('--hop-top', `${document.querySelector('header.bar')?.getBoundingClientRect().bottom ?? 0}px`)
  const lens = el('i', 'hop-lens')
  const band = el('i', 'hop-band')
  const hud = el('div', 'hop-hud')
  hud.append(el('b', '', feed.cam), el('span', '', timecode(Date.now())))
  root.append(lens, band, hud)
  // the box is four corners, each moved on its own, so the box changes size without a width ever animating
  const corners = ['tl', 'tr', 'bl', 'br'].map((k) => {
    const c = el('i', `hop-c ${k}`)
    root.append(c)
    return c
  })
  const tag = el('b', 'hop-tag', feed.subject)
  root.append(tag)
  document.body.append(root)

  const at = (r: { x: number, y: number, w: number, h: number }) => [
    [r.x, r.y],
    [r.x + r.w - 12, r.y],
    [r.x, r.y + r.h - 12],
    [r.x + r.w - 12, r.y + r.h - 12],
  ]
  const pa = at(a)
  const pb = at(b)
  const ease = 'cubic-bezier(0.2, 0.7, 0.2, 1)'
  corners.forEach((c, i) => c.animate([
    { transform: `translate(${pa[i][0]}px, ${pa[i][1]}px)` },
    { transform: `translate(${pb[i][0]}px, ${pb[i][1]}px)` },
  ], { duration: 200, easing: ease, fill: 'forwards' }))
  tag.animate([
    { transform: `translate(${a.x}px, ${a.y - 18}px)` },
    { transform: `translate(${b.x}px, ${Math.max(44, b.y - 18)}px)` },
  ], { duration: 200, easing: ease, fill: 'forwards' })
  // the feed zooms in on the page as the box lands, and one line of the picture rolls down
  lens.animate([
    { transform: 'scale(1.04)' },
    { transform: 'scale(1)' },
  ], { duration: 220, easing: ease, fill: 'forwards' })
  band.animate([
    { transform: 'translateY(-10vh)' },
    { transform: `translateY(${vh}px)` },
  ], { duration: 240, easing: 'linear', fill: 'forwards' })
  // each part fades on its own: an opacity on the whole would leave the grey lens nothing behind it to grey
  const out = [...root.children].map(c => c.animate([
    { opacity: 1 },
    { opacity: 1, offset: 0.7 },
    { opacity: 0 },
  ], { duration: MS, fill: 'forwards' }))
  Promise.all(out.map(a => a.finished)).then(() => root.remove(), () => root.remove())
}
