import type { Router } from 'vue-router'
import { reducedMotion } from './machine'

// The site's small motions, loaded once the page is idle (SkySurround.vue): section heads decode out of their own
// letters, mono numbers roll through their own digits, photos are acquired behind one scanline, and long pages get a reticle on the window's edge. Each runs
// once, on first sight, then nothing moves. Reduced motion: no motion, the reticle stays as a still. The link hover
// (G1) is CSS, in machine.css's motion block; the trace replaying its fixes (G4) in TraceMap.vue
const DIGITS = '0123456789'
const HEADS = 'main .ch-head h2, main .prose h2'
const NUMBERS = 'main [data-roll], main .ch-st, .anom, main .rc'
const PHOTOS = 'main .prose img, main .photos img'
// what an unsettled place shows: the text's own characters, turning past it one a frame, as a dial's wheel would
const wheel = (own: string, at: number, frame: number) => own[(at + frame) % own.length]

// one rAF loop for a fixed time; k runs 0 to 1
function run(ms: number, frame: (k: number) => void, done?: () => void) {
  const t0 = performance.now()
  const tick = (t: number) => {
    const k = Math.min(1, (t - t0) / ms)
    frame(k)
    if (k < 1)
      requestAnimationFrame(tick)
    else
      done?.()
  }
  requestAnimationFrame(tick)
}

function texts(el: Element) {
  const out: Text[] = []
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const t = walk.currentNode as Text
    if (t.data.trim())
      out.push(t)
  }
  return out
}

/**
 * C2: the head's own text goes clear and a mono overlay settles into the word, left to right, in 300 ms. The
 *  overlay is out of flow, so nothing moves
 */
