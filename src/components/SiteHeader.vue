<script setup lang="ts">
import type { AuthUser } from '@shared/types'
import { LogIn, LogOut, Plus, Settings2, SquareTerminal, UserRound } from '@lucide/vue'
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

const emit = defineEmits<{
  home: []
  create: []
  login: []
  console: []
  logout: []
}>()
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-white/10 bg-[#090a08]/85 backdrop-blur-xl">
    <div class="mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:px-10">
      <button type="button" class="shrink-0" aria-label="返回首页" @click="emit('home')">
        <LogoMark />
      </button>

      <nav class="hidden items-center gap-6 text-[11px] uppercase tracking-[0.16em] text-muted-foreground md:flex">
        <a href="/#architecture" class="transition-colors hover:text-foreground">架构</a>
        <a href="/#security" class="transition-colors hover:text-foreground">安全模型</a>
        <span class="inline-flex items-center gap-1.5 text-[#c9ff45]">
          <span class="size-1.5 animate-pulse rounded-full bg-[#c9ff45]" />
          API online
        </span>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <Button
          variant="ghost"
          class="hidden text-[11px] uppercase tracking-[0.08em] sm:inline-flex"
          :disabled="active === 'create'"
          @click="emit('create')"
        >
          <Plus />
          新建
        </Button>

        <DropdownMenu v-if="user">
          <DropdownMenuTrigger as-child>
            <Button variant="outline" class="gap-2 border-white/15 bg-white/[0.025]">
              <UserRound />
              <span class="max-w-28 truncate">{{ user.username }}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-52 rounded-none border-white/10 bg-[#151711]">
            <DropdownMenuLabel class="space-y-1">
              <span class="block text-xs text-foreground">{{ user.username }}</span>
              <span class="block text-[10px] font-normal uppercase tracking-wider text-muted-foreground">
                {{ user.role === 'admin' ? 'Administrator' : 'Member' }}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              v-if="user.role === 'admin'"
              class="gap-2 text-xs"
              @select="emit('console')"
            >
              <SquareTerminal />
              管理控制台
            </DropdownMenuItem>
            <DropdownMenuItem class="gap-2 text-xs" @select="emit('logout')">
              <LogOut />
              退出登录
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button v-else variant="outline" class="border-white/15 bg-white/[0.025]" @click="emit('login')">
          <LogIn />
          登录
        </Button>

        <Button class="hidden sm:inline-flex" @click="emit('create')">
          创建剪贴板
        </Button>

        <Button
          v-if="user?.role === 'admin'"
          size="icon"
          variant="ghost"
          class="md:hidden"
          aria-label="管理控制台"
          @click="emit('console')"
        >
          <Settings2 />
        </Button>
      </div>
    </div>
  </header>
</template>
