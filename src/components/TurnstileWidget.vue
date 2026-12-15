<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  siteKey: string
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  verified: [token: string]
  expired: []
  error: []
}>()

const { locale } = useI18n()
const container = ref<HTMLElement | null>(null)
let widgetId: string | null = null
let disposed = false

const languageMap: Record<string, string> = {
  'zh-CN': 'zh-cn',
  'zh-TW': 'zh-tw',
  'en-US': 'en',
  'ja-JP': 'ja',
  'ko-KR': 'ko',
  'es-ES': 'es',
  'fr-FR': 'fr',
}

let scriptPromise: Promise<void> | null = null

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const previous = document.querySelector<HTMLScriptElement>('script[data-encryptedbin-turnstile]')
    previous?.remove()

    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.dataset.encryptedbinTurnstile = 'true'

    let settled = false
    let timeout: number | undefined
    const finish = (error?: Error): void => {
      if (settled) return
      settled = true
      if (timeout !== undefined) window.clearTimeout(timeout)
      if (error) {
        script.remove()
        scriptPromise = null
        reject(error)
        return
      }
      script.dataset.loaded = 'true'
      resolve()
    }

    timeout = window.setTimeout(() => finish(new Error('Turnstile script timed out')), 15_000)
    script.addEventListener('load', () => {
      if (window.turnstile) finish()
      else finish(new Error('Turnstile is unavailable'))
    }, { once: true })
    script.addEventListener('error', () => finish(new Error('Turnstile script failed to load')), { once: true })
    document.head.appendChild(script)
  })

  return scriptPromise
}

async function renderWidget(): Promise<void> {
  if (disposed || !container.value || !props.siteKey) return
  try {
    await loadTurnstile()
    if (disposed || !container.value) return
    if (!window.turnstile) throw new Error('Turnstile is unavailable')
    if (widgetId) {
      window.turnstile.remove(widgetId)
      widgetId = null
      emit('update:modelValue', '')
    }

    widgetId = window.turnstile.render(container.value, {
      sitekey: props.siteKey,
      action: 'create_paste',
      theme: 'light',
      language: languageMap[locale.value] || 'auto',
      size: 'flexible',
      callback(token) {
        if (disposed) return
        emit('update:modelValue', token)
        emit('verified', token)
      },
      'expired-callback': () => {
        if (disposed) return
        emit('update:modelValue', '')
        emit('expired')
      },
      'error-callback': () => {
        if (disposed) return
        emit('update:modelValue', '')
        emit('error')
      },
      'timeout-callback': () => {
        if (disposed) return
        emit('update:modelValue', '')
        emit('expired')
      },
    })
  } catch {
    if (disposed || !container.value) return
    emit('update:modelValue', '')
    emit('error')
  }
}

function reset(): void {
  emit('update:modelValue', '')
  if (widgetId && window.turnstile) {
    window.turnstile.reset(widgetId)
  }
}

defineExpose({ reset })

watch(() => [props.siteKey, locale.value], () => {
  if (!disposed && container.value) void renderWidget()
})

onMounted(() => {
  disposed = false
  void renderWidget()
})

onBeforeUnmount(() => {
  disposed = true
  if (widgetId && window.turnstile) {
    window.turnstile.remove(widgetId)
    widgetId = null
  }
})
</script>

<template>
  <div ref="container" class="min-h-[65px] w-full max-w-[320px]" />
</template>
