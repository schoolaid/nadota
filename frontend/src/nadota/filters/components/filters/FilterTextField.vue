<script setup lang="ts">
import { computed } from 'vue'
import { Input } from '@/modules/nadota/ui/input'
import { Label } from '@/modules/nadota/ui/label'
import { X } from 'lucide-vue-next'
import type { TextFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: TextFilterFieldConfig
  modelValue?: string
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: string | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)

const internalValue = computed({
  get: () => props.modelValue || '',
  set: (value: string) => {
    emit('update:modelValue', value || undefined)
  }
})

const clearValue = () => {
  emit('update:modelValue', undefined)
}
</script>

<template>
  <div class="space-y-2">
    <Label
      v-if="showLabel"
      :for="field.key"
      class="text-xs"
    >
      {{ translatedLabel }}
      <span v-if="field.required" class="text-destructive">*</span>
    </Label>

    <div class="relative">
      <Input
        :id="field.key"
        v-model="internalValue"
        type="text"
        :placeholder="field.placeholder"
        :disabled="field.disabled"
        :maxlength="field.maxLength"
        :class="compact ? 'h-8 text-xs' : ''"
      />
      <button
        v-if="field.clearable && internalValue"
        type="button"
        @click="clearValue"
        class="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3 w-3" />
      </button>
    </div>
  </div>
</template>

