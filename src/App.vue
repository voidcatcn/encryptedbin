<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { AuthUser, PublicConfig } from '@shared/types'
import { cloneCryptoDefaults } from '@shared/crypto'
import { useI18n } from 'vue-i18n'
import { KeyRound } from '@lucide/vue'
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
    registrationEnabled: false,
    guestPasteEnabled: false,
    passwordlessPasteEnabled: true,
    maxPasteBytes: 262_144,
    pasteTtlHours: 168,
    defaultAlgorithm: 'argon2id',
    cryptoDefaults: cloneCryptoDefaults(),
    turnstileEnabled: true,
    turnstileSiteKey: null,
    turnstileConfigured: false,
  }
}

const { t, locale } = useI18n()
const booting = ref(true)
const config = ref<PublicConfig>(fallbackConfig())
const user = ref<AuthUser | null>(null)
const route = ref<RouteState>({ view: 'home', pasteId: '', initialPassword: '', publicKey: '' })
const authOpen = ref(false)
const passwordOpen = ref(false)

const activeView = computed(() => route.value.view)

watch(
  locale,
  (value) => {
    document.documentElement.lang = value
    document.title = t('meta.title')
    const description = document.querySelector('meta[name="description"]')
    description?.setAttribute('content', t('meta.description'))
  },
  { immediate: true },
)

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
  <a
    href="#main-content"
    class="fixed left-4 top-4 z-[100] -translate-y-24 bg-foreground px-4 py-3 text-sm text-background transition-transform focus:translate-y-0"
  >
    {{ $t('common.skipToContent') }}
  </a>

  <div v-if="booting" class="grid min-h-[100dvh] place-items-center bg-background">
    <div class="text-center">
      <div class="relative mx-auto grid size-14 place-items-center border border-border bg-card text-foreground">
        <span class="font-heading text-2xl font-semibold">E</span>
        <span class="absolute -right-1.5 -top-1.5 size-3 rounded-full bg-accent" />
      </div>
      <p class="mt-6 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{{ $t('boot.title') }}</p>
      <div class="mx-auto mt-4 h-px w-44 overflow-hidden bg-border">
        <div class="h-full w-1/3 animate-[signal-pulse_1.2s_ease-in-out_infinite] bg-accent" />
      </div>
    </div>
  </div>

  <div v-else class="min-h-[100dvh] bg-background">
    <SiteHeader
      :user="user"
      :active="activeView"
      @home="navigate('home')"
      @create="navigate('create')"
      @login="authOpen = true"
      @console="navigate('console')"
      @logout="logout"
    />

    <div id="main-content" tabindex="-1">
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

      <main v-else class="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-4xl place-items-center px-4 py-16 sm:px-6">
        <div class="w-full border border-border bg-card p-8 text-center shadow-[0_20px_50px_rgba(71,57,38,0.08)] sm:p-14">
          <div class="mx-auto grid size-12 place-items-center border border-accent/30 bg-accent/[0.06] text-accent">
            <KeyRound class="size-5" />
          </div>
          <h1 class="display-serif mt-5 text-4xl font-semibold tracking-[-0.03em]">{{ $t('admin.adminRequiredTitle') }}</h1>
          <p class="mt-3 text-sm leading-7 text-muted-foreground">{{ $t('admin.adminRequiredBody') }}</p>
          <Button class="mt-7 bg-accent text-accent-foreground hover:bg-accent/90" @click="authOpen = true">
            {{ $t('auth.loginTab') }}
          </Button>
        </div>
      </main>
    </div>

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
