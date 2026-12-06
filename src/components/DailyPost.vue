<script setup lang="ts">
import type { DailyPost } from '../../api/daily/_shared'
import { useHead } from '@unhead/vue'
import { jst } from '~/logics/jst'
import { openIntercept } from '~/logics/seen'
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

// opened before in this browser: the band says when, the Machine knowing a returning visitor. Once per opening
const returning = ref('')
watch(() => data.value?.id, (id) => {
  if (!id)
    return
  const before = openIntercept(id)
  const t = before && jst(before)
  returning.value = t
    ? `RETURNING · LAST SEEN ${t.slice(0, 10)} ${t.slice(11, 16)} JST`
    : ''
})

// named by its number, as the head of the page is
useHead({
  title: () => `Intercept #${route.params.id} - pseudoyu`,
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
        <span class="lbl">INTERCEPTING…</span>
      </div>
    </div>
    <template v-else>
      <div class="tbl">
        <div class="tr band">
          <span>{{ sent }}</span><span v-if="returning" class="ret">{{ returning }}</span>
        </div>
        <DailyEntry :post="data" />
      </div>
      <p class="acts">
        <a class="btn" :href="`https://t.me/${CHANNEL}/${data.id}`" target="_blank" rel="noopener">View on Telegram</a>
        <RouterLink class="btn" to="/daily">
          All of daily
        </RouterLink>
      </p>
      <!-- the comments live under the post on Telegram; its widget is an iframe in Telegram's own blue, so a link instead -->
      <p class="comments">
        <a class="a" :href="`https://t.me/${CHANNEL}/${data.id}?comment=1`" target="_blank" rel="noopener">Comments on Telegram</a>
      </p>
    </template>
  </section>
</template>

<style scoped>
.tr.band {
  grid-template-columns: minmax(0, 1fr) auto;
}
.ret {
  color: var(--color-text-secondary);
}
@media (max-width: 720px) {
  .tr.band {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding-top: 3px;
    padding-bottom: 3px;
  }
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
  margin-top: 20px;
}
@media (pointer: coarse) {
  .comments .a {
    display: inline-block;
    padding: 12px 0;
  }
}
</style>
