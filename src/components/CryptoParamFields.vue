<script setup lang="ts">
import type { CryptoParams, EncryptionAlgorithm } from '@shared/crypto'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const props = defineProps<{
  algorithm: EncryptionAlgorithm
  params: CryptoParams
  idPrefix: string
}>()

const emit = defineEmits<{
  'update:params': [value: CryptoParams]
}>()

function update(key: string, value: string | number): void {
  const numeric = Number(value)
  emit('update:params', { ...props.params, [key]: Number.isFinite(numeric) ? numeric : 0 } as CryptoParams)
}
</script>

<template>
  <div v-if="algorithm === 'argon2id'" class="grid grid-cols-3 gap-2">
    <div class="space-y-1.5">
      <Label :for="`${idPrefix}-memory`" class="text-[10px] uppercase tracking-wider text-muted-foreground">{{ $t('crypto.fields.memory') }}</Label>
      <Input
        :id="`${idPrefix}-memory`"
        type="number"
        :model-value="(params as any).memoryKiB"
        min="8192"
        max="65536"
        step="1024"
        @update:model-value="update('memoryKiB', $event)"
      />
    </div>
    <div class="space-y-1.5">
      <Label :for="`${idPrefix}-iterations`" class="text-[10px] uppercase tracking-wider text-muted-foreground">{{ $t('crypto.fields.iterations') }}</Label>
      <Input
        :id="`${idPrefix}-iterations`"
        type="number"
        :model-value="(params as any).iterations"
        min="1"
        max="10"
        @update:model-value="update('iterations', $event)"
      />
    </div>
    <div class="space-y-1.5">
      <Label :for="`${idPrefix}-parallelism`" class="text-[10px] uppercase tracking-wider text-muted-foreground">{{ $t('crypto.fields.parallelism') }}</Label>
      <Input
        :id="`${idPrefix}-parallelism`"
        type="number"
        :model-value="(params as any).parallelism"
        min="1"
        max="4"
        @update:model-value="update('parallelism', $event)"
      />
    </div>
  </div>

  <div v-else-if="algorithm === 'scrypt'" class="grid grid-cols-3 gap-2">
    <div class="space-y-1.5">
      <Label :for="`${idPrefix}-cost`" class="text-[10px] uppercase tracking-wider text-muted-foreground">{{ $t('crypto.fields.costN') }}</Label>
      <Input
        :id="`${idPrefix}-cost`"
        type="number"
        :model-value="(params as any).costN"
        min="16384"
        max="262144"
        step="1024"
        @update:model-value="update('costN', $event)"
      />
    </div>
    <div class="space-y-1.5">
      <Label :for="`${idPrefix}-block`" class="text-[10px] uppercase tracking-wider text-muted-foreground">{{ $t('crypto.fields.blockSize') }}</Label>
      <Input
        :id="`${idPrefix}-block`"
        type="number"
        :model-value="(params as any).blockSize"
        min="1"
        max="16"
        @update:model-value="update('blockSize', $event)"
      />
    </div>
    <div class="space-y-1.5">
      <Label :for="`${idPrefix}-parallel`" class="text-[10px] uppercase tracking-wider text-muted-foreground">p / {{ $t('crypto.fields.parallelism') }}</Label>
      <Input
        :id="`${idPrefix}-parallel`"
        type="number"
        :model-value="(params as any).parallelism"
        min="1"
        max="4"
        @update:model-value="update('parallelism', $event)"
      />
    </div>
  </div>

  <div v-else class="space-y-1.5">
    <Label :for="`${idPrefix}-pbkdf2`" class="text-[10px] uppercase tracking-wider text-muted-foreground">
      {{ $t('crypto.fields.pbkdf2Iterations') }}
    </Label>
    <Input
      :id="`${idPrefix}-pbkdf2`"
      type="number"
      :model-value="(params as any).iterations"
      min="100000"
      max="2000000"
      step="10000"
      @update:model-value="update('iterations', $event)"
    />
  </div>
</template>
