<script setup lang="ts">
import { ArrowUpRight, ShieldCheck } from '@lucide/vue'
import LogoMark from './LogoMark.vue'

const emit = defineEmits<{ home: [] }>()
</script>

<template>
  <footer class="border-t border-white/10 bg-[#090a08]">
    <div class="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
      <div class="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <button type="button" @click="emit('home')">
            <LogoMark />
          </button>
          <p class="mt-4 max-w-md text-[10px] leading-5 text-muted-foreground">
            一个完全加密的剪贴板。明文、剪贴板密码与内容密钥都不离开浏览器。Cloudflare Worker 只处理密文和账号鉴权。
          </p>
        </div>
        <div class="flex flex-wrap gap-x-6 gap-y-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          <span class="inline-flex items-center gap-1.5"><ShieldCheck class="size-3 text-[#c9ff45]" /> zero knowledge</span>
          <a href="/#architecture" class="inline-flex items-center gap-1 hover:text-foreground">architecture <ArrowUpRight class="size-3" /></a>
          <span>MPL-2.0</span>
        </div>
      </div>
      <div class="mt-8 flex flex-col gap-2 border-t border-white/10 pt-4 text-[9px] uppercase tracking-[0.12em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>EncryptedBin / built for the browser</span>
        <span>no telemetry · no plaintext · no key escrow</span>
      </div>
    </div>
  </footer>
</template>
