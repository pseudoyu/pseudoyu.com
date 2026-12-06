import type { PluginSimple as MarkdownItPlugin } from 'markdown-exit'
import type { RouteRecordRaw } from 'vue-router'
import { basename, resolve } from 'node:path'
import MarkdownItShiki from '@shikijs/markdown-exit'
import { transformerNotationDiff, transformerNotationHighlight, transformerNotationWordHighlight } from '@shikijs/transformers'
import { rendererRich, transformerTwoslash } from '@shikijs/twoslash'
import Vue from '@vitejs/plugin-vue'
import fs from 'fs-extra'
import matter from 'gray-matter'
import anchor from 'markdown-it-anchor'
import GitHubAlerts from 'markdown-it-github-alerts'
import LinkAttributes from 'markdown-it-link-attributes'
import MarkdownItMagicLink from 'markdown-it-magic-link'
// @ts-expect-error missing types
import TOC from 'markdown-it-table-of-contents'
import UnoCSS from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Icons from 'unplugin-icons/vite'
import Components from 'unplugin-vue-components/vite'
import Markdown from 'unplugin-vue-markdown/vite'
import { defineConfig } from 'vite'
import Inspect from 'vite-plugin-inspect'
import Exclude from 'vite-plugin-optimize-exclude'
import SVG from 'vite-svg-loader'
import { VueRouterAutoImports } from 'vue-router/unplugin'
import VueRouter from 'vue-router/vite'
import { MachineData } from './scripts/machine-data.ts'
import { generateOGImage } from './scripts/og.ts'
import { slugify } from './scripts/slugify.ts'

const promises: Promise<any>[] = []
// every linked picture's size, read once by scripts/image-sizes.ts: the page holds each box before the picture comes
const imageSizes: Record<string, [number, number]> = fs.readJSONSync('data/image-sizes.json', { throws: false }) ?? {}

