import type { Component } from 'vue'

// A part of the page the first paint can do without. Neither the server nor the first render in the browser has it, so
// it stays out of the home's first script (vite-ssg preloads every module the server renders). Until it comes, its
// place is held by an empty box (`box`, a class the parent sizes), or by nothing for what floats. It comes as soon as
// the page is up (`now`), once the page has loaded and the browser is idle (`idle`), or once its box is a screen or so
// from being seen (`visible`); `load()` brings it sooner.
export function later(load: () => Promise<{ default: Component }>, o: { box?: string, when?: 'now' | 'idle' | 'visible' } = {}) {
  let got: Promise<Component> | undefined
  const get = () => (got ??= load().then(m => markRaw(m.default)))
  const part = defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const c = shallowRef<Component | null>(null)
      const box = ref<HTMLElement>()
      const go = () => get().then(x => (c.value = x))
      if (o.when === 'visible') {
        const { stop } = useIntersectionObserver(box, ([e]) => {
          if (e?.isIntersecting) {
            stop()
            go()
          }
        }, { rootMargin: '600px 0px' })
      }
      onMounted(() => {
        if (o.when === 'visible')
          return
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
          ? h('div', { 'ref': box, 'class': o.box, 'aria-hidden': 'true' })
          : null
    },
  })
  return Object.assign(part, { load: get })
}
