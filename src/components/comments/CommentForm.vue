<script setup lang="ts">
import type { R42Comment } from '~/logics/remark42'
import { client, config, me, refreshMe } from '~/logics/comments-session'
import { RequestError } from '~/logics/remark42'

const { url, pid, editing, placeholder = '给 ADMIN 留一句…（支持 Markdown）', compact = false } = defineProps<{
  url: string
  /** The comment it answers */
  pid?: string
  /** The reader's own comment being rewritten */
  editing?: R42Comment
  placeholder?: string
  /** Under a row (a reply, an edit): only Cancel and Transmit */
  compact?: boolean
}>()
const emit = defineEmits<{ done: [], cancel: [], identify: [] }>()

const text = ref(editing?.orig ?? '')
const field = ref<HTMLTextAreaElement>()
const previewHtml = ref<string>()
const busy = ref(false)
const problem = ref('')
const max = computed(() => config.value?.max_comment_size ?? 2048)
// Remark42 takes no pictures from anonymous readers
const canAttach = computed(() => !!me.value && !me.value.id.startsWith('anonymous_'))

onMounted(() => compact && field.value?.focus())

function failed(error: unknown) {
  problem.value = error instanceof RequestError
    ? `TRANSMISSION FAILED · ${error.status}`
    : 'TRANSMISSION FAILED · NO SIGNAL'
}

async function togglePreview() {
  if (previewHtml.value !== undefined) {
    previewHtml.value = undefined
    return
  }
  try {
    previewHtml.value = await client.preview(text.value, url)
  }
  catch (error) {
    failed(error)
  }
}

async function attach(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file)
    return
  busy.value = true
  try {
    const src = await client.picture(file)
    text.value = `${text.value}${text.value && !text.value.endsWith('\n')
      ? '\n'
      : ''}![](${src})\n`
  }
  catch (error) {
    failed(error)
  }
  finally {
    busy.value = false
  }
}

async function transmit() {
  if (!text.value.trim() || busy.value)
    return
  // the draft stays in the box while the reader signs in
  if (!me.value) {
    emit('identify')
    return
  }
  busy.value = true
  problem.value = ''
  try {
    if (editing)
      await client.edit(editing.id, url, text.value)
    else
      await client.post({ text: text.value, url, pid })
    text.value = ''
    previewHtml.value = undefined
    emit('done')
  }
  catch (error) {
    failed(error)
  }
  finally {
    busy.value = false
  }
}

async function signOut() {
  await client.logout().catch(() => {})
  await refreshMe()
}
</script>

<template>
  <form class="cf" :class="{ compact }" @submit.prevent="transmit">
    <div v-if="previewHtml !== undefined" class="preview prose" v-html="previewHtml" />
    <textarea
      v-else
      ref="field"
      v-model="text"
      class="field"
      :rows="compact ? 2 : 3"
      :maxlength="max"
      :placeholder="placeholder"
      :aria-label="placeholder"
      @keydown.enter.meta.prevent="transmit"
      @keydown.enter.ctrl.prevent="transmit"
    />
    <div class="cbar">
      <span v-if="problem" class="lbl state">{{ problem }}</span>
      <!-- while a comment or a picture is on its way, the line says so instead of going quiet -->
      <span v-else-if="busy" class="lbl state" role="status"><i class="lamp on blink" />TRANSMITTING…</span>
      <span v-else-if="!compact && me" class="lbl state"><i class="lamp on" />IDENTIFIED · {{ me.name }}</span>
      <span v-else-if="!compact" class="lbl state"><i class="lamp" />LINE OPEN · NOT IDENTIFIED</span>
      <span v-else class="state" />
      <span v-if="text.length > max * 0.8" class="lbl">{{ text.length }}/{{ max }}</span>
      <label v-if="canAttach" class="btn sm ghost" :aria-disabled="busy">
        IMAGE
        <input type="file" accept="image/*" hidden :disabled="busy" @change="attach">
      </label>
      <button v-if="text.trim()" type="button" class="btn sm ghost" @click="togglePreview">
        {{ previewHtml !== undefined ? 'WRITE' : 'PREVIEW' }}
      </button>
      <button v-if="compact" type="button" class="btn sm ghost" @click="emit('cancel')">
        CANCEL
      </button>
      <button v-else-if="me" type="button" class="btn sm" @click="signOut">
        SIGN OUT
      </button>
      <button v-else type="button" class="btn sm" @click="emit('identify')">
        IDENTIFY
      </button>
      <button type="submit" class="btn sm primary" :disabled="busy || !text.trim()">
        {{ editing ? 'AMEND' : 'TRANSMIT' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.field {
  display: block;
  width: 100%;
  height: auto;
  min-height: 96px;
  padding: 10px 12px;
  font: 400 15px/24px var(--font-body);
  resize: vertical;
  border-radius: 0;
  outline: 0;
}
.compact .field {
  min-height: 56px;
  font-size: 14px;
}
.field::placeholder {
  color: var(--color-text-muted);
}
.preview {
  min-height: 96px;
  padding: 10px 12px;
  border: 1px dashed var(--edge-lo);
  overflow-wrap: anywhere;
}
:global(html.dark) .preview {
  border-color: var(--edge-k);
}
.cbar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.state {
  margin-right: auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lamp {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  vertical-align: 1px;
  background: var(--color-text-muted);
}
.lamp.on {
  background: var(--color-sel);
  box-shadow: 0 0 0 1px var(--mark-key);
}
.lamp.blink {
  animation: blink 1s steps(1) infinite;
}
@media (prefers-reduced-motion: reduce) {
  .lamp.blink {
    animation: none;
  }
}
.btn[disabled] {
  opacity: 0.5;
  cursor: default;
}
.cbar .ghost {
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
@media (max-width: 599px) {
  .cbar .btn {
    height: 36px;
  }
}
</style>
