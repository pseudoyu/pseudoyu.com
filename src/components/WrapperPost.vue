<script setup lang='ts'>
import dayjs from 'dayjs'
import { markRead } from '~/logics/machine'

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

  // Don't show on homepage
  if (path === '/')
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

// reaching the end of a record counts as reading it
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
</script>

<template>
  <div>
    <div
      v-if="frontmatter.head !== false"
      class="prose m-auto mb-8 post-head"
      :lang="frontmatter.lang"
      :class="[frontmatter.wrapperClass]"
    >
      <div class="pr not-prose">
        <span class="p">&gt;#</span><span class="c">{{ command }}</span><span v-if="frontmatter.cmdNote" class="w">{{ frontmatter.cmdNote }}</span>
      </div>
      <h1 v-if="frontmatter.display ?? frontmatter.title" class="title hot">
        {{ frontmatter.display ?? frontmatter.title }}
      </h1>
      <p v-if="frontmatter.date" class="meta line">
        <span>{{ dayjs(frontmatter.date).format('YYYY-MM-DD') }}</span>
        <span v-if="frontmatter.duration">{{ frontmatter.duration }}</span>
        <span v-if="shouldShowComments"><span class="remark42__counter" :data-url="normalizedUrl" /> comments</span>
      </p>
      <p v-if="frontmatter.place" class="meta line">
        <span>at </span>
        <a v-if="frontmatter.placeLink" :href="frontmatter.placeLink" target="_blank">
          {{ frontmatter.place }}
        </a>
        <span v-else>
          {{ frontmatter.place }}
        </span>
      </p>
      <p v-if="frontmatter.subtitle" class="lead">
        {{ frontmatter.subtitle }}
      </p>
      <p
        v-if="frontmatter.draft"
        class="meta" border="l-2 solid" px4 py2
      >
        This is a draft post, the content may be incomplete. Please check back later.
      </p>
    </div>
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

    <div ref="end" class="prose m-auto mt-14 print:hidden">
      <PostNext v-if="isRecord" :path="route.path" :type="frontmatter.type || 'blog'" />

      <!-- Comments section with Remark42 - only shown on blog posts and notes -->
      <div v-if="shouldShowComments" class="comments">
        <div class="title">
          <span>Comments</span>
          <span class="counter">remark42 · <span class="remark42__counter" :data-url="normalizedUrl" /></span>
        </div>
        <div id="remark42" />
      </div>

      <div v-if="route.path !== '/'" class="pr not-prose mt-8">
        <span class="p">&gt;#</span>
        <RouterLink :to="parentRoute" class="c cd">
          cd ..
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<style>
.post-head .pr {
  margin-bottom: 18px;
}
.post-head .title {
  margin: 0;
  font: 600 32px/40px var(--font-body);
  letter-spacing: -0.02em;
  color: var(--color-text);
  text-wrap: balance;
}
.post-head .meta.line {
  margin: 14px 0 0;
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  font: 400 12px/18px var(--font-mono);
  color: var(--color-text-muted);
}
.post-head .meta a {
  color: var(--color-text-secondary);
}
.post-head .lead {
  margin-top: 12px;
  color: var(--color-text-muted);
}
.comments {
  margin-top: 48px;
}
.comments .title {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 24px;
  padding: 0 8px;
  margin-bottom: 16px;
  background: var(--color-title);
  color: var(--color-title-text);
  font: 600 12px/1 var(--font-body);
}
.comments .counter {
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-title-dim);
}
.cd {
  text-decoration: none;
  border: 0 !important;
  color: var(--color-text-secondary) !important;
}
.cd:hover {
  background: var(--color-sel);
  color: var(--color-on-sel) !important;
}
</style>