function decode(h: HTMLElement) {
  const t = texts(h).find(n => !n.parentElement?.closest('.header-anchor')) ?? texts(h)[0]
  if (!t)
    return
  const word = t.data
  const r = document.createRange()
  r.selectNodeContents(t)
  const box = r.getBoundingClientRect()
  const host = h.getBoundingClientRect()
  const o = document.createElement('span')
  o.className = 'decode'
  o.setAttribute('aria-hidden', 'true')
  Object.assign(o.style, {
    left: `${box.left - host.left}px`,
    top: `${box.top - host.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  })
  h.classList.add('decoding')
  h.append(o)
  const own = word.replace(/\s/g, '')
  let f = 0
  run(300, (k) => {
    const n = Math.floor(word.length * k)
    let s = word.slice(0, n)
    for (let i = n; i < word.length; i++) {
      s += /\s/.test(word[i])
        ? word[i]
        : wheel(own, i, f)
    }
    f++
    o.textContent = s
  }, () => {
    o.remove()
    h.classList.remove('decoding')
  })
}

/**
 * G2: every digit spins and settles left to right in 400 ms; mono figures, so the width never moves. A node the
 *  page rewrites meanwhile is left to the page
 */
function roll(el: HTMLElement) {
  const font = getComputedStyle(el)
  if (!/mono/i.test(font.fontFamily) && !font.fontVariantNumeric.includes('tabular'))
    return
  const nodes = texts(el).filter(t => /\d/.test(t.data)).map(t => ({
    t,
    end: t.data,
    last: t.data,
    own: t.data.replace(/\D/g, ''),
  }))
  if (!nodes.length)
    return
  let f = 0
  run(400, (k) => {
    f++
    for (const n of nodes) {
      if (n.t.data !== n.last)
        continue
      const settle = Math.floor(n.end.length * k)
      let s = ''
      for (let i = 0; i < n.end.length; i++) {
        const c = n.end[i]
        s += i >= settle && DIGITS.includes(c)
          ? wheel(n.own, i, f)
          : c
      }
      n.t.data = n.last = k < 1
        ? s
        : n.end
    }
  })
}

// the year a picture belongs to: the post's Written date
function yearOf() {
  return document.querySelector('.facts dd.mono')?.textContent?.trim().slice(0, 4)
}

/**
 * G3: an image still loading is held back, then revealed under one scanline (300 ms) if it arrives on screen (one
 *  that arrives out of sight just shows); in M view, a post's picture is boxed for a moment with its year (/photos has
 *  its own PRINT boxes)
 */
function acquire(img: HTMLImageElement) {
  if (img.complete)
    return
  img.classList.add('acq')
  img.addEventListener('load', () => {
    const at = img.getBoundingClientRect()
    if (at.bottom < 0 || at.top > window.innerHeight)
      return img.classList.remove('acq')
    const line = document.createElement('i')
    line.className = 'scan'
    line.setAttribute('aria-hidden', 'true')
    const frame = (k: number) => {
      const b = img.getBoundingClientRect()
      img.style.clipPath = `inset(0 0 ${(1 - k) * 100}% 0)`
      pin(line, b.left, b.top + b.height * k - 1, b.width)
    }
    frame(0)
    document.body.append(line)
    run(300, frame, () => {
      line.remove()
      img.style.clipPath = ''
      img.classList.remove('acq')
      const year = yearOf()
      if (year && document.documentElement.classList.contains('mv') && img.closest('.prose'))
        tag(img, `PHOTO · ${year}`)
    })
  }, { once: true })
  img.addEventListener('error', () => img.classList.remove('acq'), { once: true })
}

function tag(img: HTMLImageElement, text: string) {
  const box = document.createElement('div')
  box.className = 'acq-box'
  box.setAttribute('aria-hidden', 'true')
  box.innerHTML = '<b></b>'
  box.firstElementChild!.textContent = text
  const frame = () => {
    const b = img.getBoundingClientRect()
    pin(box, b.left, b.top, b.width, b.height)
  }
  frame()
  document.body.append(box)
  run(1400, frame, () => box.remove())
}

// fixed overlays follow their image by transform, so following it never counts as a layout shift
function pin(el: HTMLElement, x: number, y: number, w: number, h?: number) {
  el.style.transform = `translate(${x}px, ${y}px)`
  el.style.width = `${w}px`
  if (h != null)
    el.style.height = `${h}px`
}

/**
 * G5: on pages three screens long or more, ticks on the window's right edge: one per section, the one being read in
 *  yellow, and a bracket for the screen's span. Native scrolling stays; it redraws only on scroll or resize
 */
function reticle() {
  const el = document.createElement('div')
  el.className = 'reticle'
  el.setAttribute('aria-hidden', 'true')
  el.hidden = true
  const span = document.createElement('b')
  el.append(span)
  document.body.append(el)
  let heads: { at: number, tick: HTMLElement }[] = []
  let top = 0
  let len = 0
  let H = 1
  let queued = 0

  const place = () => {
    const sy = window.scrollY
    const vh = window.innerHeight
    span.style.transform = `translateY(${sy / H * len}px)`
    span.style.height = `${Math.max(6, vh / H * len)}px`
    let on = -1
    heads.forEach((h, i) => {
      if (h.at <= sy + vh * 0.3)
        on = i
    })
    heads.forEach((h, i) => h.tick.classList.toggle('on', i === on))
  }
  const measure = () => {
    queued = 0
    H = document.documentElement.scrollHeight
    const vh = window.innerHeight
    const win = document.querySelector('.win')
    const bar = document.querySelector('header.bar')
    const long = !!win && H >= vh * 3
    el.hidden = !long
    for (const h of heads) h.tick.remove()
    heads = []
    if (!long)
      return
    const wb = win.getBoundingClientRect()
    // clear of the window's title bar as it stands unscrolled (on a phone the window starts at the strip's bottom + 12)
    const head = win.querySelector(':scope > .wbar')?.getBoundingClientRect().bottom ?? wb.top
    top = Math.max(bar?.getBoundingClientRect().bottom ?? 0, head + window.scrollY) + 12
    len = vh - top - 12
    Object.assign(el.style, {
      top: `${top}px`,
      height: `${len}px`,
      left: `${Math.min(wb.right, window.innerWidth - 4) - 4}px`,
    })
    heads = [
      ...document.querySelectorAll<HTMLElement>(HEADS),
    ].map((h) => {
      const at = h.getBoundingClientRect().top + window.scrollY
      const tick = document.createElement('i')
      tick.style.top = `${at / H * len}px`
      el.append(tick)
      return { at, tick }
    })
    place()
  }
  const later = () => queued ||= requestAnimationFrame(measure)
  let moving = 0
  window.addEventListener('scroll', () => moving ||= requestAnimationFrame(() => {
    moving = 0
    if (!el.hidden)
      place()
  }), { passive: true })
  window.addEventListener('resize', later, { passive: true })
  new ResizeObserver(later).observe(document.body)
  return later
}

export function start(router: Router) {
  const redraw = reticle()
  let io: IntersectionObserver | undefined

  // a page view: watch this page's heads, numbers and photos; what is already on screen when the site first loads was
  // seen before this ran, so it stays still
  const scan = (first: boolean) => {
    io?.disconnect()
    redraw()
    if (reducedMotion())
      return
    const seen = new WeakSet<Element>()
    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || seen.has(e.target))
          continue
        seen.add(e.target)
        io!.unobserve(e.target)
        if (e.target.matches(HEADS))
          decode(e.target as HTMLElement)
        else
          roll(e.target as HTMLElement)
      }
    }, { rootMargin: '0px 0px -8% 0px' })
    const vh = window.innerHeight
    const shown = (el: Element) => {
      const b = el.getBoundingClientRect()
      return first && b.bottom > 0 && b.top < vh
    }
    for (const el of document.querySelectorAll(`${HEADS}, ${NUMBERS}`)) {
      if (!shown(el))
        io.observe(el)
    }
    for (const img of document.querySelectorAll<HTMLImageElement>(PHOTOS)) {
      if (!shown(img))
        acquire(img)
    }
  }

  scan(true)
  router.afterEach((to, from) => {
    if (to.path !== from.path)
      setTimeout(scan, 60, false)
  })
}
