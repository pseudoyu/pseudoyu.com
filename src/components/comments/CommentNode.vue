<script setup lang="ts">
import type { Row } from '~/logics/comments-thread'
import { ADMIN_IDS, client, config, isAdmin, me } from '~/logics/comments-session'
import { failure, initials, pad, provider, stamp, voteRefusal } from '~/logics/comments-thread'
import CommentForm from './CommentForm.vue'

const { row, url, target = false, open = null } = defineProps<{
  row: Row
  url: string
  /** The record the address points to (#remark42__comment-<id>) */
  target?: boolean
  /** The form open under this row, if any: one at a time, for the whole log */
  open?: 'reply' | 'edit' | null
}>()
const emit = defineEmits<{
  open: [kind: 'reply' | 'edit' | null]
  /** Something changed on the server: the log reads the thread again */
  changed: []
  identify: []
}>()

const c = computed(() => row.comment)
const admin = computed(() => ADMIN_IDS.has(c.value.user.id))
const mine = computed(() => !!me.value && me.value.id === c.value.user.id)
// Remark42 lets an author change a comment for edit_duration seconds after writing it
// every 15 s: useNow's own clock is a frame loop, and it takes no `interval`
const now = useNow({
  scheduler: cb => useIntervalFn(cb, 15_000),
})
const editable = computed(() => mine.value && !c.value.delete
  && +now.value - +new Date(c.value.time) < (config.value?.edit_duration ?? 300) * 1000)

const score = ref(c.value.score)
const myVote = ref(c.value.vote ?? 0)
watch(c, (value) => {
  score.value = value.score
  myVote.value = value.vote ?? 0
})
const scoreText = computed(() => `${score.value > 0
  ? '+'
  : score.value < 0
    ? '−'
    : '±'}${pad(Math.abs(score.value))}`)

// why the vote buttons are off for this reader, if they are
const refusal = computed(() => voteRefusal(me.value?.id, c.value.user.id, config.value?.anon_vote ?? false))

// what went wrong with the last action on this row, for a few seconds
const problem = ref<string>()
let forget: ReturnType<typeof setTimeout> | undefined
function report(action: string, error: unknown) {
  problem.value = failure(action, error)
  clearTimeout(forget)
  forget = setTimeout(() => problem.value = undefined, 6000)
}

async function vote(direction: 1 | -1) {
  if (!me.value) {
    emit('identify')
    return
  }
  try {
    const result = await client.vote(c.value.id, url, direction)
    score.value = result.score
    myVote.value = Math.max(-1, Math.min(1, myVote.value + direction))
  }
  catch (error) {
    report('VOTE', error)
  }
}

const copied = ref(false)
async function link() {
  const anchor = `#remark42__comment-${c.value.id}`
  history.replaceState(history.state, '', anchor)
  try {
    await navigator.clipboard.writeText(location.href)
    copied.value = true
    setTimeout(() => copied.value = false, 1500)
  }
  catch {}
}

// a destructive action takes a second click on the same button within a few seconds
const armed = ref<string>()
let disarm: ReturnType<typeof setTimeout> | undefined
async function act(action: string, run: () => Promise<unknown>, key?: string) {
  if (key && armed.value !== key) {
    armed.value = key
    clearTimeout(disarm)
    disarm = setTimeout(() => armed.value = undefined, 4000)
    return
  }
  armed.value = undefined
  try {
    await run()
  }
  catch (error) {
    report(action, error)
  }
  finally {
    emit('changed')
  }
}
function remove() {
  return act('DELETE', () => mine.value
    ? client.remove(c.value.id, url)
    : client.admin.remove(c.value.id, url), 'delete')
}
const pin = () => act(c.value.pin ? 'UNPIN' : 'PIN', () => client.admin.pin(c.value.id, url, !c.value.pin))
const blocking = ref(false)
function block(ttl?: string) {
  return act('BLOCK', () => client.admin.block(c.value.user.id, true, ttl), `block-${ttl ?? 'good'}`)
}
function sure(key: string, label: string) {
  return armed.value === key
    ? 'SURE?'
    : label
}
</script>

