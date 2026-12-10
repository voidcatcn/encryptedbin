<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { StoredPaste } from '@shared/types'
import {
  ArrowLeft,
  Check,
  Clipboard,
  Clock3,
  Copy,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from '@lucide/vue'
import { api, ApiClientError } from '@/lib/api'
import { decryptPasteWithKey, decryptPasteWithPassword } from '@/lib/crypto'
import { formatDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const props = defineProps<{
  id: string
  initialPassword: string
  publicKey: string
}>()

const emit = defineEmits<{
  back: []
  create: []
}>()

const loading = ref(true)
const decrypting = ref(false)
const paste = ref<StoredPaste | null>(null)
const content = ref('')
const password = ref('')
const error = ref('')
const unlockError = ref('')
const copied = ref(false)


const isUnlocked = computed(() => Boolean(content.value))
const needsPassword = computed(() => Boolean(paste.value?.hasPassword) && !isUnlocked.value)
const expiresText = computed(() => {
  if (!paste.value) return ''
  return paste.value.expiresAt > 0 ? `${formatDate(paste.value.expiresAt)} 过期` : '永不过期'
})

onMounted(load)

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    paste.value = await api.getPaste(props.id)
    if (props.publicKey) {
      await unlockWithPublicKey()
    } else if (props.initialPassword && paste.value.hasPassword) {
      password.value = props.initialPassword
      await unlockWithPassword()
    } else if (!paste.value.hasPassword) {
      unlockError.value = '此链接不包含密码或本地密钥。请使用密码输入入口，或完整的 DEK 直接分享链接。'
    }
  } catch (cause) {
    error.value = cause instanceof ApiClientError ? cause.message : '读取剪贴板失败'
  } finally {
    loading.value = false
  }
}

async function unlockWithPublicKey(): Promise<void> {
  if (!paste.value || !props.publicKey) return
  decrypting.value = true
  unlockError.value = ''
  try {
    content.value = await decryptPasteWithKey(paste.value, props.publicKey)
  } catch {
    unlockError.value = '链接密钥无效，或密文已损坏。'
  } finally {
    decrypting.value = false
  }
}

async function unlockWithPassword(): Promise<void> {
  if (!paste.value || !password.value) {
    unlockError.value = '请输入剪贴板密码'
    return
  }
  decrypting.value = true
  unlockError.value = ''
  try {
    content.value = await decryptPasteWithPassword(paste.value, password.value)
    password.value = ''
    removePasswordFromAddressBar()
  } catch {
    unlockError.value = '密码不正确，或剪贴板已损坏。'
  } finally {
    decrypting.value = false
  }
}

function removePasswordFromAddressBar(): void {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('password')) return
  url.searchParams.delete('password')
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

