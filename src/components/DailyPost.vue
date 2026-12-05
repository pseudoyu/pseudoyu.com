<script setup lang="ts">
import type { DailyPost } from '../../api/daily/_shared'
import { useHead } from '@unhead/vue'
import { isDark } from '~/logics'
import { jst } from '~/logics/jst'
import { CHANNEL } from '../../api/daily/_shared'

const route = useRoute('/daily/[id]')

const { data, error, statusCode, isFetching, execute } = useFetch(() => `/api/daily?id=${route.params.id}`, {
  immediate: false,
  refetch: true,
  // Navigating mid-load aborts the old request, which VueUse would otherwise report as an error
  onFetchError: ctx => ctx.error?.name === 'AbortError'
    ? { error: null }
    : ctx,
}).json<DailyPost>()
onMounted(execute)

const missing = computed(() => statusCode.value === 400 || statusCode.value === 404)
// The day column only shows the day, so the whole time it was sent goes above the post, in Tokyo
const sent = computed(() => {
  const t = data.value && jst(data.value.datetime)
  return t
    ? `${t.slice(0, 10)} ${t.slice(11, 16)} JST`
    : ''
})

// Telegram's discussion widget replaces this script with the comments iframe; rebuilt on theme change
const comments = ref<HTMLElement>()
watch([data, comments, isDark], () => {
  if (!data.value || !comments.value)
    return
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://telegram.org/js/telegram-widget.js?22'
  script.dataset.telegramDiscussion = `${CHANNEL}/${data.value.id}`
  script.dataset.commentsLimit = '50'
  script.dataset.colorful = '1'
  if (isDark.value)
    script.dataset.dark = '1'
  comments.value.replaceChildren(script)
})

useHead({
  title: () => data.value?.title
    ? `${data.value.title} - Daily - pseudoyu`
    : 'Daily - pseudoyu',
})
</script>

<template>
  <section class="sect">
    <div v-if="missing" class="tbl">
      <div class="tr state">
        <span class="sec">This post isn't on the channel.</span>
        <RouterLink class="btn" to="/daily">
          Back to daily
        </RouterLink>
      </div>
    </div>
    <div v-else-if="error" class="tbl">
      <div class="tr state">
        <span class="sec">Couldn't load this post from Telegram.</span>
        <button class="btn" @click="execute()">
          Try again
        </button>
      </div>
    </div>
    <div v-else-if="!data || isFetching" class="tbl">
      <div class="tr state">
        <span class="lbl">Loading…</span>
      </div>
    </div>
    <template v-else>
      <div class="tbl">
        <div class="tr band">
          <span>{{ sent }}</span>
        </div>
        <DailyEntry :post="data" />
      </div>
      <p class="acts">
        <a class="btn" :href="`https://t.me/${CHANNEL}/${data.id}`" target="_blank" rel="noopener">View on Telegram</a>
        <RouterLink class="btn" to="/daily">
          All of daily
        </RouterLink>
      </p>
      <div class="group comments">
        <h3>Comments · Telegram</h3>
        <div ref="comments" />
      </div>
    </template>
  </section>
</template>

<style scoped>
.tr.band {
  grid-template-columns: minmax(0, 1fr);
}
.tr.state {
  grid-template-columns: minmax(0, 1fr) auto;
  min-height: 44px;
}
.acts {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.comments {
  margin-top: 36px;
  max-width: 704px;
  padding-top: 24px;
}
</style>
