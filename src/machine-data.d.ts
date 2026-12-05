// scripts/machine-data.ts builds these at build time
declare module 'virtual:cipher' {
  /** record.paragraph.word, three of them */
  export const triples: { r: number, p: number, w: number }[]
  /** phraseHash of what they spell; empty when no phrase fit */
  export const hash: string
}

declare module 'virtual:admin-notes' {
  const notes: { d: string, t: string, kind: string }[]
  export default notes
}
