<script setup lang="ts">
import type { R42Provider } from '~/logics/remark42'
import { client, config, me, refreshMe } from '~/logics/comments-session'

const open = defineModel<boolean>({ required: true })

type Way = R42Provider | 'telegram' | 'email' | 'anonymous'
const WAYS: { id: Way, key: string, name: string, note: string }[] = [
  {
    id: 'github',
    key: 'GH',
    name: 'GitHub',
    note: '弹窗',
  },
  {
    id: 'twitter',
    key: 'X',
    name: 'X',
    note: '弹窗',
  },
  {
    id: 'telegram',
    key: 'TG',
    name: 'Telegram',
    note: '2 步',
  },
  {
    id: 'email',
    key: '@',
    name: '邮箱',
    note: '2 步',
  },
  {
    id: 'anonymous',
    key: '~',
    name: '匿名',
    note: '起个名字',
  },
]
const ways = computed(() => {
  const on = config.value?.auth_providers
  return on
    ? WAYS.filter(w => on.includes(w.id))
    : WAYS
})

const dialog = ref<HTMLDialogElement>()
const way = ref<Way>()
const busy = ref(false)
const problem = ref('')
const name = ref('')
const address = ref('')
const code = ref('')
const telegram = ref<{ token: string, bot: string }>()
const mailed = ref(false)

watch(open, (value) => {
  if (value && !dialog.value?.open) {
    problem.value = ''
    dialog.value?.showModal()
  }
  else if (!value) {
    dialog.value?.close()
  }
}, { flush: 'post' })
onMounted(() => open.value && dialog.value?.showModal())

function choose(id: Way) {
  way.value = id
  problem.value = ''
  telegram.value = undefined
  mailed.value = false
  code.value = ''
  if (id === 'github' || id === 'twitter')
    popup(id)
}

async function done() {
  await refreshMe()
  if (me.value)
    open.value = false
  return !!me.value
}

async function step(run: () => Promise<unknown>, failure: string) {
  busy.value = true
  problem.value = ''
  try {
    await run()
  }
  catch {
    problem.value = failure
  }
  finally {
    busy.value = false
  }
}

// GitHub and X sign in on Remark42's own page in a popup, which closes itself when it is done
let watching: ReturnType<typeof setInterval> | undefined
function popup(provider: R42Provider) {
  const win = window.open(client.loginUrl(provider), 'remark42-login', 'width=600,height=720')
  if (!win) {
    problem.value = 'POPUP BLOCKED · 允许弹窗后再点一次'
    return
  }
  clearInterval(watching)
  watching = setInterval(async () => {
    if (!win.closed)
      return
    clearInterval(watching)
    if (!await done())
      problem.value = 'NOT IDENTIFIED · 窗口关了但没有登录'
  }, 500)
}
onBeforeUnmount(() => clearInterval(watching))

function startTelegram() {
  return step(async () => {
    telegram.value = await client.telegramStart()
  }, 'NO SIGNAL · 再试一次')
}
function checkTelegram() {
  return step(async () => {
    await client.telegramCheck(telegram.value!.token)
    await done()
  }, 'NOT YET · 在 Telegram 里点 Start 后再确认')
}

const nameOk = computed(() => [
  ...name.value.trim(),
].length >= 3 && [
  ...name.value.trim(),
].length <= 64)
function sendMail() {
  return step(async () => {
    await client.emailStart(address.value.trim(), name.value.trim())
    mailed.value = true
  }, 'NOT SENT · 检查地址和名字')
}
function confirmMail() {
  return step(async () => {
    await client.emailConfirm(code.value.trim())
    await done()
  }, 'CODE REJECTED · 检查邮件里的码')
}
function anonymous() {
  return step(async () => {
    await client.anonymousLogin(name.value.trim())
    await done()
  }, 'REJECTED · 名字只能用字母、数字、空格和下划线')
}
</script>

