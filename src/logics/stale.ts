// A deploy since the page was loaded: the files it names by their old hashes are gone, so whatever it hasn't fetched
// yet (a page's script, the sounds, a channel) fails. ryOS reloads on Vite's preloadError (src/main.tsx there); we
// load the page being opened from the server, and never reload one being read

/** sessionStorage: when the last such load was, so a build that is really broken can't loop */
export const STALE_KEY = 'machine.stale-at'
export const STALE_GAP = 10_000

/** Where to load whole: the page being opened, unless that was done within the gap; nothing when none is being opened */
export function reloadTo(opening: string | undefined, last: number | null, now: number): string | null {
  if (!opening || (last !== null && now - last < STALE_GAP))
    return null
  return opening
}

/** A load done once and shared, unless it fails: then the next call tries again instead of keeping the failure */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let got: Promise<T> | undefined
  return () => got ??= load().catch((e) => {
    got = undefined
    throw e
  })
}
