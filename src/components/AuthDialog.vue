<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AuthUser, PublicConfig } from '@shared/types'
import { Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck } from '@lucide/vue'
import { api, ApiClientError } from '@/lib/api'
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
    error.value = '请填写用户名和密码'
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
    error.value = cause instanceof ApiClientError ? cause.message : '操作失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="setOpen">
    <DialogContent class="max-w-md border-white/10 bg-[#11130f] p-0 sm:max-w-md">
      <div class="border-b border-white/10 bg-[#151711] p-5">
        <div class="mb-4 flex size-9 items-center justify-center border border-[#c9ff45]/40 bg-[#c9ff45]/10 text-[#c9ff45]">
          <LockKeyhole class="size-4" />
        </div>
        <DialogHeader class="space-y-1 text-left">
          <DialogTitle class="text-xl tracking-[-0.04em]">进入控制区</DialogTitle>
          <DialogDescription class="text-xs leading-5 text-muted-foreground">
            账号密码使用 Argon2id 哈希。登录只验证身份，不参与剪贴板解密。
          </DialogDescription>
        </DialogHeader>
      </div>

      <div class="p-5">
        <Tabs v-model="mode" class="gap-4">
          <TabsList class="w-full border border-white/10 bg-black/20">
            <TabsTrigger value="login">登录</TabsTrigger>
            <TabsTrigger value="register" :disabled="!canRegister">注册</TabsTrigger>
          </TabsList>

          <form class="space-y-4" @submit.prevent="submit">
            <div class="space-y-2">
              <Label for="auth-username" class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Username
              </Label>
              <Input
                id="auth-username"
                v-model="username"
                autocomplete="username"
                placeholder="your_handle"
                class="h-10 bg-black/20"
              />
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <Label for="auth-password" class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Password
                </Label>
                <button
                  type="button"
                  class="text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? '隐藏' : '显示' }}
                </button>
              </div>
              <div class="relative">
                <Input
                  id="auth-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                  placeholder="••••••••••••"
                  class="h-10 bg-black/20 pr-10"
                />
                <component
                  :is="showPassword ? EyeOff : Eye"
                  class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
              </div>
              <p v-if="mode === 'register'" class="text-[10px] leading-4 text-muted-foreground">
                密码至少 12 个字符；用户名创建后不可修改。
              </p>
            </div>

            <div v-if="error" class="border border-red-400/25 bg-red-400/[0.06] p-3 text-xs leading-5 text-red-300">
              {{ error }}
            </div>

            <Button type="submit" class="h-10 w-full" :disabled="loading || (mode === 'register' && !canRegister)">
              <LoaderCircle v-if="loading" class="animate-spin" />
              <ShieldCheck v-else />
              {{ mode === 'login' ? '验证并登录' : '创建账号' }}
            </Button>

            <p v-if="!canRegister" class="text-center text-[10px] leading-4 text-muted-foreground">
              管理员已关闭公开注册。你仍可使用已有账号登录。
            </p>
          </form>
        </Tabs>
      </div>
    </DialogContent>
  </Dialog>
</template>
