<script setup lang='ts'>
import type { CommentsUi } from '~/logics/comments-flag'
import { isDark } from '~/logics'
import { lastSeen } from '~/logics/backup'
import { DEFAULT_UI, readUi } from '~/logics/comments-flag'
import { found } from '~/logics/finds'
import { jst } from '~/logics/jst'
import { jstDay, machineRecords, markOpened, markRead, pageName, recordNo } from '~/logics/machine'
import { threadUrl } from '~/logics/remark42'
import { recordReads } from '~/logics/seen'

const { frontmatter } = defineProps({
  frontmatter: {
    type: Object,
    required: true,
  },
})

// only under a record, so not in the home's first script
const RecordComplete = defineAsyncComponent(() => import('./RecordComplete.vue'))
// the site's own comments, the default; a browser that asked for Remark42's embed keeps it (comments-flag.ts)
const CommentsSection = defineAsyncComponent(() => import('./comments/CommentsSection.vue'))
const CommentCount = defineAsyncComponent(() => import('./comments/CommentCount.vue'))

// Add TypeScript declarations for window properties
declare global {
  interface Window {
    remark_config: {
      host: string
      site_id: string
      components: string[]
      max_shown_comments: number
      simple_view: boolean
      theme: string
      url: string
    }
    REMARK42?: {
      destroy: () => void
      createInstance: (config: any) => void
      changeTheme: (theme: string) => void
    }
  }
}

const router = useRouter()
const route = useRoute()
const content = ref<HTMLDivElement>()

// Computed property to check if current page is a blog post or note
const shouldShowComments = computed(() => {
  const path = route.path

  // Don't show on homepage, nor on a 404 that happens to sit under /posts/
  if (path === '/' || route.name === '/[...404]')
    return false

  // Show on individual note pages but not on the notes list page
  if (path.startsWith('/notes/') && path !== '/notes')
    return true

  // Show on blog posts with date pattern like /zh/YYYY/MM/DD/title
  const datePattern = /\/zh\/\d{4}\/\d{2}\/\d{2}\//
  if (datePattern.test(path))
    return true

  // Show on posts
  if (path.startsWith('/posts/'))
    return true

  return false
})

// The address Remark42 files a post's thread under: always the live site's (www, with a trailing slash), so a preview
// or a local copy shows the real thread and count instead of an empty one of its own
const normalizedUrl = computed(() => typeof window === 'undefined'
  ? ''
  : threadUrl(route.path))

// the static page has the site's own comments; a browser that chose Remark42's embed swaps it in once it runs
const ui = ref<CommentsUi>(DEFAULT_UI)
const embed = computed(() => ui.value === 'remark42')
const slug = computed(() => route.path.replace(/\/$/, '').split('/').pop() ?? '')

// The comments follow the look; any other class on <html> (M, hold G, the sky's crossfade) leaves them alone
const currentTheme = computed(() => isDark.value
  ? 'dark'
  : 'light')
watch(currentTheme, (theme) => {
  if (window.remark_config)
    window.remark_config.theme = theme
  window.REMARK42?.changeTheme(theme)
})

// Function to initialize Remark42
function initRemark42() {
  if (!shouldShowComments.value || !embed.value || typeof window === 'undefined')
    return

  const remark_config = {
    host: 'https://comments.pseudoyu.com',
    site_id: 'pseudoyu.com',
    components: ['embed', 'counter'],
    max_shown_comments: 20,
    simple_view: true,
    theme: currentTheme.value,
    url: normalizedUrl.value, // Use normalized URL with trailing slash
  }

  window.remark_config = remark_config

  // Reset Remark42 if already loaded
  const remark42 = window.REMARK42
  if (remark42) {
    remark42.destroy()
    remark42.createInstance(remark_config)
  }
  else if (!document.querySelector('script[src$="/web/embed.mjs"]')) {
    // Load each component as a module, once: a second route change before they arrive only updates the config they read
    for (const component of remark_config.components) {
      const script = document.createElement('script')
      script.src = `${remark_config.host}/web/${component}.mjs`
      script.type = 'module'
      script.defer = true
      script.setAttribute('data-no-instant', '')
      document.head.appendChild(script)
    }
  }
}

