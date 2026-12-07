// The sounds' audio context through what iOS does to it, ryOS's way (src/lib/audioContext.ts there): a call or the app
// sent away leaves it `interrupted` or `suspended`, and after long enough away iOS closes it. Without this every key,
// knob and ring stays silent until the page is reloaded

/** What is used of an AudioContext; `state` is a string because iOS adds `interrupted` to the standard three */
export interface Ctx {
  state: string
  resume: () => Promise<void>
}

/** The longest a resume is waited for: Chrome leaves one asked without a gesture pending for ever */
export const WAKE_MS = 750

/** The context to play on: the one there is, unless there is none or iOS has closed it, then a new one */
export function fresh<C extends Ctx>(c: C | undefined, make: () => C): C {
  return c && c.state !== 'closed'
    ? c
    : make()
}

/** Whether it is running, resuming it first if it was suspended or interrupted; no when the resume fails or hangs */
export async function wake(c: Ctx, ms = WAKE_MS): Promise<boolean> {
  if (c.state === 'running')
    return true
  if (c.state !== 'suspended' && c.state !== 'interrupted')
    return false
  let timer: ReturnType<typeof setTimeout> | undefined
  const up = await Promise.race([
    c.resume().then(() => true, () => false),
    new Promise<false>(r => timer = setTimeout(r, ms, false)),
  ])
  clearTimeout(timer)
  return up && c.state === 'running'
}
