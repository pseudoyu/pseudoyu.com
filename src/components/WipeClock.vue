<script setup lang="ts">
import { hms, untilWipe } from '~/logics/backup'
import { notice } from '~/logics/machine'

// The time left until tonight's compression at 00:00 in Tokyo, for the footer: minutes, then seconds in the last one,
// when the terminal warns too (EggsLayer). It ticks on the whole second, so it turns over with the status line's
// clock. At the stroke it says NOW until the wipe is over: MachineLayer says COMPRESSED once the rebuild's 1.618 s
// blank has passed (12 s at most, should nothing say so)
const left = ref(untilWipe())
const at = ref(0)
let t: ReturnType<typeof setTimeout> | undefined
function tick() {
  const ms = untilWipe()
  if (ms > left.value)
    at.value = Date.now()
  left.value = ms
  t = setTimeout(tick, 1005 - Date.now() % 1000)
}
onMounted(tick)
onUnmounted(() => clearTimeout(t))
watch(() => notice.value?.text, (s) => {
  if (at.value && s?.startsWith('COMPRESSED'))
    at.value = 0
})
const text = computed(() => at.value && Date.now() - at.value < 12e3 && left.value
  ? 'NOW'
  : left.value <= 60e3
    ? hms(left.value)
    : hms(left.value).slice(0, 5))
</script>

<template>
  <time :datetime="`PT${Math.ceil(left / 1000)}S`">{{ text }}</time>
</template>
