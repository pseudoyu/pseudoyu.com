import type { HighlighterCore } from 'shiki/core'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { isDark } from '../logics'

let store: { highlighter: HighlighterCore | undefined, theme: string } | undefined

export function useShikiStore() {
  if (store)
    return store

  const highlighter = shallowRef<HighlighterCore>()
  const theme = computed(() => isDark.value ? 'vitesse-dark' : 'vitesse-light')

  if (typeof window !== 'undefined') {
    createHighlighterCore({
      themes: [
        import('shiki/themes/vitesse-dark.mjs'),
        import('shiki/themes/vitesse-light.mjs'),
      ],
      langs: [
        import('shiki/langs/typescript.mjs'),
        import('shiki/langs/vue.mjs'),
      ],
      engine: createJavaScriptRegexEngine(),
    })
      .then((h) => {
        highlighter.value = h
      })
  }

  store = reactive({
    highlighter,
    theme,
  })
  return store
}
