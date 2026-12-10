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
import { api, ApiClientError } from '@/lib/api'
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

const tab = ref('overview')
const overview = ref<AdminOverview | null>(null)
const settingsDraft = ref<AdminSettings | null>(null)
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
    users.value = nextUsers.users
  } catch (cause) {
    error.value = cause instanceof ApiClientError ? cause.message : '控制台数据加载失败'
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
    settingsDraft.value = await api.updateAdminSettings(settingsDraft.value)
    saved.value = true
    if (savedTimer) window.clearTimeout(savedTimer)
    savedTimer = window.setTimeout(() => { saved.value = false }, 2200)
  } catch (cause) {
    error.value = cause instanceof ApiClientError ? cause.message : '设置保存失败'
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
            class="mb-5 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
            @click="emit('back')"
          >
            <ArrowLeft class="size-3.5" />
            返回站点
          </button>
          <div class="flex items-center gap-3">
            <div class="grid size-10 place-items-center border border-accent/35 bg-accent/[0.06] text-accent">
              <LayoutDashboard class="size-4" />
            </div>
            <div>
              <p class="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Administrator console</p>
              <h1 class="display-serif mt-1 text-4xl font-semibold tracking-[-0.055em] sm:text-5xl">控制台</h1>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex h-8 items-center gap-2 border border-border px-2.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
            <span class="size-1.5 rounded-full bg-accent" />
            worker / d1
          </span>
          <span class="inline-flex h-8 items-center gap-2 border border-border px-2.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
            {{ user.username }}
          </span>
          <Button v-if="settingsDraft" class="h-8 bg-accent text-accent-foreground hover:bg-accent/90" :disabled="saving" @click="save">
            <LoaderCircle v-if="saving" class="animate-spin" />
            <ShieldCheck v-else-if="saved" />
            <Save v-else />
            {{ saved ? '已保存' : '保存设置' }}
          </Button>
        </div>
      </div>
    </div>

    <div v-if="!isAdmin" class="mx-auto max-w-4xl px-4 py-20 sm:px-6">
      <div class="border border-destructive/25 bg-destructive/[0.04] p-8 text-center">
        <ShieldAlert class="mx-auto size-8 text-destructive" />
        <h2 class="display-serif mt-4 text-4xl font-semibold tracking-[-0.05em]">需要管理员权限</h2>
        <p class="mt-3 text-xs text-muted-foreground">当前账号不能访问控制台。</p>
        <Button class="mt-6 bg-accent text-accent-foreground hover:bg-accent/90" @click="emit('back')">返回首页</Button>
      </div>
    </div>

    <div v-else-if="isLocked" class="mx-auto max-w-4xl px-4 py-20 sm:px-6">
      <div class="border border-accent/25 bg-accent/[0.04] p-8 text-center">
        <LockKeyhole class="mx-auto size-8 text-accent" />
        <h2 class="display-serif mt-4 text-4xl font-semibold tracking-[-0.05em]">控制台已锁定</h2>
        <p class="mt-3 text-xs text-muted-foreground">请先完成初始密码更改。</p>
      </div>
    </div>

    <div v-else class="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <div v-if="loading" class="grid min-h-[460px] place-items-center border border-border bg-card">
        <div class="text-center">
          <LoaderCircle class="mx-auto size-6 animate-spin text-accent" />
          <p class="mt-4 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Loading console</p>
        </div>
      </div>

      <div v-else-if="error && !settingsDraft" class="border border-destructive/25 bg-destructive/[0.04] p-6 text-sm text-destructive">
        {{ error }}
      </div>

      <template v-else-if="overview && settingsDraft">
        <div class="mb-5 grid gap-px border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[9px] uppercase tracking-[0.16em]">Users</span>
              <Users class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.05em]">{{ formatNumber(overview.users) }}</p>
          </div>
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[9px] uppercase tracking-[0.16em]">Active pastes</span>
              <FileLock2 class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.05em]">{{ formatNumber(overview.activePastes) }}</p>
          </div>
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[9px] uppercase tracking-[0.16em]">Ciphertext</span>
              <Database class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.05em]">{{ formatBytes(overview.encryptedBytes) }}</p>
          </div>
          <div class="bg-card p-4">
            <div class="flex items-center justify-between text-muted-foreground">
              <span class="text-[9px] uppercase tracking-[0.16em]">Expiring / 24h</span>
              <Clock3 class="size-3.5" />
            </div>
            <p class="display-serif mt-3 text-3xl font-semibold tracking-[-0.05em]">{{ formatNumber(overview.expiringSoon) }}</p>
          </div>
        </div>

        <div v-if="error" class="mb-4 border border-destructive/25 bg-destructive/[0.05] p-3 text-xs text-destructive">
          {{ error }}
        </div>

        <Tabs v-model="tab" class="gap-5">
          <TabsList variant="line" class="w-full justify-start overflow-x-auto border-b border-border bg-transparent px-0">
            <TabsTrigger value="overview" class="max-w-40 gap-2">
              <Activity class="size-3.5" />
              概览
            </TabsTrigger>
            <TabsTrigger value="access" class="max-w-44 gap-2">
              <KeyRound class="size-3.5" />
              访问策略
            </TabsTrigger>
            <TabsTrigger value="crypto" class="max-w-48 gap-2">
              <SlidersHorizontal class="size-3.5" />
              加密默认值
            </TabsTrigger>
            <TabsTrigger value="accounts" class="max-w-40 gap-2">
              <Users class="size-3.5" />
              账号
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" class="mt-0">
            <div class="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
              <section class="border border-border bg-card p-5 sm:p-6">
                <div class="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  <Server class="size-3.5 text-accent" />
                  Deployment posture
                </div>
                <h2 class="display-serif mt-5 text-3xl font-semibold tracking-[-0.05em]">默认安全，按需消耗。</h2>
                <p class="mt-3 max-w-xl text-xs leading-6 text-muted-foreground">
                  页面、字体和静态资源由 Cloudflare 静态资源直接返回，只有 <code>/api/*</code> 请求触发 Worker。
                  D1 存储账号哈希、设置与密文；管理员账号首次登录后强制更改密码。
                </p>
                <div class="mt-6 grid gap-px border border-border bg-border sm:grid-cols-3">
                  <div class="bg-card p-3">
                    <p class="text-[9px] uppercase tracking-[0.13em] text-muted-foreground">Paste TTL</p>
                    <p class="mt-2 text-sm">{{ formatHours(settingsDraft.pasteTtlHours) }}</p>
                  </div>
                  <div class="bg-card p-3">
                    <p class="text-[9px] uppercase tracking-[0.13em] text-muted-foreground">Payload max</p>
                    <p class="mt-2 text-sm">{{ formatBytes(settingsDraft.maxPasteBytes) }}</p>
                  </div>
                  <div class="bg-card p-3">
                    <p class="text-[9px] uppercase tracking-[0.13em] text-muted-foreground">Default KDF</p>
                    <p class="mt-2 text-sm">{{ ALGORITHM_META[settingsDraft.defaultAlgorithm].name }}</p>
                  </div>
                </div>
              </section>

              <section class="border border-border bg-card p-5 sm:p-6">
                <div class="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  <Settings2 class="size-3.5 text-accent" />
                  Account identity
                </div>
                <div class="mt-5 space-y-4 text-xs">
                  <div class="flex items-center justify-between border-b border-border pb-3">
                    <span class="text-muted-foreground">Username</span>
                    <span>{{ user.username }}</span>
                  </div>
                  <div class="flex items-center justify-between border-b border-border pb-3">
                    <span class="text-muted-foreground">Role</span>
                    <span class="text-accent">Administrator</span>
                  </div>
                  <div class="flex items-center justify-between border-b border-border pb-3">
                    <span class="text-muted-foreground">Password hash</span>
                    <span>Argon2id</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <span class="text-muted-foreground">Identity mutability</span>
                    <span>Immutable</span>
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
                    <h2 class="text-base font-semibold tracking-[-0.025em]">开放注册</h2>
                    <p class="mt-2 max-w-sm text-[10px] leading-5 text-muted-foreground">允许访客创建普通账号。关闭后仅现有账号可以登录。</p>
                  </div>
                  <Switch v-model="settingsDraft.registrationEnabled" />
                </div>
              </div>
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">允许游客创建</h2>
                    <p class="mt-2 max-w-sm text-[10px] leading-5 text-muted-foreground">关闭后只有已登录用户能创建剪贴板。</p>
                  </div>
                  <Switch v-model="settingsDraft.guestPasteEnabled" />
                </div>
              </div>
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">允许 DEK 直接分享</h2>
                    <p class="mt-2 max-w-sm text-[10px] leading-5 text-muted-foreground">允许创建无密码剪贴板，并为密码剪贴板生成不含密码的 DEK 直接分享链接。</p>
                  </div>
                  <Switch v-model="settingsDraft.passwordlessPasteEnabled" />
                </div>
              </div>
              <div class="bg-card p-5">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <h2 class="text-base font-semibold tracking-[-0.025em]">服务端零知识</h2>
                    <p class="mt-2 max-w-sm text-[10px] leading-5 text-muted-foreground">该属性由架构保证，无法在控制台关闭。</p>
                  </div>
                  <LockKeyhole class="size-4 text-accent" />
                </div>
              </div>
            </section>

            <section class="mt-5 grid gap-5 border border-border bg-card p-5 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="max-paste" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  单剪贴板上限 / KiB
                </Label>
                <Input id="max-paste" v-model.number="maxPasteKiB" type="number" min="16" max="2048" />
              </div>
              <div class="space-y-2">
                <Label for="ttl" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  过期时间 / 小时
                </Label>
                <Input id="ttl" v-model.number="settingsDraft.pasteTtlHours" type="number" min="0" max="8760" />
                <p class="text-[10px] leading-4 text-muted-foreground">填 0 表示永不过期；其他值范围为 1–8760 小时。</p>
              </div>
            </section>
          </TabsContent>

          <TabsContent value="crypto" class="mt-0">
            <section class="border border-border bg-card p-5 sm:p-6">
              <div class="grid gap-5 lg:grid-cols-[0.7fr_1.3fr] lg:items-end">
                <div>
                  <h2 class="display-serif text-3xl font-semibold tracking-[-0.04em]">创建页默认算法</h2>
                  <p class="mt-2 text-[10px] leading-5 text-muted-foreground">用户仍可在创建时覆盖算法和参数；管理员配置只提供默认值。</p>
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
                    <p class="mt-1 text-[9px] uppercase tracking-[0.12em] text-accent">OWASP baseline</p>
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
                    <p class="mt-1 text-[9px] uppercase tracking-[0.12em] text-accent">OWASP baseline</p>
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
                    <p class="mt-1 text-[9px] uppercase tracking-[0.12em] text-accent">OWASP baseline</p>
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

            <div class="mt-5 border border-border bg-background/70 p-4 text-[10px] leading-5 text-muted-foreground">
              OWASP 推荐值：Argon2id 19 MiB / t=2 / p=1；scrypt N=2^17 / r=8 / p=1；PBKDF2-HMAC-SHA-256 600,000 次迭代。密码链接默认使用这些参数，用户可在创建页调整。
            </div>
          </TabsContent>

          <TabsContent value="accounts" class="mt-0">
            <section class="border border-border bg-card">
              <div class="flex items-start justify-between gap-4 border-b border-border p-5">
                <div>
                  <h2 class="display-serif text-3xl font-semibold tracking-[-0.04em]">账号目录</h2>
                  <p class="mt-2 text-[10px] leading-5 text-muted-foreground">
                    账号 ID 与用户名不可变。控制台不提供改名、删除或角色覆盖操作，避免身份漂移。
                  </p>
                </div>
                <span class="border border-border px-2 py-1 text-[9px] uppercase tracking-wider text-muted-foreground">read only</span>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Username</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Password</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="account in users" :key="account.id">
                    <TableCell class="font-medium text-foreground">{{ account.username }}</TableCell>
                    <TableCell>
                      <span :class="account.role === 'admin' ? 'text-accent' : 'text-muted-foreground'">
                        {{ account.role }}
                      </span>
                    </TableCell>
                    <TableCell class="text-muted-foreground">{{ formatDate(account.createdAt) }}</TableCell>
                    <TableCell>
                      <span v-if="account.forcePasswordChange" class="text-accent">must change</span>
                      <span v-else class="text-muted-foreground">Argon2id / set</span>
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
