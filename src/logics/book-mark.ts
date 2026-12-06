// A book code's word, found on its record's page (`?bc=paragraph.word`): the paragraphs of text from the top, counted
// as cipher.ts counts the markdown (pictures and everything not a paragraph left out), words split on spaces. The
// word is marked as the one thing in focus and brought to the middle of the screen. Its own chunk: only such a link
// loads it
import { reducedMotion } from './machine'

/** The text paragraphs a reader counts: the markdown's own, not a picture's, not inside a list, quote or table */
function paragraphs(root: HTMLElement) {
  const prose = root.querySelector<HTMLElement>('.prose') ?? root
  return [...prose.children].filter((el): el is HTMLParagraphElement => el.tagName === 'P' && !!el.textContent?.trim())
}

/** The range of the w-th word (1 on) of a paragraph, across the links and emphasis it may run through */
function wordRange(p: HTMLElement, w: number) {
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
  let n = 0
  let inWord = false
  let range: Range | undefined
  while (walk.nextNode()) {
    const t = walk.currentNode as Text
    for (let i = 0; i < t.data.length; i++) {
      const space = /\s/.test(t.data[i])
      if (!space && !inWord && ++n === w) {
        range = document.createRange()
        range.setStart(t, i)
      }
      if (n > w)
        return range
      if (!space && n === w)
        range!.setEnd(t, i + 1)
      inWord = !space
    }
  }
  return range
}

let held: Range | undefined
export function unmark() {
  if (held && 'highlights' in CSS)
    CSS.highlights.delete('book-code')
  held = undefined
}

/** Mark the word, if the page has it; false where it does not */
export function markWord(root: HTMLElement, p: number, w: number) {
  unmark()
  const para = paragraphs(root)[p - 1]
  const range = para && wordRange(para, w)
  if (!range)
    return false
  held = range
  if ('highlights' in CSS)
    CSS.highlights.set('book-code', new Highlight(range))
  const box = range.getBoundingClientRect()
  window.scrollTo({
    top: window.scrollY + box.top - innerHeight / 2 + box.height / 2,
    behavior: reducedMotion()
      ? 'auto'
      : 'smooth',
  })
  return true
}