// Function to specifically refresh the comment counter
function refreshCommentCounter() {
  if (!shouldShowComments.value || !embed.value || typeof window === 'undefined')
    return

  // Remove existing counter scripts to avoid duplicates
  const existingCounterScripts = document.querySelectorAll('script[src*="counter.mjs"]')
  existingCounterScripts.forEach(script => script.remove())

  // Create a new counter instance with unique timestamp to force reload
  const counterScript = document.createElement('script')
  counterScript.src = `${window.remark_config.host}/web/counter.mjs?_=${Date.now()}`
  counterScript.type = 'module'
  counterScript.defer = true
  counterScript.setAttribute('data-no-instant', '')
  document.head.appendChild(counterScript)
}

onMounted(() => {
  // before the embed's first load, which waits for the next tick
  ui.value = readUi(route.query.comments)
  const navigate = () => {
    if (location.hash) {
      const el = document.querySelector(decodeURIComponent(location.hash))
      if (el) {
        const rect = el.getBoundingClientRect()
        const y = window.scrollY + rect.top - 40
        window.scrollTo({
          top: y,
          behavior: 'smooth',
        })
        return true
      }
    }
  }

  const handleAnchors = (
    event: MouseEvent & { target: HTMLElement },
  ) => {
    const link = event.target.closest('a')

    if (
      !event.defaultPrevented
      && link
      && event.button === 0
      && link.target !== '_blank'
      && link.rel !== 'external'
      && !link.download
      && !event.metaKey
      && !event.ctrlKey
      && !event.shiftKey
      && !event.altKey
    ) {
      const url = new URL(link.href)
      if (url.origin !== window.location.origin)
        return

      event.preventDefault()
      const { pathname, search, hash } = url
      if (hash && (!pathname || pathname === location.pathname)) {
        window.history.replaceState({}, '', hash)
        navigate()
      }
      else {
        router.push(pathname + search + hash)
      }
    }
  }

  useEventListener(window, 'hashchange', navigate)
  useEventListener(content.value!, 'click', handleAnchors, { passive: false })
  // a code window's Copy (the markdown builds the window): the code, then "Asset acquired" in its strip for a moment
  useEventListener(content.value!, 'click', async (event: MouseEvent) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('.code-win .copy')
    const code = btn?.closest('.code-win')?.querySelector('pre')?.textContent
    if (!btn || code == null)
      return
    try {
      await navigator.clipboard.writeText(code)
      btn.textContent = 'Asset acquired'
      found('asset-acquired')
    }
    catch {
      btn.textContent = 'Select it'
    }
    setTimeout(() => btn.textContent = 'Copy', 1500)
  })

  setTimeout(() => {
    if (!navigate())
      setTimeout(navigate, 1000)
  }, 1)

  // Initialize Remark42 happens via the immediate: true route watcher
  // But we'll add a mounted hook specifically for the first load
  nextTick(() => {
    // Refresh counter after initial render to ensure counters are loaded correctly
    setTimeout(refreshCommentCounter, 500)
  })
})

// Re-initialize Remark42 when route changes
watch(() => route.path, () => {
  nextTick(() => {
    initRemark42()
    // Add a delay before refreshing counters to ensure DOM elements are ready
    setTimeout(refreshCommentCounter, 300)
  })
}, { immediate: true })

// The prompt over every page: the command that would print it, and a few plain words on the right
const command = computed(() => {
  if (frontmatter.cmd)
    return String(frontmatter.cmd).replace('$id', String((route.params as Record<string, string>).id ?? ''))
  const path = route.path.replace(/\/$/, '').slice(1) || 'index'
  return `cat ${path}.md`
})

const isRecord = computed(() => shouldShowComments.value && !!frontmatter.date)

