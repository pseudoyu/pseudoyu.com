// scripts/machine-data.ts builds these at build time
declare module 'virtual:cipher' {
  /** record.paragraph.word, three of them */
  export const triples: { r: number, p: number, w: number }[]
  /** phraseHash of what they spell; empty when no phrase fit */
  export const hash: string
}

declare module 'virtual:codenames' {
  /** [word, record, paragraph, word], in the order of the alphabet */
  export const words: [string, number, number, number][]
  /** what line 4 says when picked up: on a record's day in a later year, and any other day */
  export const calls: Record<'today' | 'newest', { phrase: string, triples: { r: number, p: number, w: number }[] } | null>
}

declare module 'virtual:admin-notes' {
  const notes: { d: string, t: string, kind: string }[]
  export default notes
}

declare module 'virtual:projects' {
  /** the projects list's groups, each with its projects' names */
  const groups: Record<string, string[]>
  export default groups
}
