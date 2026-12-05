<script setup lang="ts">
import dayjs from 'dayjs'
import { machineRecords, samaritanOn } from '~/logics/machine'

const route = useRoute()
const records = machineRecords(useRouter().getRoutes())
const since = records.reduce((a, r) => r.date < a
  ? r.date
  : a, records[0]?.date ?? '').slice(0, 4)
const where = computed(() => route.path === '/'
  ? '~/'
  : `~${decodeURIComponent(route.path).replace(/\/$/, '')}`)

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
  <TopLine />
  <div class="site win">
    <div class="wbar">
      <span class="box" aria-hidden="true" />
      <span class="ttl">pseudoyu.com — {{ where }}</span>
      <span class="grow" />
      <span class="meta lt-sm:hidden">{{ records.length }} records</span>
    </div>
    <div class="paper">
      <main class="px-5 pt-10 pb-8 sm:px-12 sm:pt-12 of-x-hidden">
        <RouterView />
        <Footer :key="route.path" />
      </main>
    </div>
    <div class="wstatus" print:hidden>
      <span class="cell">{{ samaritanOn ? 'Overridden' : 'Ready' }}</span>
      <span class="cell"><b>{{ records.length }}</b> records</span>
      <span class="cell since">since {{ since }}</span>
      <span class="grow" />
      <span class="cell mono">{{ clock }}</span>
    </div>
  </div>
  <ClientOnly>
    <MachineLayer />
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
.site {
  margin: 14px 20px 24px;
}
.ttl {
  overflow: hidden;
  text-overflow: ellipsis;
}
.paper {
  min-height: calc(100vh - 120px);
}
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
@media (max-width: 640px) {
  .site {
    margin: 0;
    border-left: 0;
    border-right: 0;
  }
  .paper {
    margin: 4px;
  }
  .wstatus .cell.since {
    display: none;
  }
}
</style>
