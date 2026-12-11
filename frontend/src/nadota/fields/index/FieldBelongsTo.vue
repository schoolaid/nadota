<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '../../composables/useFieldValue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

/**
 * Valor tipado del belongsTo
 */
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

  // Intentar obtener el label de diferentes formas
  const label =
    typedValue.value.label ||
    typedValue.value.name ||
    typedValue.value.title ||
    (typedValue.value as any)[props.field.relation?.labelAttribute || 'label']

  return label ? String(label) : null
})

/**
 * Determina si el link está habilitado
 * Solo si existe value.resource y el item no está eliminado
 */
const isLinkEnabled = computed(() => {
  if (!typedValue.value) return false
  if (!typedValue.value.resource) return false
  if (typedValue.value.deletedAt) return false
  return true
})

/**
 * Ruta de destino para el link
 */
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
  <div v-if="displayValue" class="text-sm">
    <!-- Con link si resource está disponible -->
    <RouterLink
      v-if="isLinkEnabled && linkRoute"
      :to="linkRoute"
      class="group/link inline-flex text-foreground hover:text-primary transition-colors"
      @click.stop
    >
      <p class="leading-tight line-clamp-2 underline decoration-muted-foreground/15 underline-offset-[3px] group-hover/link:decoration-primary/50">{{ displayValue }}</p>
    </RouterLink>
    <!-- Sin link si no hay resource -->
    <p v-else class="text-foreground leading-tight line-clamp-2">{{ displayValue }}</p>
  </div>
  <span v-else class="text-muted-foreground/50">—</span>
</template>
