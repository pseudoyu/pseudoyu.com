<script setup lang="ts">
import type { R42Sort, R42Thread } from '~/logics/remark42'
import { client, countOf, forgetCount, isAdmin, me, startSession } from '~/logics/comments-session'
import { flatten, pad, stamp, subjects } from '~/logics/comments-thread'
import { HOST, SITE } from '~/logics/remark42'
import CommentForm from './CommentForm.vue'
import CommentNode from './CommentNode.vue'
import SignIn from './SignIn.vue'

const { url, slug } = defineProps<{
  /** The thread's address (threadUrl) */
  url: string
  /** What the prompt tails: the post's last path segment */
  slug: string
}>()

const ANCHOR = /^#remark42__comment-(.+)$/
const SORTS: { id: R42Sort, label: string }[] = [
  { id: '+time', label: 'OLDEST' },
  { id: '-time', label: 'NEWEST' },
  { id: '-score', label: 'TOP' },
]

const root = ref<HTMLElement>()
const thread = shallowRef<R42Thread>()
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const sort = ref<R42Sort>('+time')
const reserved = ref(0)
const targetId = ref<string>()
const open = ref<{ id: string, kind: 'reply' | 'edit' }>()
const signingIn = ref(false)

const rows = computed(() => thread.value
  ? flatten(thread.value.comments)
  : [])
const pinned = computed(() => rows.value.filter(r => r.comment.pin && !r.comment.delete))
const shown = computed(() => rows.value.filter(r => !r.comment.delete).length)
const last = computed(() => thread.value?.info.last_time)
const readOnly = computed(() => !!thread.value?.info.read_only)
// the old embed's own page: still there when this log can't reach Remark42
const fallback = computed(() => `${HOST}/web/iframe.html?${new URLSearchParams({ site_id: SITE, url })}`)

let asked = 0
async function load(scroll = false) {
  const ask = ++asked
  if (!thread.value)
    status.value = 'loading'
  try {
    const result = await client.find(url, sort.value)
    if (ask !== asked)
      return
    thread.value = result
    status.value = 'ready'
    if (scroll)
      showTarget()
  }
  catch {
    if (ask === asked)
      status.value = 'error'
  }
}

function readTarget() {
  targetId.value = ANCHOR.exec(decodeURIComponent(location.hash))?.[1]
}
async function showTarget() {
  await nextTick()
  if (targetId.value)
    document.getElementById(`remark42__comment-${targetId.value}`)?.scrollIntoView({ block: 'center' })
}

async function changed() {
  forgetCount(url)
  await load()
}

function reset() {
  asked++
  thread.value = undefined
  status.value = 'idle'
  open.value = undefined
  reserved.value = 0
  readTarget()
  countOf(url).then(n => reserved.value = n, () => {})
}

// nothing is asked of Remark42 until the log is close to the screen, unless the address points into it
const near = ref(false)
useIntersectionObserver(root, ([entry]) => {
  if (entry?.isIntersecting)
    near.value = true
}, { rootMargin: '600px 0px' })
watch(near, value => value && status.value === 'idle' && load(true))

onMounted(() => {
  startSession()
  reset()
  if (targetId.value)
    load(true)
})
useEventListener('hashchange', () => {
  readTarget()
  if (status.value === 'ready')
    showTarget()
  else if (targetId.value && status.value === 'idle')
    load(true)
})
watch(() => url, () => {
  reset()
  if (targetId.value || near.value)
    load(true)
})
watch(sort, () => load())

function toggle(id: string, kind: 'reply' | 'edit' | null) {
  open.value = kind
    ? { id, kind }
    : undefined
}
async function toggleReadOnly() {
  await client.admin.readOnly(url, !readOnly.value).catch(() => {})
  await load()
}
</script>

