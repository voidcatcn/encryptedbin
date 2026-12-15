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
import { useI18n } from 'vue-i18n'
import { api } from '@/lib/api'
import { encryptPaste } from '@/lib/crypto'
import { formatBytes, formatHours } from '@/lib/format'
import { useApiError } from '@/composables/useApiError'
import { buildShareLinks } from '@/lib/share-links'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import CryptoParamFields from './CryptoParamFields.vue'
import TurnstileWidget from './TurnstileWidget.vue'

interface CreatedLinks {
  id: string
  passwordEntryUrl: string | null
  directDekUrl: string | null
  directPasswordUrl: string | null
  expiresAt: number
  deleteToken: string
  encryptedBytes: number
}

const { t, locale } = useI18n()
const apiError = useApiError()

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
const turnstileToken = ref('')
const turnstileError = ref('')
const turnstileWidget = ref<{ reset: () => void } | null>(null)

const selectedMeta = computed(() => ALGORITHM_META[algorithm.value])
const byteCount = computed(() => new TextEncoder().encode(text.value).byteLength)
const tooLarge = computed(() => byteCount.value > props.config.maxPasteBytes)
const passwordRequired = computed(() => !props.config.passwordlessPasteEnabled)
const turnstileRequired = computed(() => props.config.turnstileEnabled)
const turnstileConfigured = computed(() => Boolean(props.config.turnstileSiteKey && props.config.turnstileConfigured))
const canSubmit = computed(
  () => Boolean(text.value)
    && !tooLarge.value
    && !loading.value
    && (!passwordRequired.value || Boolean(password.value))
    && (!turnstileRequired.value || (turnstileConfigured.value && Boolean(turnstileToken.value))),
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
    error.value = t('create.enterContent')
    return
  }
  if (tooLarge.value) {
    error.value = t('create.tooLarge', { size: formatBytes(props.config.maxPasteBytes) })
    return
  }
  if (passwordRequired.value && !password.value) {
    error.value = t('create.passwordRequired')
    return
  }
  if (turnstileRequired.value && !turnstileConfigured.value) {
    error.value = t('create.turnstileNotConfigured')
    return
  }
  if (turnstileRequired.value && !turnstileToken.value) {
    error.value = t('create.turnstileRequiredError')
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
      turnstileToken: turnstileToken.value || undefined,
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
    error.value = apiError(cause)
    turnstileWidget.value?.reset()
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
  turnstileToken.value = ''
  turnstileError.value = ''
  turnstileWidget.value?.reset()
}

</script>

