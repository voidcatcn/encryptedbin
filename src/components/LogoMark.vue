<script setup lang="ts">
withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <div class="inline-flex items-center gap-2.5" aria-label="EncryptedBin">
    <div
      class="relative grid place-items-center border border-[#c9ff45] bg-[#c9ff45] text-[#0a0b08]"
      :class="size === 'sm' ? 'size-6' : size === 'lg' ? 'size-10' : 'size-8'"
    >
      <svg viewBox="0 0 32 32" class="size-[62%]" fill="none" aria-hidden="true">
        <path d="M7 6h18v6H14v4h10v6H14v4H7z" fill="currentColor" />
        <path d="M20 22h6v4h-6z" fill="currentColor" />
      </svg>
      <span class="absolute -right-1 -top-1 size-1.5 bg-[#c9ff45]" />
    </div>
    <span
      class="font-semibold tracking-[-0.04em] text-foreground"
      :class="size === 'lg' ? 'text-xl' : 'text-sm'"
    >
      ENCRYPTED<span class="text-[#c9ff45]">BIN</span>
    </span>
  </div>
</template>
