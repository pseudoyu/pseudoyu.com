import dayjs from 'dayjs'
import LocalizedFormat from 'dayjs/plugin/localizedFormat.js'
import { createPinia } from 'pinia'
import { ViteSSG } from 'vite-ssg'
import { setupRouterScroller } from 'vue-router-better-scroller'
import { routes } from 'vue-router/auto-routes'
import App from './App.vue'
import { legacyDaily } from './logics/daily-window'
import '@unocss/reset/tailwind.css'

import 'markdown-it-github-alerts/styles/github-colors-light.css'
import 'markdown-it-github-alerts/styles/github-colors-dark-class.css'
import 'markdown-it-github-alerts/styles/github-base.css'
import '@shikijs/twoslash/style-rich.css'
import '@shikijs/magic-move/style.css'
import './styles/main.css'
import './styles/prose.css'
import './styles/markdown.css'
import './styles/poi.css'
import './styles/machine.css'
import 'uno.css'

export const createApp = ViteSSG(
  App,
  {
    routes: [
      ...routes,
      legacyDaily,
    ],
  },
  ({ router, app, isClient }) => {
    dayjs.extend(LocalizedFormat)

    app.use(createPinia())

    if (isClient) {
      const html = document.querySelector('html')!
      setupRouterScroller(router, {
        selectors: {
          html(ctx) {
            // a link to a Daily post from /daily itself: the timeline scrolls to the post where it is (DailyFeed)
            if (ctx.type === 'push' && ctx.to.path === ctx.from.path && ctx.to.query.at)
              return false
            // only do the sliding transition when the scroll position is not 0
            // Disable sliding transition on Dev Mode
            if (ctx.savedPosition?.top || import.meta.hot)
              html.classList.add('no-sliding')
            else
              html.classList.remove('no-sliding')
            return true
          },
        },
        behavior: 'auto',
      })

      // the loading bar: only from one page to another, so its script comes with the first such move, not the first paint
      let bar: Promise<typeof import('nprogress')> | undefined
      const progress = (go: 'start' | 'done') => (bar ??= import('nprogress')).then(n => n.default[go]())
      router.beforeEach((_, from) => {
        if (from.matched.length)
          progress('start')
      })
      router.afterEach((_, from) => {
        if (from.matched.length)
          progress('done')
      })
    }
  },
)
