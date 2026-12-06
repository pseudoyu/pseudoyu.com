<script setup lang="ts">
import { nextStop } from '~/logics/focus'
import { pageName } from '~/logics/machine'

const route = useRoute()
// the anomalies: the visitor's file and the finds watched from here, loaded after the page
const FindsLayer = defineAsyncComponent(() => import('./components/FindsLayer.vue'))
// ⌘K and the rest of the window's doings, and the rail: client only, so out of the first script too
const MachineLayer = defineAsyncComponent(() => import('./components/MachineLayer.vue'))
const ChannelRail = defineAsyncComponent(() => import('./components/ChannelRail.vue'))
// the window's strip names the section, and only that
const section = computed(() => {
  const first = route.path.split('/')[1]
  if (route.name === '/[...404]')
    return 'Not found'
  return !first
    ? 'Home'
    : first === 'zh'
      ? 'Blog'
      : (pageName(`/${first}`) ?? first)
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

const imageModel = ref<HTMLImageElement>()
const imageAlt = ref<string>()
// what the open image steps through (arrows, or ‹ › in its bar for a finger): the photos in the order they hang, or
// the figures of the post it is in
const imageSet = ref<HTMLImageElement[]>([])
const imageAt = computed(() => imageModel.value
  ? imageSet.value.indexOf(imageModel.value)
  : -1)

// the open image's shape, from the size on its tag (the prints', the posts' figures') or what it has loaded: the window
// takes its final size at once instead of growing as the full picture comes in
const imageShape = computed(() => {
  const img = imageModel.value
  const w = Number(img?.getAttribute('width')) || img?.naturalWidth
  const h = Number(img?.getAttribute('height')) || img?.naturalHeight
  return w && h
    ? { '--w': `${w}px`, '--r': w / h }
    : undefined
})
function setImageModel(img: HTMLImageElement) {
  imageModel.value = img
  // a figure in a post is named by its number and alt ("FIG 03 · …"), as under it on the page
  imageAlt.value = img.closest('.fig')?.querySelector('.figcap')?.textContent || img.alt
  const figure = img.closest('figure')
  if (figure) {
    const caption = figure.querySelector('figcaption')
    if (caption?.textContent)
      imageAlt.value ||= caption.textContent
  }
}
function openImage(img: HTMLImageElement) {
  imageSet.value = img.dataset.photoIndex != null
    ? Array.from(document.querySelectorAll<HTMLImageElement>('img[data-photo-index]'))
    : Array.from(img.closest('.prose')?.querySelectorAll<HTMLImageElement>('img') ?? [img])
        .filter(i => !i.classList.contains('no-preview') && !i.closest('a, button'))
  setImageModel(img)
}
function step(d: number) {
  const next = imageSet.value[imageAt.value + d]
  if (next)
    setImageModel(next)
  return !!next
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

  openImage(first)
})

onKeyStroke('ArrowRight', (e) => {
  if (imageModel.value && step(1))
    e.preventDefault()
})

onKeyStroke('ArrowLeft', (e) => {
  if (imageModel.value && step(-1))
    e.preventDefault()
})

// closed from the keyboard, the image it returns to shows the ring; closed by a tap or click, it doesn't
let byKey = false
onKeyStroke('Escape', (e) => {
  if (imageModel.value) {
    byKey = true
    imageModel.value = undefined
    e.preventDefault()
  }
})

// a dialog: focus goes to its close on open, Tab goes round its buttons while it is up, and on close focus goes back
// to the image that opened it
const viewer = ref<HTMLElement>()
let opener: HTMLImageElement | undefined
watch(imageModel, async (img, was) => {
  if (img && !was) {
    opener = img
    await nextTick()
    // opened by a pointer (an image takes no keys), so no ring until a key moves it
    viewer.value?.querySelector<HTMLElement>('.x[aria-label="Close"]')?.focus({ focusVisible: false } as FocusOptions)
  }
  else if (!img && opener) {
    if (!opener.hasAttribute('tabindex'))
      opener.tabIndex = -1
    opener.focus({ preventScroll: true, focusVisible: byKey } as FocusOptions)
    opener = undefined
    byKey = false
  }
})
// a finger flips through them as the arrow keys do: swiped left the next, right the one before (a swipe is no tap, so
// it never closes the window)
useSwipe(viewer, {
  threshold: 40,
  onSwipeEnd(_, dir) {
    if (dir === 'left')
      step(1)
    else if (dir === 'right')
      step(-1)
  },
})
function trap(e: KeyboardEvent) {
  if (e.key !== 'Tab' || !viewer.value)
    return
  e.preventDefault()
  const all = Array.from(viewer.value.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
  nextStop(all, document.activeElement as HTMLButtonElement, e.shiftKey)?.focus()
}
</script>

<template>
  <SkySurround />
  <TopLine :read="isPost ? progress : undefined" />
  <div class="win">
    <div class="wbar">
      <span>{{ section }}</span>
    </div>
    <main>
      <RouterView />
      <Footer :key="route.path" />
    </main>
  </div>
  <ClientOnly>
    <MachineLayer />
    <ChannelRail />
    <FindsLayer />
  </ClientOnly>
  <Transition name="fade">
    <div
      v-if="imageModel" ref="viewer" class="viewer" role="dialog" aria-modal="true" :aria-label="`Image: ${imageAlt || imageModel.alt || 'untitled'}`"
      @click="imageModel = undefined" @keydown="trap"
    >
      <figure class="win lb">
        <div class="wbar">
          <span class="ell">{{ imageAlt || 'Image' }}</span><span class="grow" />
          <template v-if="imageSet.length > 1">
            <button class="x" aria-label="Previous image" :disabled="imageAt <= 0" @click.stop="step(-1)">
              <span i-carbon-chevron-left />
            </button>
            <!-- a print keeps the camera number its feed had on the wall (PhotoGrid's CAM 02/51) -->
            <span class="at">{{ imageModel.dataset.photoIndex != null
              ? `CAM ${String(imageAt + 1).padStart(2, '0')}/${String(imageSet.length).padStart(2, '0')}`
              : `${imageAt + 1} / ${imageSet.length}` }}</span>
            <button class="x" aria-label="Next image" :disabled="imageAt >= imageSet.length - 1" @click.stop="step(1)">
              <span i-carbon-chevron-right />
            </button>
          </template>
          <button class="x" aria-label="Close">
            <span i-carbon-close />
          </button>
        </div>
        <img :src="imageModel.src" :alt="imageModel.alt" :class="imageModel.className" :style="imageShape">
      </figure>
    </div>
  </Transition>
</template>

<style scoped>
/* the image in a window of its own over the dimmed page; a click anywhere closes it */
.viewer {
  position: fixed;
  inset: 0;
  z-index: 500;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(5, 5, 5, 0.86);
  cursor: zoom-out;
}
.lb {
  margin: 0;
  max-width: 100%;
  box-shadow:
    var(--raise),
    3px 3px 0 var(--edge-k);
}
.lb .wbar {
  height: 28px;
  padding-right: 0;
}
.lb .ell {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lb .x {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  background: none;
  border: 0;
  color: var(--color-title-dim);
  cursor: pointer;
}
/* the ring inside the key: the bar clips anything outside it */
.lb .x:focus-visible {
  outline-offset: -4px;
  box-shadow: none;
}
.lb .x:disabled {
  opacity: 0.35;
  cursor: default;
}
.lb .at {
  padding: 0 4px;
  font: 400 11px/1 var(--font-mono);
  font-variant-numeric: tabular-nums;
  color: var(--color-title-dim);
  white-space: nowrap;
}
.lb img {
  display: block;
  max-width: calc(100vw - 50px);
  max-height: calc(100dvh - 78px);
  object-fit: contain;
  background: var(--desk);
}
/* its shape known: as wide as it is, the screen or the screen's height allow, and tall by its ratio (a phone's fixed
   window below still wins) */
.lb img:where([style*='--r']) {
  width: min(var(--w), calc(100vw - 50px), calc((100dvh - 78px) * var(--r)));
  aspect-ratio: var(--r);
}
/* a finger needs 44px, and the window keeps one size from image to image, so ‹ › stay under the finger */
@media (max-width: 720px), (pointer: coarse) {
  .lb .x {
    width: 44px;
    height: 44px;
  }
  .lb .wbar {
    height: 44px;
  }
  .lb img {
    width: calc(100vw - 50px);
    height: calc(100dvh - 96px);
    max-height: none;
  }
}
@media (max-width: 720px) {
  .viewer {
    padding: 8px;
  }
  .lb img {
    width: calc(100vw - 18px);
    max-width: calc(100vw - 18px);
    height: calc(100dvh - 70px);
  }
}
</style>
