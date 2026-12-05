import type { Ref } from 'vue'
import manifest from './show-manifest.json'

// Slots Yu can fill with files of their own (public/assets/show/README.md). The manifest is bundled, so an empty
// slot costs no request; a slot not listed falls back to what we draw and synthesise ourselves. It lives here, not
// beside the files: Vite won't bundle a JSON imported from public/
export type Slot = 'boot' | 'irrelevant' | 'samaritan' | 'grid' | 'bear' | 'blip' | 'ring'

const files = manifest as Partial<Record<Slot, string>>

export function showFile(slot: Slot) {
  const f = files[slot]
  return f
    ? `/assets/show/${f}`
    : undefined
}

/** The CRT's first boot ever on this browser: `card` up for 1.2 s, then `then` (the boot text); every later boot goes straight on */
export function firstBoot(card: Ref<boolean>, then: () => void) {
  if (localStorage.getItem('machine.booted'))
    return then()
  localStorage.setItem('machine.booted', '1')
  card.value = true
  setTimeout(() => {
    card.value = false
    then()
  }, 1200)
}

/** Any file present: the footer credits the show only then */
export const showFiles = Object.keys(files).length > 0
