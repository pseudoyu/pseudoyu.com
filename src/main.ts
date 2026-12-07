import dayjs from 'dayjs'
import LocalizedFormat from 'dayjs/plugin/localizedFormat.js'
import { createPinia } from 'pinia'
import { ViteSSG } from 'vite-ssg'
import { setupRouterScroller } from 'vue-router-better-scroller'
import { routes } from 'vue-router/auto-routes'
import App from './App.vue'
import { legacyDaily } from './logics/daily-window'
import { once, reloadTo, STALE_KEY } from './logics/stale'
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

      // a deploy since this page loaded (stale.ts): a page being opened whose script is gone is loaded whole from the
      // server; a part that failed while reading waits, and the next page opened is loaded whole. Not while offline:
      // that is no deploy, and a reload would only show the browser's offline page
      let opening: string | undefined
      let stale = false
      addEventListener('vite:preloadError', () => {
        const to = reloadTo(opening, Number(sessionStorage.getItem(STALE_KEY)) || null, Date.now())
        fetch('/', { method: 'HEAD', cache: 'no-store' }).then(() => {
          stale = true
          if (!to)
            return
          sessionStorage.setItem(STALE_KEY, String(Date.now()))
          location.assign(to)
        }, () => {})
      })
      router.beforeEach((to) => {
        if (stale) {
          location.assign(to.fullPath)
          return false
        }
        opening = to.fullPath
      })
      router.afterEach(() => opening = undefined)
      router.onError(() => opening = undefined)

      // the loading bar: only from one page to another, so its script comes with the first such move, not the first paint
      const bar = once(() => import('nprogress'))
      const progress = (go: 'start' | 'done') => bar().then(n => n.default[go]())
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