<template>
  <section ref="root" class="mc" aria-labelledby="mc-title">
    <header class="mc-hd">
      <h3 id="mc-title" class="cmdline">
        <span class="p" aria-hidden="true">&gt;#</span>
        <span>tail comments</span>
        <span class="arg">{{ slug }}</span>
      </h3>
      <div class="mc-hd-r">
        <span v-if="thread" class="lbl">{{ pad(shown) }} RECORDS · {{ pad(subjects(rows)) }} SUBJECTS</span>
        <div class="seg" role="group" aria-label="Order">
          <button
            v-for="s in SORTS"
            :key="s.id"
            type="button"
            :class="{ on: sort === s.id }"
            :aria-pressed="sort === s.id"
            @click="sort = s.id"
          >
            {{ s.label }}
          </button>
        </div>
      </div>
    </header>

    <div v-if="me?.block" class="closed denied">
      ACCESS DENIED · 这个账号不能再留言
    </div>
    <div v-else-if="readOnly" class="closed">
      LINE CLOSED · 这篇已经停止接收新评论
    </div>
    <CommentForm v-else class="compose" :url="url" @done="changed" @identify="signingIn = true" />
    <div v-if="isAdmin && thread" class="admin">
      <button type="button" class="btn sm ghost" @click="toggleReadOnly">
        {{ readOnly ? 'REOPEN POST' : 'READ-ONLY POST' }}
      </button>
    </div>

    <div class="sunken log" :aria-busy="status === 'loading'">
      <div class="mc-band">
        <span>INTERCEPT LOG</span>
        <span v-if="last">LAST {{ stamp(last) }}</span>
      </div>

      <template v-if="status === 'ready'">
        <div v-if="pinned.length" class="pinned">
          <span class="lbl">PINNED</span>
          <a v-for="r in pinned" :key="r.comment.id" class="pin" :href="`#remark42__comment-${r.comment.id}`">
            R-{{ pad(r.n) }} · {{ r.comment.user.name }}
          </a>
        </div>
        <p v-if="!rows.length" class="empty">
          <b>NO RECORDS</b>
          <span>这条线还没人用过 第一句留给你</span>
        </p>
        <CommentNode
          v-for="r in rows"
          :key="r.comment.id"
          :row="r"
          :url="url"
          :target="r.comment.id === targetId"
          :open="open?.id === r.comment.id ? open.kind : null"
          @open="kind => toggle(r.comment.id, kind)"
          @changed="changed"
          @identify="signingIn = true"
        />
      </template>

      <div v-else-if="status === 'error'" class="lost" role="status">
        <b>LINK LOST</b>
        <span class="lbl">NO SIGNAL</span>
        <p>评论服务这会儿没回应 文章不受影响</p>
        <div class="row">
          <button type="button" class="btn sm" @click="load(true)">
            RETRY
          </button>
          <a class="a" :href="fallback" target="_blank" rel="noopener">在 comments.pseudoyu.com 看 ↗</a>
        </div>
      </div>

      <!-- before the thread arrives: as tall as its records will be, so nothing below moves when they do -->
      <div v-else class="skel" :style="{ minHeight: `${Math.min(Math.max(reserved, 1), 30) * 92}px` }">
        <span class="lbl">INTERCEPTING…</span>
      </div>
    </div>

    <div v-if="status === 'ready'" class="mc-foot">
      <span>END OF LOG · {{ pad(shown) }}/{{ pad(thread?.info.count ?? shown) }}</span>
    </div>

    <SignIn v-if="signingIn" v-model="signingIn" />
  </section>
</template>

<style scoped>
.mc {
  max-width: 704px;
  padding-top: 24px;
}
.mc-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.mc-hd-r {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
}
.mc-hd-r .lbl {
  white-space: nowrap;
}
.cmdline {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
  white-space: nowrap;
  font: 500 13px/20px var(--font-mono);
}
.cmdline .p {
  font-weight: 600;
  padding: 0 4px;
  background: var(--color-sel);
  color: var(--color-on-sel);
  box-shadow: inset 0 0 0 1px var(--mark-key);
}
.cmdline .arg {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--color-text-muted);
}
.seg > button {
  height: var(--ctl-h-sm);
  padding: 0 10px;
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
}
.compose {
  margin-bottom: 20px;
}
.closed {
  margin-bottom: 20px;
  padding: 12px 14px;
  border: 1px dashed var(--edge-k);
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
/* the one red on the page: this reader is the threat */
.closed.denied {
  border: 1px solid var(--color-danger);
  color: var(--color-danger);
}
.admin {
  display: flex;
  justify-content: flex-end;
  margin: -12px 0 8px;
}
.admin .btn {
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
.log {
  padding: 1px;
}
.mc-band {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 16px;
  background: var(--color-surface-2);
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  border-bottom: 1px solid var(--groove-a);
}
.pinned {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  padding: 8px 16px;
  border-bottom: 1px solid var(--color-fill);
}
.pin {
  font: 500 12px/16px var(--font-mono);
  color: var(--color-link);
}
.empty,
.lost,
.skel {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 6px;
  padding: 40px 16px;
  text-align: center;
}
.empty b,
.lost b {
  font: 600 13px/20px var(--font-mono);
  letter-spacing: 0.12em;
}
.empty span,
.lost p {
  color: var(--color-text-secondary);
}
.lost .row {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 6px;
}
/* the label on a line of its own above the rows, so no bar runs through it */
.skel {
  align-content: start;
  justify-items: start;
  padding-top: 12px;
  background: repeating-linear-gradient(
    180deg,
    transparent 0 14px,
    var(--color-fill) 14px 30px,
    transparent 30px 40px,
    var(--color-fill) 40px 52px,
    transparent 52px 92px
  );
  background-position: 64px 36px;
  background-size: calc(100% - 80px) calc(100% - 36px);
  background-repeat: no-repeat;
}
.mc-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
@media (max-width: 599px) {
  .mc-hd-r {
    width: 100%;
    justify-content: space-between;
  }
  .seg > button {
    height: 32px;
  }
}
</style>