// opening a record and reaching its end are what its predictions are made of
onMounted(() => isRecord.value && markOpened(route.path))
// a book code's word (`?bc=paragraph.word`, from the visitor's file or line 4): marked where it sits in the text, once
// the router has put the page at its top
function markCode() {
  const m = /^(\d+)\.(\d+)$/.exec(String(route.query.bc ?? ''))
  if (m && content.value)
    import('~/logics/book-mark').then(b => content.value && b.markWord(content.value, +m[1], +m[2]))
}
onMounted(() => setTimeout(markCode, 50))
watch(() => route.query.bc, () => setTimeout(markCode, 50))
// a page's prompt can say what a finger does instead of the keys (cmdNoteTouch)
const coarse = useMediaQuery('(hover: none)')
// a visitor back at a record they read to the end before: when that was, from the reads kept in this browser. Taken as
// the page opens, so finishing it now doesn't answer itself; the row is always there, so the head keeps its height
const seen = ref<string>()
function lookBack() {
  const at = lastSeen(recordReads.value).get(route.path.replace(/\/$/, ''))?.at
  seen.value = at
    ? jst(at).slice(0, 16).replace('T', ' ')
    : ''
}
onMounted(lookBack)
watch(() => route.path, lookBack)
const end = ref<HTMLElement>()
useIntersectionObserver(end, ([entry]) => {
  if (entry?.isIntersecting && isRecord.value)
    markRead(route.path)
})

// Add a computed property to determine parent route based on frontmatter type
const parentRoute = computed(() => {
  // If it's a note type article, always go to /notes
  if (frontmatter.type === 'note')
    return '/notes'

  // Original logic for other types
  return route.path.startsWith('/zh/')
    ? '/posts'
    : (route.path.split('/').slice(0, -1).join('/') || '/')
})

// The crumb over the title, a path as the prompt types it: a record under ~ and its list with its number, a page under ~
const records = machineRecords(router.getRoutes())
const crumb = computed(() => {
  if (isRecord.value) {
    const r = records.find(r => r.path === route.path.replace(/\/$/, ''))
    return [
      { t: '~', to: '/' },
      {
        t: parentRoute.value.slice(1) || '~',
        to: parentRoute.value,
      },
      {
        t: r
          ? recordNo(r.no)
          : jstDay(frontmatter.date).slice(0, 4),
      },
    ]
  }
  const parts = route.path.replace(/\/$/, '').split('/').filter(Boolean)
  return [
    { t: '~', to: '/' },
    ...parts.map((t, i) => ({
      t: pageName(`/${parts.slice(0, i + 1).join('/')}`)?.toLowerCase() ?? t,
      to: i < parts.length - 1
        ? `/${parts.slice(0, i + 1).join('/')}`
        : undefined,
    })),
  ]
})
// a daily post is named by its number, as an intercept; its time is in the band under the head
const title = computed(() => route.path.startsWith('/daily/') && 'id' in route.params
  ? `Intercept #${route.params.id}`
  : frontmatter.display ?? frontmatter.title)
</script>

