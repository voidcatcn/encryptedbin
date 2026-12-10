<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AuthUser, PublicConfig } from '@shared/types'
import { Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { api } from '@/lib/api'
import { useApiError } from '@/composables/useApiError'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

const props = defineProps<{
  open: boolean
  config: PublicConfig
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  success: [user: AuthUser]
}>()

const { t } = useI18n()
const apiError = useApiError()
const mode = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const error = ref('')

const canRegister = computed(() => props.config.registrationEnabled)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    error.value = ''
    loading.value = false
    password.value = ''
  },
)

function setOpen(value: boolean): void {
  if (!loading.value) emit('update:open', value)
}

async function submit(): Promise<void> {
  error.value = ''
  if (!username.value.trim() || !password.value) {
    error.value = t('auth.fillRequired')
    return
  }

  loading.value = true
  try {
    const result = mode.value === 'login'
      ? await api.login({ username: username.value, password: password.value })
      : await api.register({ username: username.value, password: password.value })
    emit('success', result.user)
    emit('update:open', false)
    password.value = ''
  } catch (cause) {
    error.value = apiError(cause)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="setOpen">
    <DialogContent class="max-w-md border-border bg-popover p-0 shadow-[0_30px_80px_rgba(61,45,28,0.22)] sm:max-w-md">
      <div class="border-b border-border bg-card p-6">
        <div class="mb-5 flex items-start justify-between">
          <div class="grid size-10 place-items-center bg-foreground text-background">
            <LockKeyhole class="size-4" />
          </div>
          <span class="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">{{ $t('auth.accessLabel') }}</span>
        </div>
        <DialogHeader class="space-y-1.5 text-left">
          <DialogTitle class="display-serif text-3xl font-semibold tracking-[-0.05em]">{{ $t('auth.title') }}</DialogTitle>
          <DialogDescription class="text-xs leading-6 text-muted-foreground">
            {{ $t('auth.description') }}
          </DialogDescription>
        </DialogHeader>
      </div>

      <div class="p-6">
        <Tabs v-model="mode" class="gap-5">
          <TabsList class="w-full border border-border bg-muted/60">
            <TabsTrigger value="login">{{ $t('auth.loginTab') }}</TabsTrigger>
            <TabsTrigger value="register" :disabled="!canRegister">{{ $t('auth.registerTab') }}</TabsTrigger>
          </TabsList>

          <form class="space-y-4" @submit.prevent="submit">
            <div class="space-y-2">
              <Label for="auth-username" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {{ $t('auth.username') }}
              </Label>
              <Input
                id="auth-username"
                v-model="username"
                autocomplete="username"
                placeholder="your_handle"
                class="h-10 bg-background"
              />
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <Label for="auth-password" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  {{ $t('auth.password') }}
                </Label>
                <button
                  type="button"
                  class="text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? $t('auth.hide') : $t('auth.show') }}
                </button>
              </div>
              <div class="relative">
                <Input
                  id="auth-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                  placeholder="••••••••••••"
                  class="h-10 bg-background pr-10"
                />
                <component
                  :is="showPassword ? EyeOff : Eye"
                  class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
              </div>
              <p v-if="mode === 'register'" class="text-[10px] leading-5 text-muted-foreground">
                {{ $t('auth.registerHint') }}
              </p>
            </div>

            <div v-if="error" class="border border-destructive/25 bg-destructive/[0.05] p-3 text-xs leading-5 text-destructive">
              {{ error }}
            </div>

            <Button
              type="submit"
              class="h-10 w-full bg-accent text-accent-foreground hover:bg-accent/90"
              :disabled="loading || (mode === 'register' && !canRegister)"
            >
              <LoaderCircle v-if="loading" class="animate-spin" />
              <ShieldCheck v-else />
              {{ mode === 'login' ? $t('auth.submitLogin') : $t('auth.submitRegister') }}
            </Button>

            <p v-if="!canRegister" class="text-center text-[10px] leading-5 text-muted-foreground">
              {{ $t('auth.registrationClosed') }}
            </p>
          </form>
        </Tabs>
      </div>
    </DialogContent>
  </Dialog>
</template>