<template>
  <dialog ref="dialog" class="win si" aria-labelledby="si-title" @close="open = false" @click.self="open = false">
    <div class="wbar">
      <span id="si-title">IDENTIFY</span>
      <span class="meta">comments.pseudoyu.com</span>
      <button type="button" class="x" aria-label="Close" @click="open = false">
        ×
      </button>
    </div>
    <div class="pane">
      <p class="lbl">
        老账号登录后还是原来的身份
      </p>
      <ul class="ways" role="list">
        <li v-for="w in ways" :key="w.id">
          <button type="button" class="way" :class="{ on: way === w.id }" :aria-pressed="way === w.id" @click="choose(w.id)">
            <span class="key">{{ w.key }}</span>
            <span class="nm">{{ w.name }}</span>
            <span class="way-note">{{ w.note }}</span>
          </button>
        </li>
      </ul>

      <div v-if="way === 'github' || way === 'twitter'" class="step">
        <p class="hint">
          在弹出的窗口里登录，完成后它会自己关上
        </p>
        <button type="button" class="btn sm" @click="popup(way)">
          OPEN AGAIN
        </button>
      </div>

      <div v-else-if="way === 'telegram'" class="step">
        <template v-if="!telegram">
          <p class="hint">
            1 · 拿一个一次性的码，在 Telegram 里交给机器人
          </p>
          <button type="button" class="btn sm primary" :disabled="busy" @click="startTelegram">
            GET CODE
          </button>
        </template>
        <template v-else>
          <a class="btn sm" :href="`https://t.me/${telegram.bot}/?start=${telegram.token}`" target="_blank" rel="noopener">
            1 · OPEN TELEGRAM BOT ↗
          </a>
          <button type="button" class="btn sm primary" :disabled="busy" @click="checkTelegram">
            2 · 我点好了
          </button>
        </template>
      </div>

      <form v-else-if="way === 'email'" class="step" @submit.prevent="mailed ? confirmMail() : sendMail()">
        <template v-if="!mailed">
          <input v-model="name" class="field" autocomplete="nickname" placeholder="名字" aria-label="名字">
          <input v-model="address" class="field" type="email" autocomplete="email" placeholder="邮箱" aria-label="邮箱">
          <button type="submit" class="btn sm primary" :disabled="busy || !nameOk || !address.includes('@')">
            1 · SEND CODE
          </button>
        </template>
        <template v-else>
          <p class="hint">
            码发到了 {{ address }}
          </p>
          <input v-model="code" class="field" autocomplete="one-time-code" placeholder="邮件里的码" aria-label="邮件里的码">
          <button type="submit" class="btn sm primary" :disabled="busy || !code.trim()">
            2 · CONFIRM
          </button>
        </template>
      </form>

      <form v-else-if="way === 'anonymous'" class="step" @submit.prevent="anonymous">
        <input v-model="name" class="field" autocomplete="nickname" placeholder="名字（3 到 64 个字）" aria-label="名字" maxlength="64">
        <button type="submit" class="btn sm primary" :disabled="busy || !nameOk">
          IDENTIFY
        </button>
        <p class="hint">
          匿名身份跟着名字和网络走，换了网络可能认不出你
        </p>
      </form>

      <p v-if="problem" class="lbl problem" role="status">
        {{ problem }}
      </p>
    </div>
  </dialog>
</template>

<style scoped>
.si {
  /* a window of the page's (.win) is placed in the page; this one floats over it, centred */
  position: fixed;
  inset: 0;
  width: min(400px, calc(100vw - 32px));
  height: fit-content;
  max-width: none;
  padding: 0;
  margin: auto;
  color: var(--color-text);
  box-shadow:
    var(--raise),
    3px 3px 0 var(--win-drop);
}
.si::backdrop {
  background: rgb(0 0 0 / 0.35);
}
.wbar .meta {
  margin-left: auto;
}
.x {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  font: 600 14px/1 var(--font-mono);
  color: var(--color-title-text);
  cursor: pointer;
}
.pane {
  padding: 14px 16px 16px;
  display: grid;
  gap: 12px;
}
.ways {
  display: grid;
  gap: 2px;
}
.way {
  width: 100%;
  min-height: 36px;
  display: grid;
  grid-template-columns: 32px 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 0 10px;
  text-align: left;
  border: 1px solid transparent;
  cursor: pointer;
}
.way:hover {
  border-color: var(--edge-k);
}
.way.on {
  background: var(--color-sel);
  color: var(--color-on-sel);
  box-shadow: inset 0 0 0 1px var(--mark-key);
}
.way .key {
  font: 600 12px/1 var(--font-mono);
}
.way .nm {
  font: 400 14px/20px var(--font-body);
}
.way .way-note {
  font: 500 11px/1 var(--font-mono);
  letter-spacing: 0.04em;
  opacity: 0.7;
}
.step {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--groove-a);
}
.step .field {
  flex: 1 1 100%;
}
.hint {
  flex: 1 1 100%;
  font: 400 12px/18px var(--font-mono);
  color: var(--color-text-muted);
}
.problem {
  color: var(--color-text);
}
.btn[disabled] {
  opacity: 0.5;
  cursor: default;
}
/* a finger needs 44px: the close key and its strip grow together (as the image viewer's), and so does each way in */
@media (max-width: 720px), (pointer: coarse) {
  .wbar {
    height: 44px;
    padding-right: 0;
  }
  .x {
    width: 44px;
    height: 44px;
  }
  .way {
    min-height: 44px;
  }
}
</style>