<template>
  <article
    :id="`remark42__comment-${c.id}`"
    class="rr"
    :class="{ target, deep: row.depth > 0 }"
    :style="{ '--d': row.depth }"
  >
    <i v-if="row.depth" class="rule" />
    <span class="idb" :class="{ y: admin, cmk: target }" aria-hidden="true">
      <span class="face">
        <template v-if="admin">&gt;#</template>
        <img v-else-if="c.user.picture && !c.delete" :src="c.user.picture" alt="" loading="lazy" referrerpolicy="no-referrer">
        <template v-else>{{ c.delete ? '' : initials(c.user.name) }}</template>
      </span>
    </span>
    <div class="rr-body">
      <div class="slug">
        <span class="n">R-{{ pad(row.n) }}</span>
        <template v-if="!c.delete">
          <span class="who">{{ c.user.name }}</span>
          <span v-if="admin" class="tag">ADMIN</span>
          <span v-else class="tag quiet">{{ provider(c.user.id) }}</span>
        </template>
        <span v-if="row.parent" class="re">↳ R-{{ pad(row.parent.n) }}<template v-if="row.capped && row.parent.name"> {{ row.parent.name }}</template></span>
        <span v-if="c.pin" class="re">PINNED</span>
        <span v-if="c.edit" class="re" :title="stamp(c.edit.time)">EDITED</span>
        <time :datetime="c.time">{{ stamp(c.time) }}</time>
      </div>
      <p v-if="c.delete" class="txt gone">
        RECORD DELETED
      </p>
      <!-- Remark42 renders the Markdown and cleans the HTML (bluemonday) before it stores it -->
      <div v-else class="txt" v-html="c.text" />
      <div v-if="!c.delete" class="rr-acts">
        <button type="button" class="btn sm ghost" @click="emit('open', open === 'reply' ? null : 'reply')">
          REPLY
        </button>
        <span class="vote">
          <button type="button" class="btn sm ghost" :class="{ on: myVote > 0 }" :disabled="!!refusal" :title="refusal" aria-label="Vote up" @click="vote(1)">▲</button>
          <span class="score" :aria-label="`Score ${score}`">{{ scoreText }}</span>
          <button type="button" class="btn sm ghost" :class="{ on: myVote < 0 }" :disabled="!!refusal" :title="refusal" aria-label="Vote down" @click="vote(-1)">▼</button>
        </span>
        <button type="button" class="btn sm ghost" @click="link">
          {{ copied ? 'COPIED' : 'LINK' }}
        </button>
        <button v-if="editable" type="button" class="btn sm ghost" @click="emit('open', open === 'edit' ? null : 'edit')">
          EDIT
        </button>
        <button v-if="editable || isAdmin" type="button" class="btn sm ghost" @click="remove">
          {{ sure('delete', 'DELETE') }}
        </button>
        <template v-if="isAdmin">
          <button type="button" class="btn sm ghost" @click="pin">
            {{ c.pin ? 'UNPIN' : 'PIN' }}
          </button>
          <button v-if="!admin" type="button" class="btn sm ghost" :aria-expanded="blocking" @click="blocking = !blocking">
            BLOCK ▾
          </button>
          <template v-if="blocking">
            <button type="button" class="btn sm" @click="block('1440m')">
              {{ sure('block-1440m', '1 DAY') }}
            </button>
            <button type="button" class="btn sm" @click="block('10080m')">
              {{ sure('block-10080m', '1 WEEK') }}
            </button>
            <button type="button" class="btn sm" @click="block()">
              {{ sure('block-good', 'FOR GOOD') }}
            </button>
          </template>
        </template>
      </div>
      <p v-if="problem" class="rr-err" role="status">
        {{ problem }}
      </p>
      <CommentForm
        v-if="open"
        class="inline"
        compact
        :url="url"
        :pid="open === 'reply' ? c.id : undefined"
        :editing="open === 'edit' ? c : undefined"
        :placeholder="open === 'reply' ? `回复 ${c.user.name}…` : undefined"
        @done="emit('open', null); emit('changed')"
        @cancel="emit('open', null)"
        @identify="emit('identify')"
      />
    </div>
  </article>
