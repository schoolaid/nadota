<script setup lang="ts">
import { ref, computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Eye, EyeOff } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)
const showPassword = ref(false)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  return String(value.value)
})

const maskedValue = computed(() => {
  if (!displayValue.value) return null
  return '•'.repeat(Math.min(displayValue.value.length, 12))
})
</script>

<template>
  <div>
    <div v-if="displayValue" class="inline-flex items-center gap-2">
      <span class="font-mono text-foreground">{{ showPassword ? displayValue : maskedValue }}</span>
      <Button
        variant="ghost"
        size="sm"
        class="h-6 w-6 p-0 hover:bg-primary/10 hover:text-primary"
        @click="showPassword = !showPassword"
      >
        <Eye v-if="!showPassword" class="h-3.5 w-3.5" />
        <EyeOff v-else class="h-3.5 w-3.5" />
      </Button>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
