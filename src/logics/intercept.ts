// A selection in a record, read as a book code: record.paragraph.word of where it starts, counted the way the book
// cipher counts (cipher.ts): only paragraphs of plain text, from the top of the record, words split on spaces. So a
// reader can point at any word and make a code of their own that the cipher's rules read back

/** The word a selection starting after this text starts on, 1-based: the last word if it starts inside one */
export function wordAt(before: string) {
  const words = before.split(/\s+/).filter(Boolean)
  return before === '' || /\s$/.test(before)
    ? words.length + 1
    : Math.max(1, words.length)
}

/**
 * The paragraphs a reader counts in the drawn record: the text's own <p>s, less those that are only a picture (the
 * markdown's `![]` blocks, which the cipher skips too)
 */
export function paragraphsIn(prose: Element) {
  return Array.from(prose.children).filter((el): el is HTMLParagraphElement => {
    if (el.tagName !== 'P')
      return false
    const first = Array.from(el.childNodes).find(n => n.nodeType !== 3 || n.textContent!.trim())
    return !!el.textContent?.trim() && !(first instanceof HTMLElement && (first.tagName === 'IMG' || !!first.querySelector('img')))
  })
}

/** Where a selection starts, as paragraph and word; undefined when it starts outside a counted paragraph */
export function placeOf(range: Range, prose: Element) {
  const ps = paragraphsIn(prose)
  const i = ps.findIndex(p => p.contains(range.startContainer))
  if (i < 0)
    return undefined
  const before = document.createRange()
  before.setStart(ps[i], 0)
  before.setEnd(range.startContainer, range.startOffset)
  // a selection that starts on the space before a word starts on that word
  return {
    p: i + 1,
    w: wordAt(before.toString().replace(/^\s+/, '')),
  }
}
