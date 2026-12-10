<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Terminal,
} from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'

const { t } = useI18n()

const emit = defineEmits<{
  create: []
  login: []
}>()

const cipherText = ref('0x8F2A9C1E')
const finalized = ref(false)
let timer: number | undefined
let frame = 0

const statusLabel = computed(() => t(finalized.value ? 'landing.noteStatusSealed' : 'landing.noteStatusWorking'))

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
    <section class="relative overflow-hidden border-b border-border">
      <div class="grid-paper pointer-events-none absolute inset-0 opacity-55 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]" />
      <div class="pointer-events-none absolute -right-36 top-20 size-[560px] rounded-full border border-accent/20" />
      <div class="pointer-events-none absolute -right-20 top-36 size-[360px] rounded-full bg-accent/[0.045]" />
      <div class="pointer-events-none absolute left-0 top-0 h-full w-px bg-border/60 lg:left-[8%]" />

      <div class="relative mx-auto grid min-h-[calc(100dvh-4rem)] max-w-[1440px] items-center gap-16 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:py-24">
        <div class="max-w-[760px]">
          <div class="mb-8 flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-border pb-4 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span class="text-accent">{{ $t('landing.eyebrow') }}</span>
            <span>{{ $t('landing.issue') }}</span>
            <span class="ml-auto hidden items-center gap-2 sm:inline-flex">
              <span class="size-1.5 rounded-full bg-accent" />
              {{ $t('landing.browserFirst') }}
            </span>
          </div>

          <h1 class="display-serif text-[clamp(4rem,8.5vw,8.4rem)] font-semibold leading-[0.84] tracking-[-0.07em] text-foreground">
            {{ $t('landing.titleStart') }}<br />
            {{ $t('landing.titleMiddle') }}<span class="relative ml-[0.08em] inline-block text-accent">
              {{ $t('landing.titleAccent') }}
              <span class="absolute -bottom-2 left-1 h-1 w-[92%] bg-accent/35" />
            </span>
          </h1>

          <p class="mt-9 max-w-[610px] text-[15px] leading-8 text-muted-foreground sm:text-base">
            {{ $t('landing.description') }}
          </p>

          <div class="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              size="lg"
              class="h-12 min-w-48 bg-foreground px-5 text-sm text-background hover:bg-foreground/90"
              @click="emit('create')"
            >
              {{ $t('landing.createCta') }}
              <ArrowRight />
            </Button>
            <button
              type="button"
              class="group inline-flex h-12 items-center gap-2 px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
              @click="emit('login')"
            >
              {{ $t('landing.loginCta') }}
              <ArrowDownRight class="size-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </button>
          </div>

          <div class="mt-12 grid max-w-[610px] gap-px border border-border bg-border sm:grid-cols-3">
            <div class="bg-background px-4 py-4">
              <p class="font-mono text-lg text-foreground">0</p>
              <p class="mt-1 text-[10px] text-muted-foreground">{{ $t('common.bytesPlaintext') }}</p>
            </div>
            <div class="bg-background px-4 py-4">
              <p class="font-mono text-lg text-foreground">256</p>
              <p class="mt-1 text-[10px] text-muted-foreground">{{ $t('common.randomContentKey') }}</p>
            </div>
            <div class="bg-background px-4 py-4">
              <p class="font-mono text-lg text-foreground">#k</p>
              <p class="mt-1 text-[10px] text-muted-foreground">{{ $t('common.keyNotInRequest') }}</p>
            </div>
          </div>
        </div>

        <div class="relative mx-auto w-full max-w-[560px] lg:justify-self-end">
          <div class="absolute -inset-5 border border-accent/20" />
          <div class="absolute -left-3 top-16 hidden h-36 w-px bg-accent sm:block" />
          <div class="absolute -left-[22px] top-12 hidden -rotate-90 font-mono text-[9px] uppercase tracking-[0.22em] text-accent sm:block">
            {{ $t('landing.plaintextStaysHere') }}
          </div>

          <div class="relative rotate-[1.2deg] border border-border bg-card p-2 shadow-[0_28px_70px_rgba(71,57,38,0.16)]">
            <div class="border border-border/80 p-5 sm:p-7">
              <div class="flex items-start justify-between gap-4 border-b border-border pb-5">
                <div>
                  <p class="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">{{ $t('landing.notePrivateLabel') }}</p>
                  <p class="mt-2 font-heading text-2xl font-semibold tracking-[-0.04em]">{{ $t('landing.noteTitle') }}</p>
                </div>
                <div class="grid size-16 shrink-0 place-items-center rounded-full border border-accent/50 text-center text-accent">
                  <div class="rotate-[-9deg]">
                    <p class="font-mono text-[7px] uppercase tracking-[0.12em]">{{ $t('landing.noteZero') }}</p>
                    <p class="font-heading text-xs font-semibold">{{ $t('landing.noteKnowledge') }}</p>
                  </div>
                </div>
              </div>

              <div class="mt-6">
                <div class="mb-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                  <span>{{ statusLabel }}</span>
                  <span>{{ finalized ? $t('common.sealed') : $t('landing.noteWorkingShort') }}</span>
                </div>
                <div class="paper-lines border-y border-border py-5">
                  <p class="break-all font-mono text-[15px] leading-8 text-accent">{{ cipherText }}</p>
                  <div class="mt-3 flex gap-1.5">
                    <span v-for="bar in 18" :key="bar" class="h-1 flex-1" :class="bar <= 13 ? 'bg-accent' : 'bg-border'" />
                  </div>
                </div>
              </div>

              <div class="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 text-xs">
                <div>
                  <p class="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">{{ $t('landing.noteCipher') }}</p>
                  <p class="mt-1.5">AES-256-GCM</p>
                </div>
                <div>
                  <p class="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">{{ $t('landing.noteKeyLocation') }}</p>
                  <p class="mt-1.5">{{ $t('landing.noteKeyFragment') }}</p>
                </div>
                <div>
                  <p class="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">{{ $t('landing.noteServerSees') }}</p>
                  <p class="mt-1.5">{{ $t('landing.noteCiphertextOnly') }}</p>
                </div>
                <div>
                  <p class="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">{{ $t('landing.notePlaintext') }}</p>
                  <p class="mt-1.5">{{ $t('landing.noteNeverUploaded') }}</p>
                </div>
              </div>

              <div class="mt-6 flex items-center justify-between border-t border-border pt-4 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                <span class="inline-flex items-center gap-2 text-accent"><Fingerprint class="size-3.5" /> {{ $t('landing.noteLocalDevice') }}</span>
                <span>EB / ZK</span>
              </div>
            </div>
          </div>

          <div class="absolute -bottom-6 -right-3 rotate-[-2deg] border border-border bg-background px-4 py-3 shadow-sm sm:-right-8">
            <p class="font-mono text-[8px] uppercase tracking-[0.16em] text-muted-foreground">{{ $t('landing.noteServerKnows') }}</p>
            <p class="mt-1 font-heading text-2xl font-semibold text-accent">{{ $t('landing.noteNothing') }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="border-b border-border bg-card/35">
      <div class="mx-auto grid max-w-[1440px] divide-y divide-border px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-10">
        <div class="flex items-start gap-4 py-7 sm:pr-8">
          <ShieldCheck class="mt-0.5 size-5 shrink-0 text-accent" />
          <div>
            <p class="text-sm font-medium">{{ $t('landing.trustZeroKnowledge') }}</p>
            <p class="mt-1.5 text-xs leading-6 text-muted-foreground">{{ $t('landing.trustZeroKnowledgeBody') }}</p>
          </div>
        </div>
        <div class="flex items-start gap-4 py-7 sm:px-8">
          <KeyRound class="mt-0.5 size-5 shrink-0 text-accent" />
          <div>
            <p class="text-sm font-medium">{{ $t('landing.trustEnvelope') }}</p>
            <p class="mt-1.5 text-xs leading-6 text-muted-foreground">{{ $t('landing.trustEnvelopeBody') }}</p>
          </div>
        </div>
        <div class="flex items-start gap-4 py-7 sm:pl-8">
          <Terminal class="mt-0.5 size-5 shrink-0 text-accent" />
          <div>
            <p class="text-sm font-medium">{{ $t('landing.trustStatic') }}</p>
            <p class="mt-1.5 text-xs leading-6 text-muted-foreground">{{ $t('landing.trustStaticBody') }}</p>
          </div>
        </div>
      </div>
    </section>

    <section id="architecture" class="mx-auto max-w-[1440px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
      <div class="grid gap-16 lg:grid-cols-[0.72fr_1.28fr]">
        <div class="lg:sticky lg:top-28 lg:self-start">
          <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">{{ $t('landing.architectureEyebrow') }}</p>
          <h2 class="display-serif mt-5 max-w-md text-5xl font-semibold leading-[0.95] tracking-[-0.055em] sm:text-6xl">
            {{ $t('landing.architectureTitleStart') }}<br />{{ $t('landing.architectureTitleEnd') }}
          </h2>
          <p class="mt-6 max-w-sm text-sm leading-7 text-muted-foreground">
            {{ $t('landing.architectureBody') }}
          </p>
        </div>

        <div class="border-t border-border">
          <article class="group grid gap-5 border-b border-border py-8 sm:grid-cols-[86px_1fr] sm:py-10">
            <div class="font-heading text-5xl font-semibold leading-none text-border transition-colors group-hover:text-accent">01</div>
            <div class="grid gap-4 sm:grid-cols-[0.8fr_1.2fr] sm:gap-8">
              <div>
                <p class="font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground">{{ $t('landing.step1Label') }}</p>
                <h3 class="mt-2 text-xl font-semibold tracking-[-0.035em]">{{ $t('landing.step1Title') }}</h3>
              </div>
              <p class="text-sm leading-7 text-muted-foreground">
                {{ $t('landing.step1Body') }}
              </p>
            </div>
          </article>

          <article class="group grid gap-5 border-b border-border py-8 sm:grid-cols-[86px_1fr] sm:py-10">
            <div class="font-heading text-5xl font-semibold leading-none text-border transition-colors group-hover:text-accent">02</div>
            <div class="grid gap-4 sm:grid-cols-[0.8fr_1.2fr] sm:gap-8">
              <div>
                <p class="font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground">{{ $t('landing.step2Label') }}</p>
                <h3 class="mt-2 text-xl font-semibold tracking-[-0.035em]">{{ $t('landing.step2Title') }}</h3>
              </div>
              <p class="text-sm leading-7 text-muted-foreground">
                {{ $t('landing.step2Body') }}
              </p>
            </div>
          </article>

          <article class="group grid gap-5 py-8 sm:grid-cols-[86px_1fr] sm:py-10">
            <div class="font-heading text-5xl font-semibold leading-none text-border transition-colors group-hover:text-accent">03</div>
            <div class="grid gap-4 sm:grid-cols-[0.8fr_1.2fr] sm:gap-8">
              <div>
                <p class="font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground">{{ $t('landing.step3Label') }}</p>
                <h3 class="mt-2 text-xl font-semibold tracking-[-0.035em]">{{ $t('landing.step3Title') }}</h3>
              </div>
              <p class="text-sm leading-7 text-muted-foreground">
                {{ $t('landing.step3Body') }}
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section id="security" class="relative overflow-hidden bg-accent text-accent-foreground">
      <div class="pointer-events-none absolute -right-24 -top-24 font-heading text-[30rem] font-semibold leading-none text-accent-foreground/[0.06]">0</div>
      <div class="relative mx-auto grid max-w-[1440px] gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:px-10 lg:py-28">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-accent-foreground/70">{{ $t('landing.securityEyebrow') }}</p>
          <h2 class="display-serif mt-6 max-w-4xl text-5xl font-semibold leading-[0.96] tracking-[-0.055em] sm:text-7xl">
            {{ $t('landing.securityTitleStart') }}<br />{{ $t('landing.securityTitleEnd') }}
          </h2>
          <div class="mt-10 flex items-center gap-3 text-sm text-accent-foreground/75">
            <LockKeyhole class="size-4" />
            <span>{{ $t('landing.securityTagline') }}</span>
          </div>
        </div>

        <div class="grid content-end border-t border-accent-foreground/25">
          <div class="grid gap-3 border-b border-accent-foreground/20 py-5 sm:grid-cols-[34px_1fr]">
            <span class="font-mono text-[10px] text-accent-foreground/55">01</span>
            <p class="text-sm leading-7">{{ $t('landing.securityItem1') }}</p>
          </div>
          <div class="grid gap-3 border-b border-accent-foreground/20 py-5 sm:grid-cols-[34px_1fr]">
            <span class="font-mono text-[10px] text-accent-foreground/55">02</span>
            <p class="text-sm leading-7">{{ $t('landing.securityItem2') }}</p>
          </div>
          <div class="grid gap-3 py-5 sm:grid-cols-[34px_1fr]">
            <span class="font-mono text-[10px] text-accent-foreground/55">03</span>
            <p class="text-sm leading-7">{{ $t('landing.securityItem3') }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-[1440px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
      <div class="relative overflow-hidden border-y border-border py-10 sm:py-14">
        <div class="absolute right-[8%] top-0 hidden h-full w-px bg-accent/35 lg:block" />
        <div class="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div class="mb-6 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
              <span class="size-1.5 rounded-full bg-accent" />
              {{ $t('landing.ctaEyebrow') }}
            </div>
            <h2 class="display-serif max-w-4xl text-6xl font-semibold leading-[0.9] tracking-[-0.065em] sm:text-8xl">
              {{ $t('landing.ctaTitleStart') }}<br /><span class="text-muted-foreground">{{ $t('landing.ctaTitleEnd') }}</span>
            </h2>
            <div class="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span class="inline-flex items-center gap-2"><Check class="size-3.5 text-accent" /> {{ $t('landing.ctaCheck1') }}</span>
              <span class="inline-flex items-center gap-2"><Check class="size-3.5 text-accent" /> {{ $t('landing.ctaCheck2') }}</span>
              <span class="inline-flex items-center gap-2"><Check class="size-3.5 text-accent" /> {{ $t('landing.ctaCheck3') }}</span>
            </div>
          </div>
          <Button size="lg" class="h-12 min-w-44 bg-accent text-accent-foreground hover:bg-accent/90" @click="emit('create')">
            {{ $t('landing.ctaButton') }}
            <ArrowRight />
          </Button>
        </div>
      </div>
    </section>
  </main>
</template>