</template>

<style scoped>
.rr {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: 12px;
  padding: 14px 16px 10px calc(16px + var(--d) * 28px);
  position: relative;
  scroll-margin-top: 80px;
}
.rr + .rr {
  border-top: 1px solid var(--color-fill);
}
:global(html.dark) .rr + .rr {
  border-top-color: #1f1f1e;
}
/* a reply hangs off the rule down from its parent's box */
.rr.deep {
  border-top: 0 !important;
  padding-top: 6px;
}
.rule {
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(16px + 17px + (var(--d) - 1) * 28px);
  width: 1px;
  background: var(--edge-lo);
}
:global(html.dark) .rule {
  background: var(--edge-hi);
}
.rr.target {
  background: color-mix(in oklab, var(--color-mark) 45%, var(--color-surface));
}
:global(html.dark) .rr.target {
  background: #1d1b0c;
}
.rr.target .idb.cmk::after {
  inset: -7px;
}
.slug {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-height: 20px;
}
.slug .n,
.slug .re,
.slug time {
  font: 500 11px/16px var(--font-mono);
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
}
.slug time {
  margin-left: auto;
}
.slug .who {
  font: 600 14px/20px var(--font-body);
  overflow-wrap: anywhere;
}
:global(html.dark) .slug .tag.quiet {
  box-shadow: inset 0 0 0 1px var(--edge-hi);
}
.txt {
  margin-top: 4px;
  color: var(--color-text);
  overflow-wrap: anywhere;
  text-wrap: pretty;
}
.txt :deep(p + p) {
  margin-top: 8px;
}
.txt :deep(a) {
  color: var(--color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.txt :deep(img) {
  max-width: 100%;
  max-height: 480px;
}
.txt :deep(pre),
.txt :deep(code) {
  font-family: var(--font-mono);
  font-size: 13px;
}
.txt :deep(pre) {
  overflow-x: auto;
  padding: 8px 10px;
  background: var(--color-surface-2);
}
.txt :deep(blockquote) {
  padding-left: 10px;
  border-left: 2px solid var(--edge-k);
  color: var(--color-text-secondary);
}
.gone {
  font: 500 11px/20px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
.rr-acts {
  display: flex;
  align-items: center;
  gap: 2px;
  margin: 6px 0 0 -8px;
  flex-wrap: wrap;
}
.rr-acts .btn {
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
.rr-acts .btn.on {
  color: var(--color-text);
  font-weight: 700;
}
.rr-acts .btn[disabled] {
  opacity: 0.4;
  cursor: default;
}
.rr-err {
  margin-top: 4px;
  font: 600 10px/14px var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-danger);
}
.vote {
  display: inline-flex;
  align-items: center;
}
.vote .btn {
  padding: 0 6px;
}
.score {
  font: 500 11px/1 var(--font-mono);
  font-variant-numeric: tabular-nums;
  color: var(--color-text-muted);
}
.inline {
  margin-top: 8px;
}
@media (max-width: 599px) {
  .rr {
    grid-template-columns: 32px minmax(0, 1fr);
    gap: 10px;
    padding: 12px 12px 4px calc(12px + var(--d) * 16px);
  }
  .rule {
    left: calc(12px + 15px + (var(--d) - 1) * 16px);
  }
  .rr .idb {
    --s: 32px;
  }
  .slug time {
    flex-basis: 100%;
    margin-left: 0;
    order: 5;
  }
  .rr-acts .btn {
    height: 44px;
  }
}
</style>
