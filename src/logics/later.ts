import type { Component } from 'vue'
import { once } from './stale'

// A part of the page the first paint can do without. Neither the server nor the first render in the browser has it, so
// it stays out of the home's first script (vite-ssg preloads every module the server renders). Until it comes, its
// place is held by an empty box (`box`, a class the parent sizes), or by nothing for what floats. It comes as soon as
// the page is up (`now`), or once the page has loaded and the browser is idle (`idle`); `load()` brings it sooner.
export function later(load: () => Promise<{ default: Component }>, o: { box?: string, when?: 'now' | 'idle' } = {}) {
  // asked again if it failed (a deploy since the page loaded, stale.ts)
  const get = once(() => load().then(m => markRaw(m.default)))
  const part = defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const c = shallowRef<Component | null>(null)
      onMounted(() => {
        const go = () => get().then(x => (c.value = x))
        if (o.when === 'now')
          return go()
        const idle = () => ('requestIdleCallback' in window
          ? requestIdleCallback(go, { timeout: 2000 })
          : setTimeout(go, 200))
        if (document.readyState === 'complete')
          idle()
        else
          addEventListener('load', idle, { once: true })
      })
      return () => c.value
        ? h(c.value, attrs, slots)
        : o.box
          ? h('div', { 'class': o.box, 'aria-hidden': 'true' })
          : null
    },
  })
  return Object.assign(part, { load: get })
}
