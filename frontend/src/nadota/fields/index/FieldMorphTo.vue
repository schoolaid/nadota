<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '@/modules/nadota'
import { resolveMorphTypeLabel } from '../../utils/morphTypeLabel'

const props = defineProps<BaseFieldProps>()

const { t, te } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

/**
 * Valor tipado del morphTo
 */
interface MorphToValue {
  id: number | string
  label?: string
  name?: string
  title?: string
  type?: string
  typeLabel?: string
  resource?: string
  deletedAt?: string | null
}

const typedValue = computed<MorphToValue | null>(() => {
  if (!value.value || typeof value.value !== 'object') {
    return null
  }
  return value.value as MorphToValue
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

// Igual que show: un alias en kebab-case (`item-category`) se traduce con `itemCategoryResource.title`;
// antes solo se probaba `${type}Resource.title` y salía el label del backend en inglés.
const typeLabel = computed(() => {
  const type = typedValue.value?.type
  if (!type) return typedValue.value?.typeLabel || null
  return resolveMorphTypeLabel(type, typedValue.value?.typeLabel || type, { t, te })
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
  <div v-if="displayValue" class="text-sm flex items-start gap-2">
    <!-- Tipo de relación polimórfica -->
    <span v-if="typeLabel" class="text-[10px] text-muted-foreground/70 flex-shrink-0 mt-0.5">
      {{ typeLabel }}
    </span>
    <!-- Con link si resource está disponible -->
    <RouterLink
      v-if="isLinkEnabled && linkRoute"
      :to="linkRoute"
      class="group/link inline-flex text-foreground hover:text-primary transition-colors min-w-0"
      @click.stop
    >
      <p class="leading-tight line-clamp-2 underline decoration-muted-foreground/15 underline-offset-[3px] group-hover/link:decoration-primary/50">{{ displayValue }}</p>
    </RouterLink>
    <!-- Sin link si no hay resource -->
    <p v-else class="text-foreground leading-tight line-clamp-2">{{ displayValue }}</p>
  </div>
  <span v-else class="text-muted-foreground/50">—</span>
</template>
