<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AuthUser, PublicConfig } from '@shared/types'
import {
  ALGORITHM_META,
  type CryptoParams,
  type EncryptionAlgorithm,
} from '@shared/crypto'
import {
  ArrowLeft,
  Check,
  Clipboard,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  Unlock,
  UserRound,
} from '@lucide/vue'
import { api, ApiClientError } from '@/lib/api'
import { encryptPaste } from '@/lib/crypto'
import { formatBytes, formatHours } from '@/lib/format'
import { buildShareLinks } from '@/lib/share-links'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import CryptoParamFields from './CryptoParamFields.vue'

interface CreatedLinks {
  id: string
  passwordEntryUrl: string | null
  directDekUrl: string | null
  directPasswordUrl: string | null
  expiresAt: number
  deleteToken: string
  encryptedBytes: number
}

const props = defineProps<{
  config: PublicConfig
  user: AuthUser | null
}>()

const emit = defineEmits<{
  back: []
  login: []
}>()

const text = ref('')
const password = ref('')
const showPassword = ref(false)
const algorithm = ref<EncryptionAlgorithm>(props.config.defaultAlgorithm)
const params = ref<CryptoParams>(cloneParams(props.config.cryptoDefaults[props.config.defaultAlgorithm]))
const advanced = ref(false)
const loading = ref(false)
const error = ref('')
const result = ref<CreatedLinks | null>(null)
const copied = ref<'password-entry' | 'direct-dek' | 'direct-password' | 'delete' | null>(null)

const selectedMeta = computed(() => ALGORITHM_META[algorithm.value])
const byteCount = computed(() => new TextEncoder().encode(text.value).byteLength)
const tooLarge = computed(() => byteCount.value > props.config.maxPasteBytes)
const passwordRequired = computed(() => !props.config.passwordlessPasteEnabled)
const canSubmit = computed(
  () => Boolean(text.value) && !tooLarge.value && !loading.value && (!passwordRequired.value || Boolean(password.value)),
)

watch(algorithm, (value) => {
  params.value = cloneParams(props.config.cryptoDefaults[value])
})

function cloneParams(value: CryptoParams): CryptoParams {
  return JSON.parse(JSON.stringify(value)) as CryptoParams
}

function resetParams(): void {
  params.value = cloneParams(props.config.cryptoDefaults[algorithm.value])
}

async function createPaste(): Promise<void> {
  error.value = ''
  if (!text.value) {
    error.value = '请先输入要加密的内容'
    return
  }
  if (tooLarge.value) {
    error.value = `内容超过当前上限 ${formatBytes(props.config.maxPasteBytes)}`
    return
  }
  if (passwordRequired.value && !password.value) {
    error.value = '当前配置要求设置剪贴板密码'
    return
  }

  loading.value = true
  try {
    const encrypted = await encryptPaste(text.value, password.value, algorithm.value, params.value)
    const created = await api.createPaste({
      ciphertext: encrypted.ciphertext,
      contentIv: encrypted.contentIv,
      hasPassword: encrypted.hasPassword,
      passwordEnvelope: encrypted.passwordEnvelope,
    })

    const links = buildShareLinks({
      origin: window.location.origin,
      id: created.id,
      password: password.value,
      publicKey: encrypted.publicLinkKey,
      allowDekShare: props.config.passwordlessPasteEnabled,
    })

    result.value = {
      id: created.id,
      ...links,
      expiresAt: created.expiresAt,
      deleteToken: created.deleteToken,
      encryptedBytes: Math.ceil((encrypted.ciphertext.length * 3) / 4),
    }

  } catch (cause) {
    error.value = cause instanceof ApiClientError ? cause.message : '加密或上传失败，请稍后重试'
  } finally {
    loading.value = false
  }
}


async function copyLink(
  value: string | null,
  kind: 'password-entry' | 'direct-dek' | 'direct-password' | 'delete',
): Promise<void> {
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    const area = document.createElement('textarea')
    area.value = value
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
  copied.value = kind
  window.setTimeout(() => {
    if (copied.value === kind) copied.value = null
  }, 1800)
}

function resetForAnother(): void {
  result.value = null
  text.value = ''
  password.value = ''
  error.value = ''
  copied.value = null
}

</script>

