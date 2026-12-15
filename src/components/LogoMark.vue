<script setup lang="ts">
withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <div class="inline-flex items-center gap-3" aria-label="EncryptedBin">
    <div
      class="relative grid place-items-center bg-foreground text-background"
      :class="size === 'sm' ? 'size-7' : size === 'lg' ? 'size-11' : 'size-9'"
    >
      <svg viewBox="0 0 32 32" class="size-[58%]" fill="none" aria-hidden="true">
        <path d="M7 6h18v5H14v4h9v5h-9v6H7z" fill="currentColor" />
      </svg>
      <span class="absolute -right-1.5 -top-1.5 size-3 rounded-full border-2 border-background bg-accent" />
    </div>
    <span
      class="hidden font-heading font-semibold tracking-[-0.035em] text-foreground min-[360px]:inline"
      :class="size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-lg'"
    >
      EncryptedBin
    </span>
  </div>
</template>
