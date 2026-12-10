<script setup lang="ts">
import { ref } from 'vue'
import type { AuthUser } from '@shared/types'
import { LoaderCircle, LockKeyhole, LogOut, ShieldAlert } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { api } from '@/lib/api'
import { useApiError } from '@/composables/useApiError'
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

const { t } = useI18n()
const apiError = useApiError()
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')

async function submit(): Promise<void> {
  error.value = ''
  if (!currentPassword.value || !newPassword.value) {
    error.value = t('changePassword.fillRequired')
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = t('changePassword.mismatch')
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
    error.value = apiError(cause)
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
          <span class="font-mono text-[9px] uppercase tracking-[0.15em] text-accent">{{ $t('changePassword.action') }}</span>
        </div>
        <DialogHeader class="space-y-1.5 text-left">
          <DialogTitle class="display-serif text-3xl font-semibold tracking-[-0.05em]">{{ $t('changePassword.title') }}</DialogTitle>
          <DialogDescription class="text-xs leading-6 text-muted-foreground">
            {{ $t('changePassword.description') }}
          </DialogDescription>
        </DialogHeader>
      </div>

      <form class="space-y-4 p-6" @submit.prevent="submit">
        <div class="space-y-2">
          <Label for="current-password" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {{ $t('changePassword.currentPassword') }}
          </Label>
          <Input id="current-password" v-model="currentPassword" type="password" autocomplete="current-password" class="h-10 bg-background" />
        </div>
        <div class="space-y-2">
          <Label for="new-password" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {{ $t('changePassword.newPassword') }}
          </Label>
          <Input id="new-password" v-model="newPassword" type="password" autocomplete="new-password" class="h-10 bg-background" />
          <p class="text-[10px] leading-5 text-muted-foreground">{{ $t('changePassword.newPasswordHint') }}</p>
        </div>
        <div class="space-y-2">
          <Label for="confirm-password" class="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {{ $t('changePassword.confirmPassword') }}
          </Label>
          <Input id="confirm-password" v-model="confirmPassword" type="password" autocomplete="new-password" class="h-10 bg-background" />
        </div>

        <div v-if="error" class="border border-destructive/25 bg-destructive/[0.05] p-3 text-xs leading-5 text-destructive">
          {{ error }}
        </div>

        <Button type="submit" class="h-10 w-full bg-accent text-accent-foreground hover:bg-accent/90" :disabled="loading">
          <LoaderCircle v-if="loading" class="animate-spin" />
          <LockKeyhole v-else />
          {{ $t('changePassword.submit') }}
        </Button>

        <DialogFooter class="sm:justify-center">
          <Button type="button" variant="ghost" class="text-xs text-muted-foreground" @click="emit('logout')">
            <LogOut />
            {{ $t('changePassword.logout') }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
