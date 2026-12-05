<script setup lang="ts">
import dayjs from 'dayjs'
import { machineRecords, pageName, samaritanOn } from '~/logics/machine'

const route = useRoute()
const records = machineRecords(useRouter().getRoutes())
const since = records.reduce((a, r) => r.date < a
  ? r.date
  : a, records[0]?.date ?? '').slice(0, 4)
// the window's strip names the section, as the theme's names the page ("POI  PORTS")
const section = computed(() => {
  const first = route.path.split('/')[1] || 'home'
  return first === 'zh'
    ? 'posts'
    : (pageName(`/${first}`)?.toLowerCase() ?? first)
})

// how far into a record: shown on posts only, in the top strip
const isPost = computed(() => route.name !== '/[...404]' && /^\/(?:posts|notes)\/.+|^\/zh\/\d{4}\//.test(route.path))
const { y } = useWindowScroll()
const { height } = useWindowSize()
const progress = computed(() => {
  // read the scroll first: the page is still short on the first run, and this must keep tracking it
  const top = y.value
  if (typeof document === 'undefined' || !isPost.value)
    return 0
  const total = document.documentElement.scrollHeight - height.value
  return total > 0
    ? Math.min(100, Math.round(top / total * 100))
    : 0
})

// the window's clock, client only so the server and the page agree on the first frame
const now = useNow({ interval: 1000 })
const mounted = useMounted()
const clock = computed(() => mounted.value
  ? dayjs(now.value).format('YYYY-MM-DD HH:mm:ss')
  : '')

const imageModel = ref<HTMLImageElement>()
const imageAlt = ref<string>()

function setImageModel(img: HTMLImageElement) {
  imageModel.value = img
  imageAlt.value = img.alt
  const figure = img.closest('figure')
  if (figure) {
    const caption = figure.querySelector('figcaption')
    if (caption?.textContent)
      imageAlt.value ||= caption.textContent
  }
}

useEventListener('click', async (e) => {
  const path = Array.from(e.composedPath())
  const first = path[0] as HTMLImageElement
  if (!(first instanceof HTMLElement))
    return
  if (first.tagName !== 'IMG')
    return
  if (first.classList.contains('no-preview'))
    return
  if (path.some(el => el instanceof HTMLElement && ['A', 'BUTTON'].includes(el.tagName)))
    return
  if (!path.some(el => el instanceof HTMLElement && (el.classList.contains('prose') || el.classList.contains('photos'))))
    return

  // Do not open image when they are moving. Mainly for mobile to avoid conflict with hovering behavior.
  const pos = first.getBoundingClientRect()
  await new Promise(resolve => setTimeout(resolve, 50))
  const newPos = first.getBoundingClientRect()
  if (pos.left !== newPos.left || pos.top !== newPos.top)
    return

  setImageModel(first)
})

onKeyStroke('ArrowRight', (e) => {
  if (!imageModel.value || imageModel.value.dataset.photoIndex == null)
    return

  const index = Number.parseInt(imageModel.value.dataset.photoIndex)
  const nextIndex = index + 1
  const nextImg = document.querySelector(`img[data-photo-index="${nextIndex}"]`) as HTMLImageElement | null
  if (nextImg) {
    setImageModel(nextImg)
    e.preventDefault()
  }
})

onKeyStroke('ArrowLeft', (e) => {
  if (!imageModel.value || imageModel.value.dataset.photoIndex == null)
    return

  const index = Number.parseInt(imageModel.value.dataset.photoIndex)
  const prevIndex = index - 1
  const prevImg = document.querySelector(`img[data-photo-index="${prevIndex}"]`) as HTMLImageElement | null
  if (prevImg) {
    setImageModel(prevImg)
    e.preventDefault()
  }
})

onKeyStroke('Escape', (e) => {
  if (imageModel.value) {
    imageModel.value = undefined
    e.preventDefault()
  }
})
</script>

<template>
  <TopLine :read="isPost ? progress : undefined" />
  <div class="win">
    <div class="wbar">
      <span>PSEUDOYU</span>
      <span class="meta">{{ section }}</span>
      <span class="grow" />
      <span class="meta">{{ records.length }} records</span>
    </div>
    <main>
      <RouterView />
      <Footer :key="route.path" />
    </main>
    <div class="status" print:hidden>
      <span class="cell">{{ samaritanOn ? 'Overridden' : 'Ready' }}</span>
      <span class="cell"><b>{{ records.length }}</b> records</span>
      <span class="cell since">since {{ since }}</span>
      <span class="grow" />
      <span class="cell mono">{{ clock }}</span>
    </div>
  </div>
  <ClientOnly>
    <MachineLayer />
    <ChannelRail />
  </ClientOnly>
  <Transition name="fade">
    <div v-if="imageModel" class="viewer" @click="imageModel = undefined">
      <img :src="imageModel.src" :alt="imageModel.alt" :class="imageModel.className">
      <div v-if="imageAlt" class="cap">
        {{ imageAlt }}
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.viewer {
  position: fixed;
  inset: 0;
  z-index: 500;
  background: rgba(5, 5, 5, 0.86);
}
.viewer img {
  width: 100%;
  height: 100%;
  max-width: 100vw;
  max-height: 100vh;
  object-fit: contain;
}
.cap {
  position: absolute;
  right: 20px;
  bottom: 20px;
  padding: 2px 8px;
  font: 400 12px/18px var(--font-mono);
  background: var(--color-title);
  color: var(--color-title-text);
}
@media (max-width: 720px) {
  .status .since,
  .status .mono {
    display: none;
  }
}
</style>
