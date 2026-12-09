<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  ArrowRight,
  Braces,
  Check,
  Cpu,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Terminal,
} from '@lucide/vue'
import { Button } from '@/components/ui/button'

const emit = defineEmits<{
  create: []
  login: []
}>()

const cipherText = ref('0x8F2A9C1E')
const finalized = ref(false)
let timer: number | undefined
let frame = 0

const statusLabel = computed(() => (finalized.value ? 'CIPHERTEXT SEALED' : 'ENCRYPTING LOCALLY'))

onMounted(() => {
  const alphabet = '0123456789ABCDEF'
  timer = window.setInterval(() => {
    frame += 1
    cipherText.value = Array.from({ length: 18 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')
    if (frame > 9) {
      cipherText.value = 'A7F39C0E51D8B462FA'
      finalized.value = true
      window.clearInterval(timer)
    }
  }, 90)
})

onUnmounted(() => {
  if (timer) window.clearInterval(timer)
})
</script>

<template>
  <main>
    <section class="relative overflow-hidden border-b border-white/10">
      <div class="grid-paper pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
      <div class="pointer-events-none absolute -left-32 top-10 size-[520px] rounded-full bg-[#c9ff45]/[0.055] blur-[120px]" />
      <div class="pointer-events-none absolute right-0 top-0 h-full w-[42%] bg-gradient-to-l from-[#c9ff45]/[0.025] to-transparent" />

      <div class="relative mx-auto grid min-h-[calc(100vh-4rem)] max-w-[1440px] items-center gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:px-10 lg:py-20">
        <div class="max-w-3xl">
          <div class="mb-8 flex flex-wrap items-center gap-3">
            <span class="inline-flex items-center gap-2 border border-[#c9ff45]/30 bg-[#c9ff45]/[0.06] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[#c9ff45]">
              <span class="relative flex size-2">
                <span class="absolute inline-flex size-full animate-ping rounded-full bg-[#c9ff45] opacity-50" />
                <span class="relative inline-flex size-2 rounded-full bg-[#c9ff45]" />
              </span>
              Zero-knowledge clipboard
            </span>
            <span class="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">AES-256-GCM / v1.0</span>
          </div>

          <h1 class="max-w-[820px] text-[clamp(3.4rem,8.4vw,8rem)] font-semibold leading-[0.88] tracking-[-0.085em] text-[#f0f1e9]">
            把秘密<br />
            留在<span class="ml-[0.15em] inline-block text-[#c9ff45]">浏览器</span><br />
            里。
          </h1>

          <p class="mt-8 max-w-xl text-sm leading-7 text-muted-foreground sm:text-[15px]">
            EncryptedBin 是一个完全加密的剪贴板。正文在离开设备前完成加密，
            服务端只接收无法阅读的密文、盐和 IV。没有账户密钥托管，也没有后门。
          </p>

          <div class="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" class="h-12 min-w-44 px-5 text-xs uppercase tracking-[0.08em]" @click="emit('create')">
              创建加密剪贴板
              <ArrowRight />
            </Button>
            <Button
              size="lg"
              variant="outline"
              class="h-12 min-w-36 border-white/15 bg-white/[0.025] px-5 text-xs uppercase tracking-[0.08em]"
              @click="emit('login')"
            >
              登录 / 注册
            </Button>
          </div>

          <div class="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/10 pt-5 text-[10px] uppercase tracking-[0.13em] text-muted-foreground">
            <span class="inline-flex items-center gap-2"><Check class="size-3 text-[#c9ff45]" /> 本地加密</span>
            <span class="inline-flex items-center gap-2"><Check class="size-3 text-[#c9ff45]" /> 服务端零知识</span>
            <span class="inline-flex items-center gap-2"><Check class="size-3 text-[#c9ff45]" /> 无追踪脚本</span>
          </div>
        </div>

        <div class="relative mx-auto w-full max-w-[590px] lg:mx-0 lg:justify-self-end">
          <div class="absolute -inset-6 border border-[#c9ff45]/10" />
          <div class="absolute -right-3 -top-3 size-20 border-r border-t border-[#c9ff45]/45" />
          <div class="absolute -bottom-3 -left-3 size-20 border-b border-l border-[#c9ff45]/45" />

          <div class="relative border border-white/15 bg-[#0d0f0b] shadow-[0_35px_100px_rgba(0,0,0,0.65)]">
            <div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div class="flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                <span class="size-2 rounded-full bg-red-400" />
                <span class="size-2 rounded-full bg-amber-300" />
                <span class="size-2 rounded-full bg-[#c9ff45]" />
                <span class="ml-2">cipher_bay / 01</span>
              </div>
              <Terminal class="size-3.5 text-muted-foreground" />
            </div>

            <div class="relative overflow-hidden p-5 sm:p-7">
              <div class="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#c9ff45]/10 to-transparent animate-[scan_6s_linear_infinite]" />
              <div class="mb-7 flex items-start justify-between gap-4">
                <div>
                  <p class="text-[9px] uppercase tracking-[0.22em] text-muted-foreground">Payload status</p>
                  <p class="mt-2 text-lg font-medium tracking-[-0.035em] text-[#f0f1e9]">{{ statusLabel }}</p>
                </div>
                <div class="grid size-12 place-items-center border border-[#c9ff45]/30 bg-[#c9ff45]/[0.06] text-[#c9ff45]">
                  <LockKeyhole class="size-5" />
                </div>
              </div>

              <div class="mb-5 border border-white/10 bg-black/30 p-4">
                <div class="mb-3 flex items-center justify-between text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                  <span>output / base64url</span>
                  <span>{{ finalized ? 'sealed' : 'working' }}</span>
                </div>
                <p class="break-all font-medium leading-6 text-[#c9ff45]">{{ cipherText }}</p>
                <div class="mt-4 grid grid-cols-4 gap-1.5">
                  <span v-for="bar in 24" :key="bar" class="h-1.5" :class="bar <= 16 ? 'bg-[#c9ff45]' : 'bg-white/10'" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-px border border-white/10 bg-white/10">
                <div class="bg-[#0d0f0b] p-3.5">
                  <p class="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Cipher</p>
                  <p class="mt-1.5 text-xs text-[#f0f1e9]">AES-256-GCM</p>
                </div>
                <div class="bg-[#0d0f0b] p-3.5">
                  <p class="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Key location</p>
                  <p class="mt-1.5 text-xs text-[#f0f1e9]">URL fragment</p>
                </div>
                <div class="bg-[#0d0f0b] p-3.5">
                  <p class="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Server sees</p>
                  <p class="mt-1.5 text-xs text-[#f0f1e9]">Ciphertext only</p>
                </div>
                <div class="bg-[#0d0f0b] p-3.5">
                  <p class="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Plaintext</p>
                  <p class="mt-1.5 text-xs text-[#f0f1e9]">Never uploaded</p>
                </div>
              </div>

              <div class="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                <span class="inline-flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-[#c9ff45]">
                  <Fingerprint class="size-3.5" />
                  local device verified
                </span>
                <span class="text-[9px] text-muted-foreground">0xEB / ZK</span>
              </div>
            </div>
          </div>

          <div class="absolute -left-5 -top-5 hidden rotate-[-3deg] border border-[#d9d9ce]/25 bg-[#e9e9df] px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#11120f] shadow-xl sm:block">
            plaintext stays here
          </div>
        </div>
      </div>
    </section>

    <section class="border-b border-white/10 bg-[#0d0f0b]">
      <div class="mx-auto grid max-w-[1440px] grid-cols-1 divide-y divide-white/10 px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-10">
        <div class="flex items-center gap-4 py-6 sm:pr-8">
          <ShieldCheck class="size-5 shrink-0 text-[#c9ff45]" />
          <div>
            <p class="text-xs text-foreground">服务端 0 知识</p>
            <p class="mt-1 text-[10px] leading-4 text-muted-foreground">数据库中没有明文、密码或可解密密钥。</p>
          </div>
        </div>
        <div class="flex items-center gap-4 py-6 sm:px-8">
          <KeyRound class="size-5 shrink-0 text-[#c9ff45]" />
          <div>
            <p class="text-xs text-foreground">信封加密</p>
            <p class="mt-1 text-[10px] leading-4 text-muted-foreground">随机 DEK 加密内容，密码只负责包装密钥。</p>
          </div>
        </div>
        <div class="flex items-center gap-4 py-6 sm:pl-8">
          <Cpu class="size-5 shrink-0 text-[#c9ff45]" />
          <div>
            <p class="text-xs text-foreground">静态资源优先</p>
            <p class="mt-1 text-[10px] leading-4 text-muted-foreground">只有 API 请求触发 Worker，页面由边缘静态资源直出。</p>
          </div>
        </div>
      </div>
    </section>

    <section id="architecture" class="mx-auto max-w-[1440px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
      <div class="grid gap-12 lg:grid-cols-[0.7fr_1.3fr]">
        <div>
          <p class="text-[10px] uppercase tracking-[0.22em] text-[#c9ff45]">// Architecture</p>
          <h2 class="mt-5 max-w-md text-4xl font-semibold leading-tight tracking-[-0.06em] sm:text-5xl">
            三句话，<br />讲清加密路径。
          </h2>
          <p class="mt-5 max-w-sm text-xs leading-6 text-muted-foreground">
            没有魔法，也没有“可恢复”的托管密钥。每一步都可以在浏览器开发者工具中验证。
          </p>
        </div>

        <div class="grid gap-px border border-white/10 bg-white/10 md:grid-cols-3">
          <article class="group relative bg-[#0d0f0b] p-6 transition-colors hover:bg-[#12150f]">
            <span class="text-[10px] uppercase tracking-[0.18em] text-[#c9ff45]">01 / LOCAL</span>
            <div class="mt-14 grid size-11 place-items-center border border-white/15 text-foreground group-hover:border-[#c9ff45]/40 group-hover:text-[#c9ff45]">
              <Braces class="size-5" />
            </div>
            <h3 class="mt-5 text-base tracking-[-0.03em]">浏览器内加密</h3>
            <p class="mt-3 text-xs leading-6 text-muted-foreground">
              Web Crypto 生成随机 DEK，用 AES-256-GCM 加密正文。明文从不进入网络请求。
            </p>
          </article>

          <article class="group bg-[#0d0f0b] p-6 transition-colors hover:bg-[#12150f]">
            <span class="text-[10px] uppercase tracking-[0.18em] text-[#c9ff45]">02 / SERVER</span>
            <div class="mt-14 grid size-11 place-items-center border border-white/15 text-foreground group-hover:border-[#c9ff45]/40 group-hover:text-[#c9ff45]">
              <Terminal class="size-5" />
            </div>
            <h3 class="mt-5 text-base tracking-[-0.03em]">只保存密文信封</h3>
            <p class="mt-3 text-xs leading-6 text-muted-foreground">
              Worker 只接收密文、IV、盐和加密元数据。它不知道 DEK 的内容，也不接收剪贴板密码。
            </p>
          </article>

          <article class="group bg-[#0d0f0b] p-6 transition-colors hover:bg-[#12150f]">
            <span class="text-[10px] uppercase tracking-[0.18em] text-[#c9ff45]">03 / SHARE</span>
            <div class="mt-14 grid size-11 place-items-center border border-white/15 text-foreground group-hover:border-[#c9ff45]/40 group-hover:text-[#c9ff45]">
              <KeyRound class="size-5" />
            </div>
            <h3 class="mt-5 text-base tracking-[-0.03em]">密钥只走链接</h3>
            <p class="mt-3 text-xs leading-6 text-muted-foreground">
              无密码链接把 DEK 放在 URL fragment；密码链接则用 Argon2id、scrypt 或 PBKDF2 派生 KEK。
            </p>
          </article>
        </div>
      </div>
    </section>

    <section id="security" class="relative overflow-hidden border-y border-white/10 bg-[#c9ff45] text-[#0a0b08]">
      <div class="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:linear-gradient(to_right,black_1px,transparent_1px),linear-gradient(to_bottom,black_1px,transparent_1px)] [background-size:34px_34px]" />
      <div class="relative mx-auto grid max-w-[1440px] gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_0.8fr] lg:px-10 lg:py-24">
        <div>
          <p class="text-[10px] font-semibold uppercase tracking-[0.22em]">// Security model</p>
          <h2 class="mt-5 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.07em] sm:text-6xl">
            我们不需要相信服务端。<br />因为服务端什么也不知道。
          </h2>
        </div>
        <div class="grid content-end gap-3 text-xs leading-6">
          <p class="border-l-2 border-black/40 pl-4">
            账号密码使用 Argon2id 单向哈希，账号 ID 与用户名不可变；密码变更只替换哈希并撤销旧会话。
          </p>
          <p class="border-l-2 border-black/20 pl-4">
            无密码链接携带的随机密钥位于 <code class="font-semibold">#</code> 后，不会随 HTTP 请求发送给服务器。
          </p>
          <p class="border-l-2 border-black/20 pl-4">
            按要求，有密码链接使用查询参数携带密码；打开后客户端会立即从地址栏移除密码并仅在内存中派生密钥。
          </p>
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-[1440px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
      <div class="relative overflow-hidden border border-white/10 bg-[#0d0f0b] p-7 sm:p-12 lg:p-16">
        <div class="absolute right-0 top-0 size-56 translate-x-1/3 -translate-y-1/3 rounded-full bg-[#c9ff45]/10 blur-3xl" />
        <div class="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <div class="mb-5 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#c9ff45]">
              <Sparkles class="size-3.5" />
              ready when you are
            </div>
            <h2 class="max-w-2xl text-4xl font-semibold leading-[0.98] tracking-[-0.065em] sm:text-6xl">
              粘贴。加密。<br /><span class="text-muted-foreground">然后放心离开。</span>
            </h2>
          </div>
          <Button size="lg" class="h-12 min-w-48 px-5 text-xs uppercase tracking-[0.08em]" @click="emit('create')">
            开始创建
            <ArrowRight />
          </Button>
        </div>
      </div>
    </section>
  </main>
</template>
