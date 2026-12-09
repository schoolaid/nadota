<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '../../composables/useFieldValue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

interface BelongsToValue {
  id: number | string
  label?: string
  name?: string
  title?: string
  resource?: string
  deletedAt?: string | null
}

const typedValue = computed<BelongsToValue | null>(() => {
  if (!value.value || typeof value.value !== 'object') {
    return null
  }
  return value.value as BelongsToValue
})

const displayValue = computed(() => {
  if (!typedValue.value) return null

  const label =
    typedValue.value.label ||
    typedValue.value.name ||
    typedValue.value.title ||
    (typedValue.value as any)[props.field.relation?.labelAttribute || 'label']

  return label ? String(label) : null
})

const isLinkEnabled = computed(() => {
  if (!typedValue.value) return false
  if (!typedValue.value.resource) return false
  if (typedValue.value.deletedAt) return false
  return true
})

const linkRoute = computed(() => {
  if (!isLinkEnabled.value || !typedValue.value) return null

  return {
    name: 'resources.show',
    params: {
      resourceName: typedValue.value.resource,
      resourceId: String(typedValue.value.id)
    }
  }
})
</script>

<template>
  <!-- Igual que en la tabla (fields/index/FieldBelongsTo): texto con subrayado tenue, sin ↗ (es un
       link interno). -->
  <div class="max-w-full text-sm">
    <RouterLink
      v-if="isLinkEnabled && linkRoute && displayValue"
      :to="linkRoute"
      class="break-words text-foreground underline decoration-muted-foreground/30 underline-offset-[3px] hover:text-primary hover:decoration-primary/50 transition-colors"
    >
      {{ displayValue }}
    </RouterLink>
    <span v-else-if="displayValue" class="break-words text-foreground">{{ displayValue }}</span>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
