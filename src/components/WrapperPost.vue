<script setup lang='ts'>
import dayjs from 'dayjs'
import { machineRecords, markOpened, markRead, pageName, recordNo } from '~/logics/machine'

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
    }
  }
}

const { frontmatter } = defineProps({
  frontmatter: {
    type: Object,
    required: true,
  },
})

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

// Ensure consistent URL format for Remark42 - remove trailing slash
const normalizedUrl = computed(() => {
  if (typeof window === 'undefined')
    return ''

  // Get full URL (origin + pathname)
  let url = window.location.origin + route.path

  // Add trailing slash if not present for consistent comment storage
  if (!url.endsWith('/'))
    url = `${url}/`

  return url
})

// Detect current theme
const currentTheme = computed(() => {
  if (typeof window === 'undefined')
    return 'light'

  // Check if dark mode is enabled
  return document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light'
})

// Watch for manual theme changes in document
function setupThemeObserver() {
  if (typeof window === 'undefined')
    return

  // Create a MutationObserver to directly watch for class changes on document element
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
        // Force Remark42 to reinitialize with the new theme
        const remark42 = window.REMARK42
        if (remark42 && shouldShowComments.value) {
          const newTheme = document.documentElement.classList.contains('dark')
            ? 'dark'
            : 'light'
          window.remark_config.theme = newTheme
          remark42.destroy()
          remark42.createInstance(window.remark_config)
        }
      }
    }
  })

  // Start observing document element for class attribute changes
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })

  return observer
}

// Function to initialize Remark42
function initRemark42() {
  if (!shouldShowComments.value || typeof window === 'undefined')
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
  else {
    // Load each component as a module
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
  if (!shouldShowComments.value || typeof window === 'undefined')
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

  // Setup theme observer
  const observer = setupThemeObserver()

  // Clean up observer when component is unmounted
  onUnmounted(() => {
    observer?.disconnect()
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

// Add a watcher to reinitialize Remark42 when theme changes
watch(currentTheme, () => {
  initRemark42() // Immediately apply theme change
  // Also refresh counter after theme change with enough delay
  setTimeout(refreshCommentCounter, 300)
})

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

// The crumb over the title: a record sits under its list with its number, a page under ~
const records = machineRecords(router.getRoutes())
const crumb = computed(() => {
  if (isRecord.value) {
    const r = records.find(r => r.path === route.path.replace(/\/$/, ''))
    return [
      {
        t: frontmatter.type === 'note'
          ? 'Notes'
          : 'Blog',
        to: parentRoute.value,
      },
      {
        t: r
          ? recordNo(r.no)
          : dayjs(frontmatter.date).format('YYYY'),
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
const title = computed(() => frontmatter.display ?? frontmatter.title)
</script>

<template>
  <div class="page" :class="{ rec: isRecord }">
    <PageHead
      v-if="frontmatter.head !== false"
      :crumb="crumb"
      :title="title"
      :lead="frontmatter.subtitle"
      :cmd="isRecord ? undefined : command"
      :note="frontmatter.cmdNote"
      :lang="frontmatter.lang"
      :class="[frontmatter.wrapperClass]"
    >
      <dl v-if="isRecord || frontmatter.place" class="facts">
        <template v-if="frontmatter.date">
          <dt>Written</dt>
          <dd class="mono">
            {{ dayjs(frontmatter.date).format('YYYY-MM-DD') }}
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
        <template v-if="shouldShowComments">
          <dt>Comments</dt>
          <dd><span class="remark42__counter" :data-url="normalizedUrl" /></dd>
        </template>
      </dl>
      <p v-if="frontmatter.draft" class="note draft">
        This is a draft post, the content may be incomplete. Please check back later.
      </p>
    </PageHead>
    <div class="sect pbody">
      <article
        ref="content"
        :lang="frontmatter.lang"
        :class="[frontmatter.tocAlwaysOn ? 'toc-always-on' : '', frontmatter.class]"
      >
        <slot />
      </article>
      <ClientOnly v-if="isRecord">
        <PostToc :key="route.path" />
      </ClientOnly>
    </div>

    <div v-if="isRecord || shouldShowComments" ref="end" class="sect pend print:hidden">
      <PostNext v-if="isRecord" :path="route.path" :type="frontmatter.type || 'blog'" />

      <!-- Comments section with Remark42 - only shown on blog posts and notes -->
      <section v-if="shouldShowComments" class="group comments">
        <h3>Comments · remark42 · <span class="remark42__counter" :data-url="normalizedUrl" /></h3>
        <div id="remark42" />
      </section>

      <p class="next">
        <RouterLink class="a" :to="parentRoute">
          cd ..
        </RouterLink>
      </p>
    </div>
  </div>
</template>

<style>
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
/* a record: the text at reading width, its outline beside it */
.page.rec .pbody {
  display: grid;
  grid-template-columns: minmax(0, 704px) 232px;
  justify-content: space-between;
  gap: 56px;
  align-items: start;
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
@media (max-width: 1100px) {
  .page.rec .pbody {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
