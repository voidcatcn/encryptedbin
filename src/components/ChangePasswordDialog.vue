<script setup lang="ts">
import { ref } from 'vue'
import type { AuthUser } from '@shared/types'
import { LoaderCircle, LockKeyhole, LogOut, ShieldAlert } from '@lucide/vue'
import { api, ApiClientError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

defineProps<{
  open: boolean
  user: AuthUser
}>()

const emit = defineEmits<{
  changed: [user: AuthUser]
  logout: []
}>()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')

async function submit(): Promise<void> {
  error.value = ''
  if (!currentPassword.value || !newPassword.value) {
    error.value = '请填写当前密码和新密码'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = '两次输入的新密码不一致'
    return
  }

  loading.value = true
  try {
    const result = await api.changePassword({
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
    })
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    emit('changed', result.user)
  } catch (cause) {
    error.value = cause instanceof ApiClientError ? cause.message : '密码更新失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="() => undefined">
    <DialogContent
      :show-close-button="false"
      class="max-w-md border-border bg-popover p-0 shadow-[0_30px_80px_rgba(61,45,28,0.24)] sm:max-w-md"
      @escape-key-down.prevent
    >
      <div class="border-b border-accent/20 bg-accent/[0.055] p-6">
        <div class="mb-5 flex items-start justify-between">
          <div class="grid size-10 place-items-center border border-accent/35 text-accent">
            <ShieldAlert class="size-4" />
          </div>
          <span class="font-mono text-[9px] uppercase tracking-[0.15em] text-accent">Required action</span>
        </div>
        <DialogHeader class="space-y-1.5 text-left">
          <DialogTitle class="display-serif text-3xl font-semibold tracking-[-0.05em]">首次进入必须更改密码</DialogTitle>
          <DialogDescription class="text-xs leading-6 text-muted-foreground">
            当前账号仍在使用部署初始密码。完成更改前，管理控制台保持锁定。
          </DialogDescription>
        </DialogHeader>
      </div>

      <form class="space-y-4 p-6" @submit.prevent="submit">
        <div class="space-y-2">
          <Label for="current-password" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            当前密码
          </Label>
          <Input id="current-password" v-model="currentPassword" type="password" autocomplete="current-password" class="h-10 bg-background" />
        </div>
        <div class="space-y-2">
          <Label for="new-password" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            新密码
          </Label>
          <Input id="new-password" v-model="newPassword" type="password" autocomplete="new-password" class="h-10 bg-background" />
          <p class="text-[10px] leading-5 text-muted-foreground">至少 12 个字符，新密码将使用 Argon2id 重新哈希。</p>
        </div>
        <div class="space-y-2">
          <Label for="confirm-password" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            确认新密码
          </Label>
          <Input id="confirm-password" v-model="confirmPassword" type="password" autocomplete="new-password" class="h-10 bg-background" />
        </div>

        <div v-if="error" class="border border-destructive/25 bg-destructive/[0.05] p-3 text-xs leading-5 text-destructive">
          {{ error }}
        </div>

        <Button type="submit" class="h-10 w-full bg-accent text-accent-foreground hover:bg-accent/90" :disabled="loading">
          <LoaderCircle v-if="loading" class="animate-spin" />
          <LockKeyhole v-else />
          更新密码并继续
        </Button>

        <DialogFooter class="sm:justify-center">
          <Button type="button" variant="ghost" class="text-xs text-muted-foreground" @click="emit('logout')">
            <LogOut />
            退出当前账号
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