async function copyContent(): Promise<void> {
  try {
    await navigator.clipboard.writeText(content.value)
  } catch {
    const area = document.createElement('textarea')
    area.value = content.value
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
  copied.value = true
  window.setTimeout(() => { copied.value = false }, 1800)
}
</script>

<template>
  <main class="relative min-h-[calc(100dvh-4rem)] overflow-hidden">
    <div class="grid-paper pointer-events-none absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
    <div class="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[620px] -translate-x-1/2 rounded-full bg-accent/[0.045] blur-[120px]" />

    <div class="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-10 lg:py-16">
      <button
        type="button"
        class="mb-8 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
        @click="emit('back')"
      >
        <ArrowLeft class="size-3.5" />
        返回首页
      </button>

      <div v-if="loading" class="grid min-h-[420px] place-items-center border border-border bg-card">
        <div class="text-center">
          <LoaderCircle class="mx-auto size-6 animate-spin text-accent" />
          <p class="mt-4 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Fetching ciphertext</p>
        </div>
      </div>

      <div v-else-if="error" class="border border-border bg-card p-8 text-center sm:p-14">
        <ShieldAlert class="mx-auto size-8 text-destructive" />
        <h1 class="display-serif mt-5 text-4xl font-semibold tracking-[-0.05em]">无法打开剪贴板</h1>
        <p class="mt-3 text-sm leading-7 text-muted-foreground">{{ error }}</p>
        <Button class="mt-7 bg-accent text-accent-foreground hover:bg-accent/90" @click="emit('back')">返回首页</Button>
      </div>

      <template v-else-if="paste">
        <div class="mb-6 flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          <span class="inline-flex items-center gap-2">
            <span class="size-1.5 rounded-full bg-accent" />
            {{ isUnlocked ? 'decrypted locally' : 'ciphertext received' }}
          </span>
          <span class="inline-flex items-center gap-2"><Clock3 class="size-3" /> {{ expiresText }}</span>
        </div>

        <section class="overflow-hidden border border-border bg-card shadow-[0_24px_65px_rgba(71,57,38,0.1)]">
          <div class="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
            <div class="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <component :is="isUnlocked ? Unlock : LockKeyhole" class="size-3.5 text-accent" />
              {{ isUnlocked ? 'plaintext / local view' : 'ciphertext / locked' }}
            </div>
            <span class="text-[9px] uppercase tracking-wider text-muted-foreground">{{ paste.id }}</span>
          </div>

          <div v-if="isUnlocked" class="p-4 sm:p-6">
            <div class="mb-4 flex items-center justify-between gap-3">
              <div class="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-accent">
                <ShieldCheck class="size-3.5" />
                AES-256-GCM authenticated
              </div>
              <Button variant="outline" size="sm" class="border-border bg-transparent" @click="copyContent">
                <Check v-if="copied" />
                <Copy v-else />
                {{ copied ? '已复制' : '复制' }}
              </Button>
            </div>
            <pre class="paper-lines min-h-[320px] whitespace-pre-wrap break-words border border-border bg-background/65 p-6 font-sans text-sm leading-8 text-foreground">{{ content }}</pre>
          </div>

          <div v-else class="p-6 sm:p-10">
            <div class="mx-auto max-w-md">
              <div class="mx-auto grid size-12 place-items-center border border-accent/30 bg-accent/[0.05] text-accent">
                <KeyRound class="size-5" />
              </div>
              <h1 class="display-serif mt-6 text-center text-4xl font-semibold tracking-[-0.05em]">
                {{ needsPassword ? '需要剪贴板密码' : '缺少本地解密密钥' }}
              </h1>
              <p class="mt-3 text-center text-sm leading-7 text-muted-foreground">
                <template v-if="needsPassword">
                  服务端只保存被密码包装的密钥。解密在浏览器内完成，密码不会提交给 Worker。
                </template>
                <template v-else>
                  若使用 DEK 直接分享，请保留完整链接中的 <code>#k=</code> 片段；否则请使用创建时生成的无密码链接并输入密码。
                </template>
              </p>

              <form v-if="needsPassword" class="mt-7 space-y-3" @submit.prevent="unlockWithPassword">
                <Label for="paste-password" class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Paste password
                </Label>
                <Input
                  id="paste-password"
                  v-model="password"
                  type="password"
                  autocomplete="off"
                  placeholder="输入创建时设置的密码"
                  class="h-11 bg-background/80"
                />
                <Button type="submit" class="h-10 w-full bg-accent text-accent-foreground hover:bg-accent/90" :disabled="decrypting">
                  <LoaderCircle v-if="decrypting" class="animate-spin" />
                  <Unlock v-else />
                  在本地解锁
                </Button>
              </form>

              <div v-if="unlockError" class="mt-4 border border-destructive/25 bg-destructive/[0.05] p-3 text-center text-xs leading-5 text-destructive">
                {{ unlockError }}
              </div>
            </div>
          </div>
        </section>

        <div class="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button class="h-10 flex-1 bg-accent text-accent-foreground hover:bg-accent/90" @click="emit('create')">
            <Clipboard />
            创建自己的加密剪贴板
          </Button>
          <Button variant="outline" class="h-10 flex-1 border-border bg-transparent" @click="emit('back')">
            <ArrowLeft />
            返回 EncryptedBin
          </Button>
        </div>
      </template>
    </div>
  </main>
</template>
