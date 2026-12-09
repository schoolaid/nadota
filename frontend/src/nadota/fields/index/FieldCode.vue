<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import EmptyValue from './EmptyValue.vue'
import { codeValue } from '../codeValue'

const props = defineProps<BaseFieldProps>()
const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  // Un objeto o lista como JSON (ver codeValue), en una línea para la celda
  const str = codeValue(value.value)?.replace(/\s+/g, ' ')
  if (!str) return null
  return str.length > 40 ? str.substring(0, 40) + '…' : str
})
</script>

<template>
  <code v-if="displayValue" class="text-xs font-mono bg-secondary/30 px-1.5 py-0.5 rounded text-foreground truncate max-w-[200px] block">
    {{ displayValue }}
  </code>
  <EmptyValue v-else />
</template>
