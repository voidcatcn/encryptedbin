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
      class="max-w-md border-red-300/20 bg-[#11130f] p-0 sm:max-w-md"
      @escape-key-down.prevent
    >
      <div class="border-b border-red-300/15 bg-red-400/[0.035] p-5">
        <div class="mb-4 flex size-9 items-center justify-center border border-red-300/30 text-red-300">
          <ShieldAlert class="size-4" />
        </div>
        <DialogHeader class="space-y-1 text-left">
          <DialogTitle class="text-xl tracking-[-0.04em]">首次进入必须更改密码</DialogTitle>
          <DialogDescription class="text-xs leading-5 text-muted-foreground">
            当前账号仍在使用部署初始密码。完成更改前，管理控制台保持锁定。
          </DialogDescription>
        </DialogHeader>
      </div>

      <form class="space-y-4 p-5" @submit.prevent="submit">
        <div class="space-y-2">
          <Label for="current-password" class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            当前密码
          </Label>
          <Input id="current-password" v-model="currentPassword" type="password" autocomplete="current-password" class="h-10 bg-black/20" />
        </div>
        <div class="space-y-2">
          <Label for="new-password" class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            新密码
          </Label>
          <Input id="new-password" v-model="newPassword" type="password" autocomplete="new-password" class="h-10 bg-black/20" />
          <p class="text-[10px] text-muted-foreground">至少 12 个字符，新密码将使用 Argon2id 重新哈希。</p>
        </div>
        <div class="space-y-2">
          <Label for="confirm-password" class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            确认新密码
          </Label>
          <Input id="confirm-password" v-model="confirmPassword" type="password" autocomplete="new-password" class="h-10 bg-black/20" />
        </div>

        <div v-if="error" class="border border-red-400/25 bg-red-400/[0.06] p-3 text-xs leading-5 text-red-300">
          {{ error }}
        </div>

        <Button type="submit" class="h-10 w-full" :disabled="loading">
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