export default defineConfig({
  resolve: {
    alias: [
      { find: '~/', replacement: `${resolve(import.meta.dirname, 'src')}/` },
    ],
  },
  optimizeDeps: {
    include: [
      'vue',
      'vue-router',
      '@vueuse/core',
    ],
  },
  plugins: [
    UnoCSS(),
    // the book cipher and channel 5's notes, read from the posts and git at build time
    MachineData(),

    VueRouter({
      extensions: ['.vue', '.md'],
      routesFolder: 'pages',
      caseSensitive: false,
      // logs: true,
      extendRoute(route) {
        const path = route.components.get('default')
        if (!path)
          return

        // only the lists of records read this (machineRecords, ListPosts), and it ships in every page's first script:
        // records only, and only the fields those lists use. A page gets its own frontmatter from the markdown plugin
        if (/\/pages\/(?:posts|zh|notes)\//.test(path) && path.endsWith('.md')) {
          const { data } = matter(fs.readFileSync(path, 'utf-8'))
          if (data.date && !data.draft) {
            const keep = [
              'title',
              'date',
              'type',
              'lang',
              'duration',
              'redirect',
              'recording',
              'upcoming',
              'place',
            ]
            route.addToMeta({
              frontmatter: Object.fromEntries(keep.filter(k => data[k] !== undefined).map(k => [k, data[k]])),
            })
          }
        }
      },
    }),

    Vue({
      include: [/\.vue$/, /\.md$/],
    }),

    Markdown({
      wrapperComponent: id => id.includes('/demo/')
        ? 'WrapperDemo'
        : 'WrapperPost',
      wrapperClasses: (id, code) => code.includes('@layout-full-width')
        ? ''
        : 'prose m-auto slide-enter-content',
      headEnabled: true,
      exportFrontmatter: false,
      exposeFrontmatter: false,
      exposeExcerpt: false,
      markdownItOptions: {
        quotes: '""\'\'',
      },
      async markdownSetup(md) {
        md.use((await MarkdownItShiki({
          themes: {
            dark: 'vitesse-dark',
            light: 'vitesse-light',
          },
          defaultColor: false,
          cssVariablePrefix: '--s-',
          // the Machine's screens have no green: vitesse's greens become blue and brown, 5.5:1 or more in both looks; its
          // pale greys and browns (comments, punctuation, numbers) are darkened to 4.5:1 or more on the code's ground
          colorReplacements: {
            'vitesse-light': {
              '#1e754f': '#2b4c7e',
              '#1c6b48': '#2b4c7e',
              '#59873a': '#7a4a2a',
              '#22863a': '#335f8f',
              '#2e8f82': '#2f6f8a',
              '#f0fff4': '#eef3fa',
              '#a0ada0': '#707070',
              '#999999': '#6e6e6e',
              '#b56959': '#9a4e40',
              '#b5695977': '#9a4e40',
              '#b07d48': '#8a5a2a',
              '#998418': '#76660e',
            },
            'vitesse-dark': {
              '#4d9375': '#8fb0e0',
              '#80a665': '#d0a878',
              '#5da994': '#a9b8d8',
              '#85e89d': '#a9b8d8',
              '#4c9a91': '#6a9fbf',
              '#1c6b48': '#4f7fb0',
              '#144620': '#1f3550',
              '#666666': '#8a8a8a',
            },
          },
          transformers: [
            transformerTwoslash({
              explicitTrigger: true,
              renderer: rendererRich(),
            }),
            transformerNotationDiff(),
            transformerNotationHighlight(),
            transformerNotationWordHighlight(),
          ],
        })) as unknown as MarkdownItPlugin)

        md.use(anchor as unknown as MarkdownItPlugin, {
          slugify,
          permalink: anchor.permalink.linkInsideHeader({
            symbol: '#',
            renderAttrs: () => ({ 'aria-hidden': 'true' }),
          }),
        })

        md.use(LinkAttributes as unknown as MarkdownItPlugin, {
          matcher: (link: string) => /^https?:\/\//.test(link),
          attrs: {
            target: '_blank',
            rel: 'noopener',
          },
        })

        md.use(TOC, {
          includeLevel: [1, 2, 3, 4],
          slugify,
          containerHeaderHtml: '<div class="table-of-contents-anchor"><div class="i-ri-menu-2-fill" /></div>',
        })

        md.use(MarkdownItMagicLink as unknown as MarkdownItPlugin, {
          linksMap: {
            'RSS3': 'https://rss3.io',
            'Open Network': 'https://open.network',
            'edgeX Exchange': 'https://www.edgex.exchange/',
            'NaturalSelectionLabs': 'https://github.com/NaturalSelectionLabs',
            'RSS3-Network': 'https://github.com/RSS3-Network',
            'RSSNext': 'https://github.com/RSSNext',
            'WebisOpen': 'https://github.com/WebisOpen',
            'Web3Insight': 'https://github.com/web3insight-ai/web3insight',
            'RSSHub': 'https://github.com/DIYgod/RSSHub',
            'Folo': 'https://github.com/RSSNext/Folo',
            'Node': 'https://github.com/RSS3-Network/Node',
          },
          imageOverrides: [
            ['https://github.com/vuejs/core', 'https://vuejs.org/logo.svg'],
            ['https://github.com/nuxt/nuxt', 'https://nuxt.com/assets/design-kit/icon-green.svg'],
            ['https://github.com/vitejs/vite', 'https://vitejs.dev/logo.svg'],
            ['https://github.com/sponsors', 'https://github.com/github.png'],
            ['https://github.com/sponsors/antfu', 'https://github.com/github.png'],
            ['https://nuxtlabs.com', 'https://github.com/nuxtlabs.png'],
            [/opencollective\.com\/vite/, 'https://github.com/vitejs.png'],
            [/opencollective\.com\/elk/, 'https://github.com/elk-zone.png'],
          ],
        })

        md.use(GitHubAlerts as unknown as MarkdownItPlugin)

        // a code block is a window: its language in the strip, Copy beside it (WrapperPost does the copying)
        const fence = md.renderer.rules.fence!
        md.renderer.rules.fence = (tokens, idx, ...rest) => {
          const lang = md.utils.escapeHtml(tokens[idx].info.trim().split(/\s/)[0] || 'text')
          const wrap = (html: string) => `<figure class="win code-win"><div class="wbar back"><span>${lang}</span><span class="grow"></span><button class="btn sm copy" type="button">Copy</button></div>${html}</figure>\n`
          const out = fence(tokens, idx, ...rest)
          return typeof out === 'string'
            ? wrap(out)
            : (out as Promise<string>).then(wrap)
        }
        // an image alone in its paragraph is a figure, numbered down the page: "FIG 01 · its alt" under it.
        // An alt that is only a file name ("weekly_review_103") says nothing, so the number stands alone
        const image = md.renderer.rules.image!
        md.renderer.rules.image = (tokens, idx, options, env, self) => {
          const size = imageSizes[tokens[idx].attrGet('src') ?? '']
          if (size) {
            tokens[idx].attrSet('width', String(size[0]))
            tokens[idx].attrSet('height', String(size[1]))
          }
          // the first image may be what the page opens on; the rest wait until they are scrolled near. Both go before
          // src: the page's script draws the post anew and sets attributes in this order, and an img starts loading
          // the moment it has a src
          env.imgN = (env.imgN || 0) + 1
          const lead: [string, string][] = [
            ['decoding', 'async'],
          ]
          if (env.imgN > 1 && !tokens[idx].attrGet('loading'))
            lead.unshift(['loading', 'lazy'])
          tokens[idx].attrs = [
            ...lead,
            ...(tokens[idx].attrs ?? []),
          ]
          const html = image(tokens, idx, options, env, self)
          if (tokens.some((t, i) => i !== idx && !(t.type === 'text' && !t.content.trim()) && t.type !== 'softbreak'))
            return html
          env.fig = (env.fig || 0) + 1
          const alt = tokens[idx].content.trim()
          const said = alt && !/^[\w.-]+$/.test(alt)
            ? ` · ${md.utils.escapeHtml(alt)}`
            : ''
          return `<span class="fig">${html}<span class="figcap">FIG ${String(env.fig).padStart(2, '0')}${said}</span></span>`
        }
      },
      frontmatterPreprocess(frontmatter, options, id, defaults) {
        (() => {
          if (!id.endsWith('.md'))
            return
          const route = basename(id, '.md')
          if (route === 'index' || frontmatter.image || !frontmatter.title)
            return

          // Try to extract the first image from markdown content
          // Only match images hosted on image.pseudoyu.com/images/
          const content = fs.readFileSync(id, 'utf-8')
          const imageMatch = content.match(/!\[.*?\]\((https:\/\/image\.pseudoyu\.com\/images\/[^)]+)\)/)
          if (imageMatch) {
            frontmatter.image = imageMatch[1]
            return
          }

          // Fallback: generate OG image if no image found in content
          const path = `og/${route}.png`
          promises.push(
            fs.existsSync(`${id.slice(0, -3)}.png`)
              ? fs.copy(`${id.slice(0, -3)}.png`, `public/${path}`)
              : generateOg(frontmatter.title!.trim(), `public/${path}`),
          )
          frontmatter.image = `https://www.pseudoyu.com/${path}`
        })()
        const head = defaults(frontmatter, options)
        return { head, frontmatter }
      },
    }),

    AutoImport({
      imports: [
        'vue',
        VueRouterAutoImports,
        '@vueuse/core',
      ],
    }),

    Components({
      extensions: ['vue', 'md'],
      dts: true,
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
      resolvers: [
        IconsResolver({
          componentPrefix: '',
        }),
      ],
    }),

    Inspect(),

    Icons({
      defaultClass: 'inline',
      defaultStyle: 'vertical-align: sub;',
    }),

    SVG({
      svgo: false,
      defaultImport: 'url',
    }),

    Exclude(),

    {
      name: 'await',
      async closeBundle() {
        await Promise.all(promises)
      },
    },

    // Serve the Vercel functions in api/ during `pnpm dev`, with the /daily/feed.xml rewrite from vercel.json
    {
      name: 'vercel-api-dev',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url!, 'http://localhost')
          const path = url.pathname === '/daily/feed.xml'
            ? '/api/daily/feed'
            : url.pathname
          // Like Vercel, `_` and `.` names (shared code, tests) are not endpoints
          const isEndpoint = path.startsWith('/api/') && !/\/[_.]/.test(path)
          const file = [`.${path}.ts`, `.${path}/index.ts`].find(file => isEndpoint && fs.existsSync(file))
          if (!file)
            return next()
          try {
            const handler = await server.ssrLoadModule(file)
            const method = req.method ?? 'GET'
            const fn = handler[method] ?? (method === 'GET'
              ? handler.default
              : undefined)
            if (!fn)
              return next()
            // a POST (api/ask.ts) brings a body and streams its answer back. Its bytes are copied into a plain
            // ArrayBuffer, the only kind a Request body is typed to take (a Buffer may sit on a shared one)
            const body = method === 'GET' || method === 'HEAD'
              ? undefined
              : await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
                  const parts: Buffer[] = []
                  req.on('data', (c: Buffer) => parts.push(c)).on('end', () => resolve(Uint8Array.from(Buffer.concat(parts)))).on('error', reject)
                })
            const response: Response = await fn(new Request(url, { method, headers: req.headers as HeadersInit, body }))
            res.statusCode = response.status
            response.headers.forEach((value, key) => res.setHeader(key, value))
            const reader = response.body?.getReader()
            for (let r = await reader?.read(); r && !r.done; r = await reader!.read())
              res.write(r.value)
            res.end()
          }
          catch (error) {
            next(error)
          }
        })
      },
    },
  ],

  build: {
    rollupOptions: {
      onwarn(warning, next) {
        if (warning.code !== 'UNUSED_EXTERNAL_IMPORT')
          next(warning)
      },
    },
  },

  ssgOptions: {
    formatting: 'minify',
    // Only routes with a page of their own: a dated folder (/zh/2025/03/18) is a route with no component, and was
    // written out as one more copy of the lost page. Daily posts load in the browser, so every /daily/:id shares one
    // prerendered shell (rewritten in vercel.json). /404 is the lost page written out as 404.html, which Vercel serves
    // for any path the site does not have
    includedRoutes(_paths, routes) {
      const out: string[] = []
      const walk = (list: readonly RouteRecordRaw[], prefix: string) => {
        for (const r of list) {
          const path = r.path.startsWith('/')
            ? r.path
            : `${prefix.replace(/\/$/, '')}/${r.path}`
          if ((r.component || r.components) && !path.includes(':') && !path.includes('*'))
            out.push(path.replace(/(.)\/$/, '$1'))
          if (r.children)
            walk(r.children, path)
        }
      }
      walk(routes, '')
      return [...out, '/daily/0', '/404']
    },
  },
})

async function generateOg(title: string, output: string) {
  if (fs.existsSync(output))
    return

  await generateOGImage({ title }, output)
}
