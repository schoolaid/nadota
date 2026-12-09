<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: Array<unknown> | null
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: Array<unknown>]
  blur: []
  focus: []
}>()

const { t } = useI18n()

const items = computed(() => {
  const val = props.modelValue ?? props.field.value
  return Array.isArray(val) ? val : []
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

// Get relation config
const relationConfig = computed(() => props.field.relation)

const relationLabel = computed(() => {
  return relationConfig.value?.labelAttribute || 'name'
})
</script>

<template>
  <div class="space-y-2">
    <div v-if="items.length > 0" class="border rounded-md divide-y">
      <div
        v-for="(item, index) in items"
        :key="index"
        class="p-2 text-sm flex items-center justify-between"
      >
        <span>{{ typeof item === 'object' && item !== null ? (item as Record<string, unknown>)[relationLabel] : item }}</span>
      </div>
    </div>
    <div v-else class="text-sm text-muted-foreground p-3 border rounded-md text-center">
      {{ t('nadota.noItemsYet') }}
    </div>
  </div>
</template>
