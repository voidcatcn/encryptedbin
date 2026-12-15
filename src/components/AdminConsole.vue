<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { AdminOverview, AdminSettings, AdminUserRow, AuthUser } from '@shared/types'
import type { CryptoParams, EncryptionAlgorithm } from '@shared/crypto'
import { ALGORITHM_META } from '@shared/crypto'
import {
  Activity,
  ArrowLeft,
  Clock3,
  Database,
  FileLock2,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  Save,
  Server,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { api } from '@/lib/api'
import { useApiError } from '@/composables/useApiError'
import { formatBytes, formatDate, formatHours, formatNumber } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import CryptoParamFields from './CryptoParamFields.vue'

const props = defineProps<{ user: AuthUser }>()
const emit = defineEmits<{ back: [] }>()

const { locale } = useI18n()
const apiError = useApiError()
const tab = ref('overview')
const overview = ref<AdminOverview | null>(null)
const settingsDraft = ref<AdminSettings | null>(null)
const turnstileSecretKey = ref('')
const savedTurnstileSiteKey = ref<string | null>(null)
const users = ref<AdminUserRow[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const saved = ref(false)
let savedTimer: number | undefined

const isAdmin = computed(() => props.user.role === 'admin')
const isLocked = computed(() => props.user.forcePasswordChange)

const maxPasteKiB = computed({
  get: () => (settingsDraft.value ? Math.round(settingsDraft.value.maxPasteBytes / 1024) : 256),
  set: (value: number) => {
    if (settingsDraft.value) settingsDraft.value.maxPasteBytes = Math.round(value * 1024)
  },
})

const turnstileSiteKey = computed({
  get: () => settingsDraft.value?.turnstileSiteKey ?? '',
  set: (value: string) => {
    if (settingsDraft.value) settingsDraft.value.turnstileSiteKey = value
  },
})

const turnstileSiteKeyChanged = computed(
  () => (turnstileSiteKey.value.trim() || null) !== savedTurnstileSiteKey.value,
)

const turnstileCanKeepSecret = computed(
  () => Boolean(settingsDraft.value?.turnstileConfigured && !turnstileSiteKeyChanged.value),
)

onMounted(() => {
  if (isAdmin.value && !isLocked.value) void load()
})

watch(
  () => props.user.forcePasswordChange,
  (locked) => {
    if (!locked && isAdmin.value) void load()
  },
)

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [nextOverview, nextSettings, nextUsers] = await Promise.all([
      api.getAdminOverview(),
      api.getAdminSettings(),
      api.getAdminUsers(),
    ])
    overview.value = nextOverview
    settingsDraft.value = nextSettings
    savedTurnstileSiteKey.value = nextSettings.turnstileSiteKey
    turnstileSecretKey.value = ''
    users.value = nextUsers.users
  } catch (cause) {
    error.value = apiError(cause)
  } finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  if (!settingsDraft.value) return
  saving.value = true
  error.value = ''
  saved.value = false
  try {
    const draft = settingsDraft.value
    settingsDraft.value = await api.updateAdminSettings({
      ...draft,
      turnstileSiteKey: turnstileSiteKey.value.trim() || null,
      turnstileSecretKey: turnstileSecretKey.value.trim() || undefined,
    })
    savedTurnstileSiteKey.value = settingsDraft.value.turnstileSiteKey
    turnstileSecretKey.value = ''
    saved.value = true
    if (savedTimer) window.clearTimeout(savedTimer)
    savedTimer = window.setTimeout(() => { saved.value = false }, 2200)
  } catch (cause) {
    error.value = apiError(cause)
  } finally {
    saving.value = false
  }
}

function updateParams(algorithm: EncryptionAlgorithm, value: CryptoParams): void {
  if (!settingsDraft.value) return
  if (algorithm === 'argon2id') settingsDraft.value.cryptoDefaults.argon2id = value as AdminSettings['cryptoDefaults']['argon2id']
  if (algorithm === 'scrypt') settingsDraft.value.cryptoDefaults.scrypt = value as AdminSettings['cryptoDefaults']['scrypt']
  if (algorithm === 'aes256') settingsDraft.value.cryptoDefaults.aes256 = value as AdminSettings['cryptoDefaults']['aes256']
}
</script>

