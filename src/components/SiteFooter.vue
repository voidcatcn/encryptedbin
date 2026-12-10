<script setup lang="ts">
import LogoMark from './LogoMark.vue'

const emit = defineEmits<{ home: [] }>()
</script>

<template>
  <footer class="border-t border-border bg-card/45">
    <div class="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10">
      <div class="grid gap-10 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <button type="button" @click="emit('home')">
            <LogoMark />
          </button>
          <p class="mt-5 max-w-lg text-sm leading-7 text-muted-foreground">
            一个不托管密钥的加密剪贴板。明文、剪贴板密码与内容密钥都留在浏览器里，
            Cloudflare Worker 只处理密文和账号鉴权。
          </p>
        </div>
        <nav class="flex flex-wrap gap-x-6 gap-y-3 text-xs text-muted-foreground">
          <a href="/#architecture" class="transition-colors hover:text-foreground">工作方式</a>
          <a href="/#security" class="transition-colors hover:text-foreground">安全模型</a>
          <a href="/?view=create" class="transition-colors hover:text-foreground">创建剪贴板</a>
          <span class="text-accent">MPL-2.0</span>
        </nav>
      </div>

      <div class="mt-10 flex flex-col gap-2 border-t border-border pt-5 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>EncryptedBin / built for the browser</span>
        <span class="font-mono">no telemetry · no plaintext · no key escrow</span>
      </div>
    </div>
  </footer>
</template>
