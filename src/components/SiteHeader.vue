<script setup lang="ts">
import type { AuthUser } from '@shared/types'
import { ArrowUpRight, LogIn, LogOut, Plus, Settings2, UserRound } from '@lucide/vue'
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
  <header class="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
    <div class="mx-auto flex h-16 max-w-[1440px] items-center gap-8 px-4 sm:px-6 lg:px-10">
      <button type="button" class="shrink-0" aria-label="返回首页" @click="emit('home')">
        <LogoMark />
      </button>

      <nav class="hidden items-center gap-7 text-xs text-muted-foreground md:flex">
        <a href="/#architecture" class="transition-colors hover:text-foreground">工作方式</a>
        <a href="/#security" class="transition-colors hover:text-foreground">安全模型</a>
        <button
          type="button"
          class="relative pb-1 transition-colors hover:text-foreground"
          :class="active === 'create' ? 'text-foreground' : ''"
          @click="emit('create')"
        >
          新建
          <span v-if="active === 'create'" class="absolute inset-x-0 -bottom-px h-px bg-accent" />
        </button>
        <button
          v-if="user?.role === 'admin'"
          type="button"
          class="relative pb-1 transition-colors hover:text-foreground"
          :class="active === 'console' ? 'text-foreground' : ''"
          @click="emit('console')"
        >
          控制台
          <span v-if="active === 'console'" class="absolute inset-x-0 -bottom-px h-px bg-accent" />
        </button>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <DropdownMenu v-if="user">
          <DropdownMenuTrigger as-child>
            <Button variant="outline" class="gap-2 border-border bg-card/50">
              <UserRound />
              <span class="max-w-28 truncate">{{ user.username }}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-56 rounded-none border-border bg-popover">
            <DropdownMenuLabel class="space-y-1">
              <span class="block text-xs text-foreground">{{ user.username }}</span>
              <span class="block text-[10px] font-normal text-muted-foreground">
                {{ user.role === 'admin' ? '管理员账号' : '普通账号' }}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem v-if="user.role === 'admin'" class="gap-2 text-xs" @select="emit('console')">
              <Settings2 />
              管理控制台
            </DropdownMenuItem>
            <DropdownMenuItem class="gap-2 text-xs" @select="emit('logout')">
              <LogOut />
              退出登录
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button v-else variant="ghost" class="text-xs" @click="emit('login')">
          <LogIn />
          登录
        </Button>

        <Button
          class="bg-accent px-2.5 text-accent-foreground hover:bg-accent/90 sm:px-3"
          @click="emit('create')"
        >
          <Plus />
          <span class="hidden sm:inline">创建剪贴板</span>
          <ArrowUpRight class="hidden opacity-70 sm:block" />
        </Button>
      </div>
    </div>
  </header>
</template>