<template>
  <div class="page" :class="{ rec: isRecord }">
    <PageHead
      v-if="frontmatter.head !== false"
      :crumb="crumb"
      :title="title"
      :lead="frontmatter.subtitle"
      :cmd="isRecord ? undefined : command"
      :note="coarse && frontmatter.cmdNoteTouch || frontmatter.cmdNote"
      :lines="frontmatter.cmdLines"
      :lang="frontmatter.lang"
      :class="[frontmatter.wrapperClass]"
    >
      <dl v-if="isRecord || frontmatter.place" class="facts">
        <template v-if="frontmatter.date">
          <dt>Written</dt>
          <dd class="mono">
            {{ jstDay(frontmatter.date) }}
          </dd>
        </template>
        <template v-if="frontmatter.duration">
          <dt>Length</dt>
          <dd>{{ frontmatter.duration }}</dd>
        </template>
        <template v-if="frontmatter.place">
          <dt>At</dt>
          <dd>
            <a v-if="frontmatter.placeLink" class="a" :href="frontmatter.placeLink" target="_blank">{{ frontmatter.place }}</a>
            <span v-else>{{ frontmatter.place }}</span>
          </dd>
        </template>
        <template v-if="isRecord">
          <dt>Seen</dt>
          <dd class="mono seen">
            <template v-if="seen">
              RETURNING · <span class="ls">LAST SEEN {{ seen.slice(0, 5) }}</span>{{ seen.slice(5) }} JST
            </template>
            <template v-else-if="seen === ''">
              NOT BEFORE
            </template>
          </dd>
        </template>
        <template v-if="shouldShowComments">
          <dt>Comments</dt>
          <dd>
            <span v-if="embed" class="remark42__counter" :data-url="normalizedUrl" />
            <CommentCount v-else :url="normalizedUrl" />
          </dd>
        </template>
      </dl>
      <p v-if="frontmatter.draft" class="note draft">
        This is a draft post, the content may be incomplete. Please check back later.
      </p>
    </PageHead>
    <div class="sect pbody">
      <!-- the folded Contents is drawn once the page runs; its room is in the HTML (machine.css, .rail-fold-slot) -->
      <div v-if="isRecord" class="rail-fold-slot">
        <ClientOnly>
          <ChannelRail place="fold" />
        </ClientOnly>
      </div>
      <article
        ref="content"
        :lang="frontmatter.lang"
        :class="[frontmatter.tocAlwaysOn ? 'toc-always-on' : '', frontmatter.class]"
      >
        <slot />
      </article>
      <ClientOnly v-if="isRecord">
        <ChannelRail place="side" />
      </ClientOnly>
    </div>

    <div v-if="isRecord || shouldShowComments" ref="end" class="sect pend print:hidden">
      <RecordComplete v-if="isRecord" :article="content" :path="route.path" />
      <PostNext v-if="isRecord" :path="route.path" :type="frontmatter.type || 'blog'" />

      <!-- Comments section with Remark42 - only shown on blog posts and notes -->
      <section v-if="shouldShowComments && embed" class="group comments">
        <h3>Comments · remark42 · <span class="remark42__counter" :data-url="normalizedUrl" /></h3>
        <div id="remark42" />
      </section>
      <CommentsSection v-else-if="shouldShowComments" :url="normalizedUrl" :slug="slug" />

      <p class="next">
        <RouterLink class="a" :to="parentRoute">
          cd ..
        </RouterLink>
      </p>
    </div>
  </div>
</template>

<style>
/* the facts under a page's title are labelled as a file is (the whoami card): caps, mono, on the values' line height */
.phead .facts dt {
  font: 500 11px/20px var(--font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
/* the Seen row fills in once the page runs: one line, whatever it says (LAST SEEN and the year go on a phone) */
.facts .seen {
  min-height: 1lh;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 599px) {
  .facts .seen .ls {
    display: none;
  }
}
/* a book code's word, reached from the visitor's file or the phone: the one thing in focus */
::highlight(book-code) {
  background-color: var(--color-sel);
  color: var(--color-on-sel);
}
/* a page made of its own sections (lists, objects) has no body padding; prose gets one grooved section */
.win main .pbody:not(:has(> article > .prose)) {
  padding: 0;
  border-top: 0;
  box-shadow: none;
}
.win main .page > .pbody:first-child > article > .sect:first-child {
  border-top: 0;
  box-shadow: none;
}
.pbody .prose {
  margin-left: 0;
  margin-right: 0;
}
/* a record: the text at reading width; its outline is the channel rail, beside it from 1100 up */
.page.rec .pbody > article {
  max-width: 704px;
}
@media (min-width: 1100px) {
  .page.rec .pbody {
    display: grid;
    grid-template-columns: minmax(0, 704px) 168px;
    justify-content: space-between;
    gap: 40px;
    align-items: start;
  }
}
@media (min-width: 1440px) {
  .page.rec .pbody {
    grid-template-columns: minmax(0, 704px) 248px;
  }
}
.phead .draft {
  margin-top: 16px;
  padding: 4px 12px;
  border-left: 2px solid var(--edge-k);
}
.pend {
  display: grid;
  gap: 32px;
}
.comments {
  max-width: 704px;
  padding-top: 24px;
}
.comments h3 .remark42__counter {
  font-family: var(--font-mono);
}
.pend .next {
  font-family: var(--font-mono);
}
</style>
