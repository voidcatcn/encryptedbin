<script setup lang="ts">
import type { AuthUser } from '@shared/types'
import { ArrowUpRight, Check, Languages, LogIn, LogOut, Plus, Settings2, UserRound } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { setLocale, type AppLocale } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import LogoMark from './LogoMark.vue'

defineProps<{
  user: AuthUser | null
  active: 'home' | 'create' | 'console' | 'paste'
}>()

const { locale } = useI18n()
const languages: Array<{ value: AppLocale; label: string }> = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en-US', label: 'English' },
  { value: 'ja-JP', label: '日本語' },
  { value: 'ko-KR', label: '한국어' },
  { value: 'es-ES', label: 'Español' },
  { value: 'fr-FR', label: 'Français' },
]

async function changeLocale(value: AppLocale): Promise<void> {
  await setLocale(value)
}

const emit = defineEmits<{
  home: []
  create: []
  login: []
  console: []
  logout: []
}>()
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
    <div class="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:gap-8 sm:px-6 lg:px-10">
      <button type="button" class="flex min-h-11 shrink-0 items-center py-1" :aria-label="$t('common.backHome')" @click="emit('home')">
        <LogoMark />
      </button>

      <nav class="hidden items-center gap-7 text-xs text-muted-foreground md:flex">
        <a href="/#architecture" class="transition-colors hover:text-foreground">{{ $t('nav.howItWorks') }}</a>
        <a href="/#security" class="transition-colors hover:text-foreground">{{ $t('nav.security') }}</a>
        <button
          type="button"
          class="relative pb-1 transition-colors hover:text-foreground"
          :class="active === 'create' ? 'text-foreground' : ''"
          @click="emit('create')"
        >
          {{ $t('nav.newPaste') }}
          <span v-if="active === 'create'" class="absolute inset-x-0 -bottom-px h-px bg-accent" />
        </button>
        <button
          v-if="user?.role === 'admin'"
          type="button"
          class="relative pb-1 transition-colors hover:text-foreground"
          :class="active === 'console' ? 'text-foreground' : ''"
          @click="emit('console')"
        >
          {{ $t('nav.console') }}
          <span v-if="active === 'console'" class="absolute inset-x-0 -bottom-px h-px bg-accent" />
        </button>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="ghost" size="icon" class="size-11 sm:h-9 sm:w-auto sm:px-3" :aria-label="$t('common.language')">
              <Languages />
              <span class="hidden sm:inline">{{ $t('common.language') }}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-44 rounded-none border-border bg-popover">
            <DropdownMenuLabel class="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {{ $t('common.language') }}
            </DropdownMenuLabel>
            <DropdownMenuItem
              v-for="language in languages"
              :key="language.value"
              class="gap-2 text-xs"
              @select="changeLocale(language.value)"
            >
              <Check v-if="locale === language.value" class="size-3.5 text-accent" />
              <span v-else class="size-3.5" />
              {{ language.label }}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu v-if="user">
          <DropdownMenuTrigger as-child>
            <Button variant="outline" class="h-11 gap-2 border-border bg-card/50 sm:h-9" :aria-label="user.username">
              <UserRound />
              <span class="hidden max-w-28 truncate sm:inline">{{ user.username }}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-56 rounded-none border-border bg-popover">
            <DropdownMenuLabel class="space-y-1">
              <span class="block text-xs text-foreground">{{ user.username }}</span>
              <span class="block text-[10px] font-normal text-muted-foreground">
                {{ user.role === 'admin' ? $t('common.admin') : $t('common.user') }}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem v-if="user.role === 'admin'" class="gap-2 text-xs" @select="emit('console')">
              <Settings2 />
              {{ $t('nav.manageConsole') }}
            </DropdownMenuItem>
            <DropdownMenuItem class="gap-2 text-xs" @select="emit('logout')">
              <LogOut />
              {{ $t('common.logout') }}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          v-else
          variant="ghost"
          size="icon"
          class="size-11 sm:h-9 sm:w-auto sm:px-3"
          :aria-label="$t('common.login')"
          @click="emit('login')"
        >
          <LogIn />
          <span class="hidden sm:inline">{{ $t('common.login') }}</span>
        </Button>

        <Button
          size="icon"
          class="size-11 bg-accent text-accent-foreground hover:bg-accent/90 sm:h-9 sm:w-auto sm:px-3"
          :aria-label="$t('common.create')"
          @click="emit('create')"
        >
          <Plus />
          <span class="hidden sm:inline">{{ $t('common.create') }}</span>
          <ArrowUpRight class="hidden opacity-70 sm:block" />
        </Button>
      </div>
    </div>
  </header>
</template>