<template>
  <main class="min-h-[calc(100dvh-4rem)] bg-background">
    <div class="border-b border-border bg-card">
      <div class="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-8 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-10">
        <div>
          <button
            type="button"
            class="mb-5 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
            @click="emit('back')"
          >
            <ArrowLeft class="size-3.5" />
            {{ $t('admin.back') }}
          </button>
          <div class="flex items-center gap-3">
            <div class="grid size-10 place-items-center border border-accent/35 bg-accent/[0.06] text-accent">
              <LayoutDashboard class="size-4" />
            </div>
            <div>
              <h1 class="display-serif mt-1 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{{ $t('admin.title') }}</h1>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex h-8 items-center gap-2 border border-border px-2.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            <span class="size-1.5 rounded-full bg-accent" />
            {{ $t('admin.workerD1') }}
          </span>
          <span class="inline-flex h-8 items-center gap-2 border border-border px-2.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {{ user.username }}
          </span>
          <Button v-if="settingsDraft" class="h-9 bg-accent text-accent-foreground hover:bg-accent/90" :disabled="saving" @click="save">
            <LoaderCircle v-if="saving" class="animate-spin" />
            <ShieldCheck v-else-if="saved" />
            <Save v-else />
            {{ saved ? $t('admin.saved') : $t('admin.save') }}
          </Button>
        </div>
      </div>
    </div>

    <div v-if="!isAdmin" class="mx-auto max-w-4xl px-4 py-20 sm:px-6">
      <div class="border border-destructive/25 bg-destructive/[0.04] p-8 text-center">
        <ShieldAlert class="mx-auto size-8 text-destructive" />
        <h2 class="display-serif mt-4 text-4xl font-semibold tracking-[-0.03em]">{{ $t('admin.adminRequiredTitle') }}</h2>
        <p class="mt-3 text-xs text-muted-foreground">{{ $t('admin.adminRequiredBody') }}</p>
        <Button class="mt-6 bg-accent text-accent-foreground hover:bg-accent/90" @click="emit('back')">{{ $t('common.returnHome') }}</Button>
      </div>
    </div>

    <div v-else-if="isLocked" class="mx-auto max-w-4xl px-4 py-20 sm:px-6">
      <div class="border border-accent/25 bg-accent/[0.04] p-8 text-center">
        <LockKeyhole class="mx-auto size-8 text-accent" />
        <h2 class="display-serif mt-4 text-4xl font-semibold tracking-[-0.03em]">{{ $t('admin.lockedTitle') }}</h2>
        <p class="mt-3 text-xs text-muted-foreground">{{ $t('admin.lockedBody') }}</p>
      </div>
    </div>

    <div v-else class="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <div v-if="loading" class="grid min-h-[460px] place-items-center border border-border bg-card">
        <div class="text-center">
          <LoaderCircle class="mx-auto size-6 animate-spin text-accent" />
          <p class="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{{ $t('admin.loading') }}</p>
        </div>
      </div>

      <div v-else-if="error && !settingsDraft" class="border border-destructive/25 bg-destructive/[0.04] p-6 text-sm text-destructive">
        {{ error }}
      </div>

      <template v-else-if="overview && settingsDraft">
        <div class="mb-5 grid gap-px border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[10px] uppercase tracking-[0.16em]">{{ $t('admin.users') }}</span>
              <Users class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.03em]">{{ formatNumber(overview.users, locale) }}</p>
          </div>
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[10px] uppercase tracking-[0.16em]">{{ $t('admin.activePastes') }}</span>
              <FileLock2 class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.03em]">{{ formatNumber(overview.activePastes, locale) }}</p>
          </div>
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[10px] uppercase tracking-[0.16em]">{{ $t('admin.ciphertext') }}</span>
              <Database class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.03em]">{{ formatBytes(overview.encryptedBytes) }}</p>
          </div>
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[10px] uppercase tracking-[0.16em]">{{ $t('admin.expiringSoon') }}</span>
              <Clock3 class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.03em]">{{ formatNumber(overview.expiringSoon, locale) }}</p>
          </div>
        </div>

        <div v-if="error" class="mb-4 border border-destructive/25 bg-destructive/[0.05] p-3 text-xs text-destructive">
          {{ error }}
        </div>

        <Tabs v-model="tab" class="gap-5">
          <TabsList variant="line" class="w-full justify-start overflow-x-auto border-b border-border bg-transparent px-0">
            <TabsTrigger value="overview" class="max-w-40 gap-2">
              <Activity class="size-3.5" />
              {{ $t('admin.overviewTab') }}
            </TabsTrigger>
            <TabsTrigger value="access" class="max-w-44 gap-2">
              <KeyRound class="size-3.5" />
              {{ $t('admin.accessTab') }}
            </TabsTrigger>
            <TabsTrigger value="crypto" class="max-w-48 gap-2">
              <SlidersHorizontal class="size-3.5" />
              {{ $t('admin.cryptoTab') }}
            </TabsTrigger>
            <TabsTrigger value="accounts" class="max-w-40 gap-2">
              <Users class="size-3.5" />
              {{ $t('admin.accountsTab') }}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" class="mt-0">
            <div class="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
              <section class="border border-border bg-card p-5 sm:p-6">
                <div class="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  <Server class="size-3.5 text-accent" />
                  {{ $t('admin.deploymentPosture') }}
                </div>
                <h2 class="display-serif mt-5 text-3xl font-semibold tracking-[-0.03em]">{{ $t('admin.postureTitle') }}</h2>
                <p class="mt-3 max-w-xl text-xs leading-6 text-muted-foreground">
                  {{ $t('admin.postureBody') }}
                </p>
                <div class="mt-6 grid gap-px border border-border bg-border sm:grid-cols-3">
                  <div class="bg-card p-3">
                    <p class="text-[10px] uppercase tracking-[0.13em] text-muted-foreground">{{ $t('admin.pasteTtl') }}</p>
                    <p class="mt-2 text-sm">{{ formatHours(settingsDraft.pasteTtlHours, locale) }}</p>
                  </div>
                  <div class="bg-card p-3">
                    <p class="text-[10px] uppercase tracking-[0.13em] text-muted-foreground">{{ $t('admin.payloadMax') }}</p>
                    <p class="mt-2 text-sm">{{ formatBytes(settingsDraft.maxPasteBytes) }}</p>
                  </div>
                  <div class="bg-card p-3">
                    <p class="text-[10px] uppercase tracking-[0.13em] text-muted-foreground">{{ $t('admin.defaultKdf') }}</p>
                    <p class="mt-2 text-sm">{{ ALGORITHM_META[settingsDraft.defaultAlgorithm].name }}</p>
                  </div>
                </div>
              </section>

              <section class="border border-border bg-card p-5 sm:p-6">
                <div class="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  <Settings2 class="size-3.5 text-accent" />
                  {{ $t('admin.accountIdentity') }}
                </div>
                <div class="mt-5 space-y-4 text-xs">
                  <div class="flex items-center justify-between border-b border-border pb-3">
                    <span class="text-muted-foreground">{{ $t('admin.username') }}</span>
                    <span>{{ user.username }}</span>
                  </div>
                  <div class="flex items-center justify-between border-b border-border pb-3">
                    <span class="text-muted-foreground">{{ $t('admin.role') }}</span>
                    <span class="text-accent">{{ $t('admin.administrator') }}</span>
                  </div>
                  <div class="flex items-center justify-between border-b border-border pb-3">
                    <span class="text-muted-foreground">{{ $t('admin.passwordHash') }}</span>
                    <span>Argon2id</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <span class="text-muted-foreground">{{ $t('admin.identityMutability') }}</span>
                    <span>{{ $t('admin.immutable') }}</span>
                  </div>
                </div>
              </section>
            </div>
          </TabsContent>

          <TabsContent value="access" class="mt-0">
            <section class="grid gap-px border border-border bg-border lg:grid-cols-2">
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">{{ $t('admin.registrationTitle') }}</h2>
                    <p class="mt-2 max-w-sm text-[11px] leading-5 text-muted-foreground">{{ $t('admin.registrationBody') }}</p>
                  </div>
                  <Switch v-model="settingsDraft.registrationEnabled" />
                </div>
              </div>
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">{{ $t('admin.guestTitle') }}</h2>
                    <p class="mt-2 max-w-sm text-[11px] leading-5 text-muted-foreground">{{ $t('admin.guestBody') }}</p>
                  </div>
                  <Switch v-model="settingsDraft.guestPasteEnabled" />
                </div>
              </div>
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">{{ $t('admin.turnstileTitle') }}</h2>
                    <p class="mt-2 max-w-sm text-[11px] leading-5 text-muted-foreground">{{ $t('admin.turnstileBody') }}</p>
                    <p
                      v-if="settingsDraft.turnstileEnabled"
                      class="mt-2 text-[11px] leading-5"
                      :class="settingsDraft.turnstileConfigured ? 'text-accent' : 'text-destructive'"
                    >
                      {{ settingsDraft.turnstileConfigured ? $t('admin.turnstileConfigured') : $t('admin.turnstileNotConfigured') }}
                    </p>
                  </div>
                  <Switch v-model="settingsDraft.turnstileEnabled" />
                </div>
              </div>
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">{{ $t('admin.dekTitle') }}</h2>
                    <p class="mt-2 max-w-sm text-[11px] leading-5 text-muted-foreground">{{ $t('admin.dekBody') }}</p>
                  </div>
                  <Switch v-model="settingsDraft.passwordlessPasteEnabled" />
                </div>
              </div>
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">{{ $t('admin.zeroKnowledgeTitle') }}</h2>
                    <p class="mt-2 max-w-sm text-[11px] leading-5 text-muted-foreground">{{ $t('admin.zeroKnowledgeBody') }}</p>
                  </div>
                  <LockKeyhole class="size-4 text-accent" />
                </div>
              </div>
            </section>

            <section
              v-if="settingsDraft.turnstileEnabled"
              class="mt-5 border border-border bg-card p-5 sm:p-6"
            >
              <div>
                <h2 class="text-base font-semibold tracking-[-0.025em]">{{ $t('admin.turnstileCredentialsTitle') }}</h2>
                <p class="mt-1 max-w-2xl text-[11px] leading-5 text-muted-foreground">{{ $t('admin.turnstileCredentialsHint') }}</p>
              </div>
              <div class="mt-5 grid gap-4 sm:grid-cols-2">
                <div class="space-y-2">
                  <Label for="turnstile-site-key" class="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {{ $t('admin.turnstileSiteKeyLabel') }}
                  </Label>
                  <Input
                    id="turnstile-site-key"
                    v-model="turnstileSiteKey"
                    autocomplete="off"
                    spellcheck="false"
                    :placeholder="$t('admin.turnstileSiteKeyPlaceholder')"
                    class="h-11 bg-background font-mono text-xs"
                  />
                </div>
                <div class="space-y-2">
                  <Label for="turnstile-secret-key" class="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {{ $t('admin.turnstileSecretKeyLabel') }}
                  </Label>
                  <Input
                    id="turnstile-secret-key"
                    v-model="turnstileSecretKey"
                    type="password"
                    autocomplete="off"
                    spellcheck="false"
                    :placeholder="turnstileCanKeepSecret ? $t('admin.turnstileSecretKeepPlaceholder') : $t('admin.turnstileSecretKeyPlaceholder')"
                    class="h-11 bg-background font-mono text-xs"
                  />
                </div>
              </div>
            </section>

            <section class="mt-5 grid gap-5 border border-border bg-card p-5 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="max-paste" class="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  {{ $t('admin.maxPaste') }}
                </Label>
                <Input id="max-paste" v-model.number="maxPasteKiB" type="number" min="16" max="2048" />
              </div>
              <div class="space-y-2">
                <Label for="ttl" class="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  {{ $t('admin.ttl') }}
                </Label>
                <Input id="ttl" v-model.number="settingsDraft.pasteTtlHours" type="number" min="0" max="8760" />
                <p class="text-[11px] leading-4 text-muted-foreground">{{ $t('admin.ttlHint') }}</p>
              </div>
            </section>
          </TabsContent>

          <TabsContent value="crypto" class="mt-0">
            <section class="border border-border bg-card p-5 sm:p-6">
              <div class="grid gap-5 lg:grid-cols-[0.7fr_1.3fr] lg:items-end">
                <div>
                  <h2 class="display-serif text-3xl font-semibold tracking-[-0.04em]">{{ $t('admin.defaultAlgorithm') }}</h2>
                  <p class="mt-2 text-[11px] leading-5 text-muted-foreground">{{ $t('admin.defaultAlgorithmBody') }}</p>
                </div>
                <Select v-model="settingsDraft.defaultAlgorithm">
                  <SelectTrigger class="w-full bg-background/70">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="argon2id">Argon2id + AES-256-GCM</SelectItem>
                    <SelectItem value="scrypt">scrypt + AES-256-GCM</SelectItem>
                    <SelectItem value="aes256">PBKDF2-SHA-256 + AES-256-GCM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </section>

            <div class="mt-5 grid gap-5 xl:grid-cols-3">
              <section class="border border-border bg-card p-5">
                <div class="mb-4 flex items-center justify-between">
                  <div>
                    <h3 class="text-sm">Argon2id</h3>
                    <p class="mt-1 text-[10px] uppercase tracking-[0.12em] text-accent">{{ $t('admin.owaspBaseline') }}</p>
                  </div>
                  <LockKeyhole class="size-4 text-accent" />
                </div>
                <CryptoParamFields
                  algorithm="argon2id"
                  :params="settingsDraft.cryptoDefaults.argon2id"
                  id-prefix="admin-argon2"
                  @update:params="updateParams('argon2id', $event)"
                />
              </section>

              <section class="border border-border bg-card p-5">
                <div class="mb-4 flex items-center justify-between">
                  <div>
                    <h3 class="text-sm">scrypt</h3>
                    <p class="mt-1 text-[10px] uppercase tracking-[0.12em] text-accent">{{ $t('admin.owaspBaseline') }}</p>
                  </div>
                  <LockKeyhole class="size-4 text-accent" />
                </div>
                <CryptoParamFields
                  algorithm="scrypt"
                  :params="settingsDraft.cryptoDefaults.scrypt"
                  id-prefix="admin-scrypt"
                  @update:params="updateParams('scrypt', $event)"
                />
              </section>

              <section class="border border-border bg-card p-5">
                <div class="mb-4 flex items-center justify-between">
                  <div>
                    <h3 class="text-sm">AES-256 / PBKDF2</h3>
                    <p class="mt-1 text-[10px] uppercase tracking-[0.12em] text-accent">{{ $t('admin.owaspBaseline') }}</p>
                  </div>
                  <LockKeyhole class="size-4 text-accent" />
                </div>
                <CryptoParamFields
                  algorithm="aes256"
                  :params="settingsDraft.cryptoDefaults.aes256"
                  id-prefix="admin-aes"
                  @update:params="updateParams('aes256', $event)"
                />
              </section>
            </div>

            <div class="mt-5 border border-border bg-background/70 p-4 text-[11px] leading-5 text-muted-foreground">
              {{ $t('admin.owaspNote') }}
            </div>
          </TabsContent>

          <TabsContent value="accounts" class="mt-0">
            <section class="border border-border bg-card">
              <div class="flex items-start justify-between gap-4 border-b border-border p-5">
                <div>
                  <h2 class="display-serif text-3xl font-semibold tracking-[-0.04em]">{{ $t('admin.accountsTitle') }}</h2>
                  <p class="mt-2 text-[11px] leading-5 text-muted-foreground">
                    {{ $t('admin.accountsBody') }}
                  </p>
                </div>
                <span class="border border-border px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">{{ $t('common.readOnly') }}</span>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{{ $t('admin.username') }}</TableHead>
                    <TableHead>{{ $t('admin.role') }}</TableHead>
                    <TableHead>{{ $t('admin.created') }}</TableHead>
                    <TableHead>{{ $t('admin.password') }}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="account in users" :key="account.id">
                    <TableCell class="font-medium text-foreground">{{ account.username }}</TableCell>
                    <TableCell>
                      <span :class="account.role === 'admin' ? 'text-accent' : 'text-muted-foreground'">
                        {{ account.role === 'admin' ? $t('admin.administrator') : $t('common.user') }}
                      </span>
                    </TableCell>
                    <TableCell class="text-muted-foreground">{{ formatDate(account.createdAt, locale) }}</TableCell>
                    <TableCell>
                      <span v-if="account.forcePasswordChange" class="text-accent">{{ $t('admin.mustChange') }}</span>
                      <span v-else class="text-muted-foreground">{{ $t('admin.hashSet') }}</span>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </section>
          </TabsContent>
        </Tabs>
      </template>
    </div>
  </main>
</template>
