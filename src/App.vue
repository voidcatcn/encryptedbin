<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { AuthUser, PublicConfig } from '@shared/types'
import { cloneCryptoDefaults } from '@shared/crypto'
import { KeyRound, LockKeyhole } from '@lucide/vue'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import AdminConsole from '@/components/AdminConsole.vue'
import AuthDialog from '@/components/AuthDialog.vue'
import ChangePasswordDialog from '@/components/ChangePasswordDialog.vue'
import CreatePasteView from '@/components/CreatePasteView.vue'
import LandingView from '@/components/LandingView.vue'
import PasteView from '@/components/PasteView.vue'
import SiteFooter from '@/components/SiteFooter.vue'
import SiteHeader from '@/components/SiteHeader.vue'

type ViewName = 'home' | 'create' | 'console' | 'paste'

interface RouteState {
  view: ViewName
  pasteId: string
  initialPassword: string
  publicKey: string
}

function fallbackConfig(): PublicConfig {
  return {
    registrationEnabled: true,
    guestPasteEnabled: true,
    passwordlessPasteEnabled: true,
    maxPasteBytes: 262_144,
    pasteTtlHours: 168,
    defaultAlgorithm: 'argon2id',
    cryptoDefaults: cloneCryptoDefaults(),
  }
}

const booting = ref(true)
const config = ref<PublicConfig>(fallbackConfig())
const user = ref<AuthUser | null>(null)
const route = ref<RouteState>({ view: 'home', pasteId: '', initialPassword: '', publicKey: '' })
const authOpen = ref(false)
const passwordOpen = ref(false)

const activeView = computed(() => route.value.view)

onMounted(async () => {
  window.addEventListener('popstate', syncRoute)
  syncRoute()

  const [nextConfig, nextMe] = await Promise.all([
    api.getConfig().catch(() => fallbackConfig()),
    api.getMe().catch(() => ({ user: null })),
  ])
  config.value = nextConfig
  user.value = nextMe.user
  if (user.value?.forcePasswordChange) passwordOpen.value = true
  booting.value = false
})

onUnmounted(() => {
  window.removeEventListener('popstate', syncRoute)
})

watch(
  () => user.value?.forcePasswordChange,
  (required) => {
    passwordOpen.value = Boolean(required)
  },
)

function syncRoute(): void {
  const params = new URLSearchParams(window.location.search)
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/u, ''))
  const pasteId = params.get('id') ?? ''

  if (pasteId) {
    route.value = {
      view: 'paste',
      pasteId,
      initialPassword: params.get('password') ?? '',
      publicKey: fragment.get('k') ?? '',
    }
    return
  }

  route.value = {
    view: params.get('console') === '1' ? 'console' : params.get('view') === 'create' ? 'create' : 'home',
    pasteId: '',
    initialPassword: '',
    publicKey: '',
  }
}

function navigate(view: 'home' | 'create' | 'console'): void {
  const path = view === 'home' ? '/' : view === 'create' ? '/?view=create' : '/?console=1'
  window.history.pushState({}, '', path)
  syncRoute()
  window.scrollTo({ top: 0, behavior: 'auto' })
}

function handleAuthSuccess(nextUser: AuthUser): void {
  user.value = nextUser
  authOpen.value = false
  if (nextUser.role === 'admin' && !nextUser.forcePasswordChange) {
    navigate('console')
  }
}

function handlePasswordChanged(nextUser: AuthUser): void {
  user.value = nextUser
  passwordOpen.value = false
  if (nextUser.role === 'admin') navigate('console')
}

async function logout(): Promise<void> {
  try {
    await api.logout()
  } finally {
    user.value = null
    passwordOpen.value = false
    navigate('home')
  }
}
</script>

<template>
  <div v-if="booting" class="grid min-h-screen place-items-center bg-[#090a08]">
    <div class="text-center">
      <div class="mx-auto grid size-12 place-items-center border border-[#c9ff45]/30 bg-[#c9ff45]/[0.05] text-[#c9ff45]">
        <LockKeyhole class="size-5" />
      </div>
      <p class="mt-5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Booting local cipher</p>
      <div class="mx-auto mt-4 h-px w-40 overflow-hidden bg-white/10">
        <div class="h-full w-1/3 animate-[signal-pulse_1.2s_ease-in-out_infinite] bg-[#c9ff45]" />
      </div>
    </div>
  </div>

  <div v-else class="min-h-screen bg-background">
    <SiteHeader
      :user="user"
      :active="activeView"
      @home="navigate('home')"
      @create="navigate('create')"
      @login="authOpen = true"
      @console="navigate('console')"
      @logout="logout"
    />

    <LandingView
      v-if="route.view === 'home'"
      @create="navigate('create')"
      @login="authOpen = true"
    />

    <CreatePasteView
      v-else-if="route.view === 'create'"
      :config="config"
      :user="user"
      @back="navigate('home')"
      @login="authOpen = true"
    />

    <PasteView
      v-else-if="route.view === 'paste'"
      :id="route.pasteId"
      :initial-password="route.initialPassword"
      :public-key="route.publicKey"
      @back="navigate('home')"
      @create="navigate('create')"
    />

    <AdminConsole
      v-else-if="route.view === 'console' && user"
      :user="user"
      @back="navigate('home')"
    />

    <main v-else class="mx-auto grid min-h-[calc(100vh-4rem)] max-w-4xl place-items-center px-4 py-16 sm:px-6">
      <div class="w-full border border-white/10 bg-[#0d0f0b] p-8 text-center sm:p-14">
        <div class="mx-auto grid size-12 place-items-center border border-[#c9ff45]/30 bg-[#c9ff45]/[0.05] text-[#c9ff45]">
          <KeyRound class="size-5" />
        </div>
        <h1 class="mt-5 text-3xl tracking-[-0.055em]">需要管理员登录</h1>
        <p class="mt-3 text-xs leading-6 text-muted-foreground">控制台只对管理员账号开放。</p>
        <Button class="mt-7" @click="authOpen = true">
          <LoaderCircle v-if="false" />
          登录管理员账号
        </Button>
      </div>
    </main>

    <SiteFooter @home="navigate('home')" />

    <AuthDialog
      v-model:open="authOpen"
      :config="config"
      @success="handleAuthSuccess"
    />

    <ChangePasswordDialog
      v-if="user"
      :open="passwordOpen"
      :user="user"
      @changed="handlePasswordChanged"
      @logout="logout"
    />
  </div>
</template>