<template>
  <main class="relative min-h-[calc(100dvh-4rem)] overflow-hidden">
    <div class="grid-paper pointer-events-none absolute inset-0 opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
    <div class="pointer-events-none absolute right-[-10%] top-0 size-[440px] rounded-full bg-accent/[0.045] blur-[110px]" />

    <div class="relative mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <button
        type="button"
        class="mb-8 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
        @click="emit('back')"
      >
        <ArrowLeft class="size-3.5" />
        返回首页
      </button>

      <template v-if="!result">
        <div class="mb-9 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p class="text-[10px] uppercase tracking-[0.2em] text-accent">// New encrypted payload</p>
            <h1 class="display-serif mt-4 text-5xl font-semibold leading-[0.9] tracking-[-0.06em] sm:text-7xl">
              创建剪贴板。
            </h1>
            <p class="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              内容会在当前浏览器内完成 AES-256-GCM 加密。密码只用于包装随机内容密钥，不会发送到 Worker。
            </p>
          </div>
          <div class="flex items-center gap-2 border border-border bg-background/70 px-3 py-2 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            <UserRound class="size-3.5 text-accent" />
            {{ user ? `owner / ${user.username}` : 'guest / 无归属' }}
          </div>
        </div>

        <div v-if="!config.guestPasteEnabled && !user" class="mb-6 flex items-center justify-between gap-4 border border-accent/25 bg-accent/[0.05] p-4 text-xs text-accent">
          <span>当前配置仅允许登录用户创建剪贴板。</span>
          <Button variant="outline" size="sm" class="border-accent/30 bg-transparent" @click="emit('login')">登录</Button>
        </div>

        <div class="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
          <section class="border border-border bg-card">
            <div class="flex items-center justify-between border-b border-border px-4 py-3">
              <div class="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                <Clipboard class="size-3.5 text-accent" />
                Payload / plaintext
              </div>
              <span :class="tooLarge ? 'text-destructive' : 'text-muted-foreground'" class="text-[10px]">
                {{ formatBytes(byteCount) }} / {{ formatBytes(config.maxPasteBytes) }}
              </span>
            </div>

            <Textarea
              v-model="text"
              placeholder="在这里粘贴密码、密钥、临时凭证或任何不想让服务器看到的内容…"
              class="min-h-[360px] resize-y border-0 bg-transparent p-5 text-[13px] leading-7 shadow-none focus-visible:ring-0 lg:min-h-[460px]"
            />
            <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
              <span class="inline-flex items-center gap-2 text-[10px] text-muted-foreground">
                <LockKeyhole class="size-3.5 text-accent" />
                明文不会离开此页面
              </span>
              <span class="text-[10px] text-muted-foreground">TTL {{ formatHours(config.pasteTtlHours) }}</span>
            </div>
          </section>

          <aside class="space-y-5">
            <section class="border border-border bg-card p-4">
              <div class="mb-4 flex items-center justify-between">
                <div>
                  <p class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Access control</p>
                  <p class="mt-1 text-sm tracking-[-0.03em]">剪贴板密码</p>
                </div>
                <Unlock v-if="!password" class="size-4 text-muted-foreground" />
                <LockKeyhole v-else class="size-4 text-accent" />
              </div>

              <div class="relative">
                <Input
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  :placeholder="passwordRequired ? '必须设置密码' : '可选，留空只生成 DEK 直接分享'"
                  maxlength="256"
                  class="h-10 bg-background/80 pr-10"
                />
                <button
                  type="button"
                  class="absolute right-0 top-0 grid size-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
                  :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                  @click="showPassword = !showPassword"
                >
                  <component :is="showPassword ? EyeOff : Eye" class="size-4" />
                </button>
              </div>

              <p class="mt-3 text-[10px] leading-4 text-muted-foreground">
                <template v-if="config.passwordlessPasteEnabled">
                  设置密码后会生成无密码链接（打开后输入密码）、DEK 直接分享和密码直接分享三种入口。
                </template>
                <template v-else>
                  当前管理员已关闭 DEK 直接分享，必须设置密码；仍会生成需输入密码的无密码链接和密码直接分享。
                </template>
              </p>
            </section>

            <section class="border border-border bg-card p-4">
              <div class="mb-4 flex items-center justify-between">
                <div>
                  <p class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Password KDF</p>
                  <p class="mt-1 text-sm tracking-[-0.03em]">{{ selectedMeta.name }}</p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="恢复推荐参数" @click="resetParams">
                  <RefreshCw />
                </Button>
              </div>

              <Select v-model="algorithm">
                <SelectTrigger class="w-full bg-background/80">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="argon2id">Argon2id + AES-256-GCM</SelectItem>
                  <SelectItem value="scrypt">scrypt + AES-256-GCM</SelectItem>
                  <SelectItem value="aes256">PBKDF2 + AES-256-GCM</SelectItem>
                </SelectContent>
              </Select>

              <div class="mt-3 border border-accent/15 bg-accent/[0.035] p-2.5 text-[10px] leading-4 text-muted-foreground">
                {{ selectedMeta.note }}
              </div>

              <div class="mt-4 flex items-center justify-between border-t border-border pt-4">
                <Label for="advanced-crypto" class="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  自定义参数
                </Label>
                <Switch id="advanced-crypto" v-model="advanced" size="sm" />
              </div>

              <div v-if="advanced" class="mt-3">
                <CryptoParamFields v-model:params="params" :algorithm="algorithm" id-prefix="create-crypto" />
              </div>
            </section>

            <section class="border border-border bg-card p-4">
              <div class="flex items-start gap-3">
                <ShieldCheck class="mt-0.5 size-4 shrink-0 text-accent" />
                <div>
                  <p class="text-xs">信封加密</p>
                  <p class="mt-1 text-[10px] leading-5 text-muted-foreground">
                    即使密码只有 8 个字符，攻击者也无法绕开 KDF 直接解密信封密钥。
                  </p>
                </div>
              </div>
            </section>

            <Button
              class="h-11 w-full bg-accent text-accent-foreground hover:bg-accent/90"
              :disabled="!canSubmit || (!config.guestPasteEnabled && !user)"
              @click="createPaste"
            >
              <LoaderCircle v-if="loading" class="animate-spin" />
              <LockKeyhole v-else />
              {{ loading ? `正在执行 ${selectedMeta.kdf}…` : '加密并创建' }}
            </Button>

            <div v-if="error" class="border border-destructive/25 bg-destructive/[0.05] p-3 text-xs leading-5 text-destructive">
              {{ error }}
            </div>
          </aside>
        </div>
      </template>

      <template v-else>
        <div class="mx-auto max-w-4xl">
          <div class="mb-8">
            <p class="text-[10px] uppercase tracking-[0.2em] text-accent">// Payload sealed</p>
            <h1 class="display-serif mt-4 text-5xl font-semibold leading-[0.9] tracking-[-0.06em] sm:text-7xl">加密完成。</h1>
            <p class="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              密文已上传，明文与内容密钥都没有发送给服务端。请立即复制需要的链接。
            </p>
          </div>

          <div class="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 border border-border bg-card px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            <span class="inline-flex items-center gap-2 text-accent"><Check class="size-3" /> sealed</span>
            <span>{{ result.id }}</span>
            <span>{{ formatBytes(result.encryptedBytes) }} ciphertext</span>
            <span>{{ result.expiresAt > 0 ? `expires ${new Date(result.expiresAt).toLocaleString('zh-CN')}` : 'no expiry' }}</span>
          </div>

          <div class="grid gap-5 md:grid-cols-3">
            <Card class="rounded-none border-border bg-card transition-colors hover:border-accent/35">
              <CardContent class="p-5">
                <div class="mb-5 flex items-start justify-between">
                  <div class="grid size-9 place-items-center border border-accent/30 bg-accent/[0.06] text-accent">
                    <LockKeyhole class="size-4" />
                  </div>
                  <span class="border border-border px-2 py-1 text-[9px] uppercase tracking-wider text-muted-foreground">
                    {{ result.passwordEntryUrl ? 'available' : 'not applicable' }}
                  </span>
                </div>
                <h2 class="text-base tracking-[-0.03em]">无密码链接</h2>
                <p class="mt-2 min-h-14 text-[10px] leading-5 text-muted-foreground">
                  URL 中不包含密码。打开后必须输入剪贴板密码，浏览器才会在本地解锁。
                </p>
                <div class="mt-4 break-all border border-border bg-background p-3 font-mono text-[10px] leading-5 text-muted-foreground">
                  {{ result.passwordEntryUrl ?? '本次未设置剪贴板密码，此入口不适用。' }}
                </div>
                <Button
                  class="mt-3 w-full"
                  variant="outline"
                  :disabled="!result.passwordEntryUrl"
                  @click="copyLink(result.passwordEntryUrl, 'password-entry')"
                >
                  <Check v-if="copied === 'password-entry'" />
                  <Copy v-else />
                  {{ copied === 'password-entry' ? '已复制' : '复制无密码链接' }}
                </Button>
              </CardContent>
            </Card>

            <Card class="rounded-none border-border bg-card transition-colors hover:border-accent/35">
              <CardContent class="p-5">
                <div class="mb-5 flex items-start justify-between">
                  <div class="grid size-9 place-items-center border border-accent/30 bg-accent/[0.06] text-accent">
                    <Unlock class="size-4" />
                  </div>
                  <span class="border border-border px-2 py-1 text-[9px] uppercase tracking-wider text-muted-foreground">
                    {{ result.directDekUrl ? 'available' : 'disabled' }}
                  </span>
                </div>
                <h2 class="text-base tracking-[-0.03em]">直接分享 · DEK</h2>
                <p class="mt-2 min-h-14 text-[10px] leading-5 text-muted-foreground">
                  随机 DEK 位于 URL fragment，打开即可解密；链接中不会出现剪贴板密码。
                </p>
                <div class="mt-4 break-all border border-border bg-background p-3 font-mono text-[10px] leading-5 text-muted-foreground">
                  {{ result.directDekUrl ?? '管理员已关闭无密码剪贴板，本次未生成 DEK 直接分享入口。' }}
                </div>
                <Button
                  class="mt-3 w-full"
                  variant="outline"
                  :disabled="!result.directDekUrl"
                  @click="copyLink(result.directDekUrl, 'direct-dek')"
                >
                  <Check v-if="copied === 'direct-dek'" />
                  <Copy v-else />
                  {{ copied === 'direct-dek' ? '已复制' : '复制 DEK 直接分享' }}
                </Button>
              </CardContent>
            </Card>

            <Card class="rounded-none border-border bg-card transition-colors hover:border-accent/35">
              <CardContent class="p-5">
                <div class="mb-5 flex items-start justify-between">
                  <div class="grid size-9 place-items-center border border-accent/30 bg-accent/[0.06] text-accent">
                    <KeyRound class="size-4" />
                  </div>
                  <span class="border border-border px-2 py-1 text-[9px] uppercase tracking-wider text-muted-foreground">
                    {{ result.directPasswordUrl ? 'available' : 'not created' }}
                  </span>
                </div>
                <h2 class="text-base tracking-[-0.03em]">直接分享 · 密码</h2>
                <p class="mt-2 min-h-14 text-[10px] leading-5 text-muted-foreground">
                  密码位于查询参数，打开即可解密；持有链接的人可以直接看到密码。
                </p>
                <div class="mt-4 break-all border border-border bg-background p-3 font-mono text-[10px] leading-5 text-muted-foreground">
                  {{ result.directPasswordUrl ?? '本次未设置剪贴板密码，未生成密码直接分享入口。' }}
                </div>
                <Button
                  class="mt-3 w-full"
                  variant="outline"
                  :disabled="!result.directPasswordUrl"
                  @click="copyLink(result.directPasswordUrl, 'direct-password')"
                >
                  <Check v-if="copied === 'direct-password'" />
                  <Copy v-else />
                  {{ copied === 'direct-password' ? '已复制' : '复制密码直接分享' }}
                </Button>
              </CardContent>
            </Card>
          </div>

          <div class="mt-5 flex items-start gap-3 border border-accent/25 bg-accent/[0.045] p-4 text-xs leading-6 text-accent">
            <TriangleAlert class="mt-0.5 size-4 shrink-0" />
            <p>
              无密码链接不会把密码放进 URL，但必须知道密码才能解密。两个“直接分享”入口都是持有即访问：DEK 版不会显示密码，密码版会直接暴露密码，并可能进入浏览器历史或初始静态请求日志。
            </p>
          </div>

          <div class="mt-5 flex flex-col gap-3 sm:flex-row">
            <Button class="h-10 flex-1" @click="resetForAnother">
              <Link2 />
              再创建一个
            </Button>
            <Button variant="outline" class="h-10 flex-1 border-border bg-transparent" @click="emit('back')">
              <ArrowLeft />
              返回首页
            </Button>
          </div>

          <details class="mt-8 border border-border bg-background/70 p-4 text-[10px] text-muted-foreground">
            <summary class="cursor-pointer uppercase tracking-[0.12em]">删除凭据 / delete token</summary>
            <p class="mt-3 leading-5">创建者删除凭据只保存在当前页面内存中。关闭页面后，游客剪贴板将无法再通过该凭据删除。</p>
            <div class="mt-3 flex items-center gap-2">
              <code class="min-w-0 flex-1 break-all border border-border bg-background p-2">{{ result.deleteToken }}</code>
              <Button size="icon-sm" variant="outline" aria-label="复制删除凭据" @click="copyLink(result.deleteToken, 'delete')">
                <Copy />
              </Button>
            </div>
          </details>
        </div>
      </template>
    </div>
  </main>
</template>