<template>
  <main class="relative min-h-[calc(100dvh-4rem)] overflow-hidden">
    <div class="grid-paper pointer-events-none absolute inset-0 opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
    <div class="pointer-events-none absolute right-[-10%] top-0 size-[440px] rounded-full bg-accent/[0.045] blur-[110px]" />

    <div class="relative mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <button
        type="button"
        class="mb-8 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
        @click="emit('back')"
      >
        <ArrowLeft class="size-3.5" />
        {{ $t('create.back') }}
      </button>

      <template v-if="!result">
        <div class="mb-9 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <h1 class="display-serif mt-4 text-5xl font-semibold leading-[0.94] tracking-[-0.035em] sm:text-7xl">
              {{ $t('create.title') }}
            </h1>
            <p class="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              {{ $t('create.description') }}
            </p>
          </div>
          <div class="flex items-center gap-2 border border-border bg-background/70 px-3 py-2 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
            <UserRound class="size-3.5 text-accent" />
            {{ user ? $t('create.owner', { name: user.username }) : $t('create.guest') }}
          </div>
        </div>

        <div v-if="!config.guestPasteEnabled && !user" class="mb-6 flex items-center justify-between gap-4 border border-accent/25 bg-accent/[0.05] p-4 text-xs text-accent">
          <span>{{ $t('create.guestDisabled') }}</span>
          <Button variant="outline" size="sm" class="border-accent/30 bg-transparent" @click="emit('login')">{{ $t('common.login') }}</Button>
        </div>

        <div class="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
          <section class="border border-border bg-card">
            <div class="flex items-center justify-between border-b border-border px-4 py-3">
              <div class="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                <Clipboard class="size-3.5 text-accent" />
                {{ $t('create.payloadLabel') }}
              </div>
              <span :class="tooLarge ? 'text-destructive' : 'text-muted-foreground'" class="text-[10px]">
                {{ formatBytes(byteCount) }} / {{ formatBytes(config.maxPasteBytes) }}
              </span>
            </div>

            <Textarea
              v-model="text"
              :placeholder="$t('create.placeholder')"
              class="min-h-[360px] resize-y border-0 bg-transparent p-5 text-[13px] leading-7 shadow-none focus-visible:ring-0 lg:min-h-[460px]"
            />
            <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
              <span class="inline-flex items-center gap-2 text-[11px] text-muted-foreground">
                <LockKeyhole class="size-3.5 text-accent" />
                {{ $t('create.localOnly') }}
              </span>
              <span class="text-[11px] text-muted-foreground">{{ $t('create.ttl', { duration: formatHours(config.pasteTtlHours, locale) }) }}</span>
            </div>
          </section>

          <aside class="space-y-5">
            <section class="border border-border bg-card p-4">
              <div class="mb-4 flex items-center justify-between">
                <div>
                  <p class="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{{ $t('create.accessLabel') }}</p>
                  <p class="mt-1 text-sm tracking-[-0.03em]">{{ $t('create.passwordLabel') }}</p>
                </div>
                <Unlock v-if="!password" class="size-4 text-muted-foreground" />
                <LockKeyhole v-else class="size-4 text-accent" />
              </div>

              <div class="relative">
                <Input
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="new-password"
                  :placeholder="passwordRequired ? $t('create.passwordPlaceholderRequired') : $t('create.passwordPlaceholderOptional')"
                  maxlength="256"
                  class="h-11 bg-background/80 pr-10"
                />
                <button
                  type="button"
                  class="absolute right-0 top-0 grid size-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
                  :aria-label="showPassword ? $t('auth.hide') : $t('auth.show')"
                  @click="showPassword = !showPassword"
                >
                  <component :is="showPassword ? EyeOff : Eye" class="size-4" />
                </button>
              </div>

              <p class="mt-3 text-[11px] leading-4 text-muted-foreground">
                <template v-if="config.passwordlessPasteEnabled">
                  {{ $t('create.passwordHelp') }}
                </template>
                <template v-else>
                  {{ $t('create.passwordHelpDisabled') }}
                </template>
              </p>
            </section>

            <section class="border border-border bg-card p-4">
              <div class="mb-4 flex items-center justify-between">
                <div>
                  <p class="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{{ $t('create.kdfLabel') }}</p>
                  <p class="mt-1 text-sm tracking-[-0.03em]">{{ selectedMeta.name }}</p>
                </div>
                <Button variant="ghost" size="icon" :aria-label="$t('create.resetParams')" @click="resetParams">
                  <RefreshCw />
                </Button>
              </div>

              <Select v-model="algorithm">
                <SelectTrigger class="h-10 w-full bg-background/80">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="argon2id">{{ $t('create.algorithmArgon') }}</SelectItem>
                  <SelectItem value="scrypt">{{ $t('create.algorithmScrypt') }}</SelectItem>
                  <SelectItem value="aes256">{{ $t('create.algorithmPbkdf2') }}</SelectItem>
                </SelectContent>
              </Select>

              <div class="mt-3 border border-accent/15 bg-accent/[0.035] p-2.5 text-[11px] leading-4 text-muted-foreground">
                {{ $t(`crypto.notes.${algorithm}`) }}
              </div>

              <div class="mt-4 flex items-center justify-between border-t border-border pt-4">
                <Label for="advanced-crypto" class="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  {{ $t('create.customParams') }}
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
                  <p class="text-xs">{{ $t('create.envelopeTitle') }}</p>
                  <p class="mt-1 text-[11px] leading-5 text-muted-foreground">
                    {{ $t('create.envelopeBody') }}
                  </p>
                </div>
              </div>
            </section>

            <section v-if="turnstileRequired" class="border border-border bg-card p-4">
              <div class="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Cloudflare</p>
                  <p class="mt-1 text-sm tracking-[-0.03em]">{{ $t('create.turnstileTitle') }}</p>
                </div>
                <ShieldCheck class="mt-0.5 size-4 shrink-0 text-accent" />
              </div>

              <template v-if="turnstileConfigured">
                <TurnstileWidget
                  ref="turnstileWidget"
                  v-model="turnstileToken"
                  :site-key="config.turnstileSiteKey || ''"
                  @verified="turnstileError = ''"
                  @expired="turnstileError = $t('create.turnstileRequiredError')"
                  @error="turnstileError = $t('errors.turnstile_unavailable')"
                />
                <p class="mt-2 text-[11px] leading-5 text-muted-foreground">{{ $t('create.turnstileHint') }}</p>
                <p v-if="turnstileError" class="mt-2 text-[11px] leading-5 text-destructive">{{ turnstileError }}</p>
              </template>

              <p v-else class="border border-accent/20 bg-accent/[0.04] p-3 text-[11px] leading-5 text-accent">
                {{ $t('create.turnstileNotConfigured') }}
              </p>
            </section>

            <Button
              class="h-11 w-full bg-accent text-accent-foreground hover:bg-accent/90"
              :disabled="!canSubmit || (!config.guestPasteEnabled && !user)"
              @click="createPaste"
            >
              <LoaderCircle v-if="loading" class="animate-spin" />
              <LockKeyhole v-else />
              {{ loading ? $t('create.submitting', { kdf: selectedMeta.kdf }) : $t('create.submit') }}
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
            <h1 class="display-serif mt-4 text-5xl font-semibold leading-[0.94] tracking-[-0.035em] sm:text-7xl">{{ $t('create.resultTitle') }}</h1>
            <p class="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              {{ $t('create.resultDescription') }}
            </p>
          </div>

          <div class="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 border border-border bg-card px-4 py-3 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
            <span class="inline-flex items-center gap-2 text-accent"><Check class="size-3" /> {{ $t('common.sealed') }}</span>
            <span>{{ result.id }}</span>
            <span>{{ $t('create.resultCiphertext', { size: formatBytes(result.encryptedBytes) }) }}</span>
            <span>{{ result.expiresAt > 0 ? $t('common.expiresAt', { date: new Date(result.expiresAt).toLocaleString(locale) }) : $t('common.noExpiry') }}</span>
          </div>

          <div class="grid gap-5 md:grid-cols-3">
            <Card class="rounded-none border-border bg-card transition-colors hover:border-accent/35">
              <CardContent class="p-5">
                <div class="mb-5 flex items-start justify-between">
                  <div class="grid size-9 place-items-center border border-accent/30 bg-accent/[0.06] text-accent">
                    <LockKeyhole class="size-4" />
                  </div>
                  <span class="border border-border px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {{ result.passwordEntryUrl ? $t('common.available') : $t('common.notApplicable') }}
                  </span>
                </div>
                <h2 class="text-base tracking-[-0.03em]">{{ $t('create.passwordEntryTitle') }}</h2>
                <p class="mt-2 min-h-14 text-[11px] leading-5 text-muted-foreground">
                  {{ $t('create.passwordEntryBody') }}
                </p>
                <div class="mt-4 break-all border border-border bg-background p-3 font-mono text-[11px] leading-5 text-muted-foreground">
                  {{ result.passwordEntryUrl ?? $t('create.passwordEntryUnavailable') }}
                </div>
                <Button
                  class="mt-3 w-full"
                  variant="outline"
                  :disabled="!result.passwordEntryUrl"
                  @click="copyLink(result.passwordEntryUrl, 'password-entry')"
                >
                  <Check v-if="copied === 'password-entry'" />
                  <Copy v-else />
                  {{ copied === 'password-entry' ? $t('common.copied') : $t('create.copyPasswordEntry') }}
                </Button>
              </CardContent>
            </Card>

            <Card class="rounded-none border-border bg-card transition-colors hover:border-accent/35">
              <CardContent class="p-5">
                <div class="mb-5 flex items-start justify-between">
                  <div class="grid size-9 place-items-center border border-accent/30 bg-accent/[0.06] text-accent">
                    <Unlock class="size-4" />
                  </div>
                  <span class="border border-border px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {{ result.directDekUrl ? $t('common.available') : $t('common.disabled') }}
                  </span>
                </div>
                <h2 class="text-base tracking-[-0.03em]">{{ $t('create.directDekTitle') }}</h2>
                <p class="mt-2 min-h-14 text-[11px] leading-5 text-muted-foreground">
                  {{ $t('create.directDekBody') }}
                </p>
                <div class="mt-4 break-all border border-border bg-background p-3 font-mono text-[11px] leading-5 text-muted-foreground">
                  {{ result.directDekUrl ?? $t('create.directDekUnavailable') }}
                </div>
                <Button
                  class="mt-3 w-full"
                  variant="outline"
                  :disabled="!result.directDekUrl"
                  @click="copyLink(result.directDekUrl, 'direct-dek')"
                >
                  <Check v-if="copied === 'direct-dek'" />
                  <Copy v-else />
                  {{ copied === 'direct-dek' ? $t('common.copied') : $t('create.copyDirectDek') }}
                </Button>
              </CardContent>
            </Card>

            <Card class="rounded-none border-border bg-card transition-colors hover:border-accent/35">
              <CardContent class="p-5">
                <div class="mb-5 flex items-start justify-between">
                  <div class="grid size-9 place-items-center border border-accent/30 bg-accent/[0.06] text-accent">
                    <KeyRound class="size-4" />
                  </div>
                  <span class="border border-border px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {{ result.directPasswordUrl ? $t('common.available') : $t('common.notCreated') }}
                  </span>
                </div>
                <h2 class="text-base tracking-[-0.03em]">{{ $t('create.directPasswordTitle') }}</h2>
                <p class="mt-2 min-h-14 text-[11px] leading-5 text-muted-foreground">
                  {{ $t('create.directPasswordBody') }}
                </p>
                <div class="mt-4 break-all border border-border bg-background p-3 font-mono text-[11px] leading-5 text-muted-foreground">
                  {{ result.directPasswordUrl ?? $t('create.directPasswordUnavailable') }}
                </div>
                <Button
                  class="mt-3 w-full"
                  variant="outline"
                  :disabled="!result.directPasswordUrl"
                  @click="copyLink(result.directPasswordUrl, 'direct-password')"
                >
                  <Check v-if="copied === 'direct-password'" />
                  <Copy v-else />
                  {{ copied === 'direct-password' ? $t('common.copied') : $t('create.copyDirectPassword') }}
                </Button>
              </CardContent>
            </Card>
          </div>

          <div class="mt-5 flex items-start gap-3 border border-accent/25 bg-accent/[0.045] p-4 text-xs leading-6 text-accent">
            <TriangleAlert class="mt-0.5 size-4 shrink-0" />
            <p>
              {{ $t('create.warning') }}
            </p>
          </div>

          <div class="mt-5 flex flex-col gap-3 sm:flex-row">
            <Button class="h-10 flex-1" @click="resetForAnother">
              <Link2 />
              {{ $t('create.createAnother') }}
            </Button>
            <Button variant="outline" class="h-10 flex-1 border-border bg-transparent" @click="emit('back')">
              <ArrowLeft />
              {{ $t('create.back') }}
            </Button>
          </div>

          <details class="mt-8 border border-border bg-background/70 p-4 text-[11px] text-muted-foreground">
            <summary class="cursor-pointer uppercase tracking-[0.12em]">{{ $t('create.deleteTitle') }}</summary>
            <p class="mt-3 leading-5">{{ $t('create.deleteBody') }}</p>
            <div class="mt-3 flex items-center gap-2">
              <code class="min-w-0 flex-1 break-all border border-border bg-background p-2">{{ result.deleteToken }}</code>
              <Button size="icon-sm" variant="outline" :aria-label="$t('create.copyDeleteToken')" @click="copyLink(result.deleteToken, 'delete')">
                <Copy />
              </Button>
            </div>
          </details>
        </div>
      </template>
    </div>
  </main>
</template>
