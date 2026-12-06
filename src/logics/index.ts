import { jstDay } from './jst'
import { sky, skyMode } from './sky'

/** the look follows the sun over Asakusa (sky.ts); setting it pins Paper or Screen */
export const isDark = computed<boolean>({
  get: () => typeof window !== 'undefined' && sky.value.dark,
  set: (v) => {
    skyMode.value = v ? 'screen' : 'paper'
  },
})
export const galleryView = useLocalStorage<'cover' | 'contain'>('antfu-gallery-view', 'contain')

/**
 * Credit to [@hooray](https://github.com/hooray)
 * @see https://github.com/vuejs/vitepress/pull/2347
 */
export function toggleDark(event: MouseEvent) {
  // @ts-expect-error experimental API
  const isAppearanceTransition = document.startViewTransition
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (!isAppearanceTransition) {
    isDark.value = !isDark.value
    return
  }

  const x = event.clientX
  const y = event.clientY
  const endRadius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  )
  const transition = document.startViewTransition(async () => {
    isDark.value = !isDark.value
    await nextTick()
  })
  transition.ready
    .then(() => {
      const clipPath = [
        `circle(0px at ${x}px ${y}px)`,
        `circle(${endRadius}px at ${x}px ${y}px)`,
      ]
      document.documentElement.animate(
        {
          clipPath: isDark.value
            ? [...clipPath].reverse()
            : clipPath,
        },
        {
          duration: 400,
          easing: 'ease-out',
          fill: 'forwards',
          pseudoElement: isDark.value
            ? '::view-transition-old(root)'
            : '::view-transition-new(root)',
        },
      )
    })
}

/** A date the Machine's way, the Tokyo day in full (2026-12-06); `12-06` only under a head that already gives the year */
export function formatDate(d: string | Date, underYear = false) {
  const day = jstDay(d)
  return underYear
    ? day.slice(5)
    : day
}
