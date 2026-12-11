<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '@/modules/nadota'
import { useRelationCreateContext } from '../../composables/useCreateContext'
import type { AnyCreateContext } from '../../types/RelationTypes'
import { Badge } from '@/modules/nadota/ui/badge'
import { Button } from '@/modules/nadota/ui/button'
import { ExternalLink, FilePlus } from 'lucide-vue-next'

const props = defineProps<BaseFieldProps>()

const { buildCreateQueryParams } = useRelationCreateContext()

const value = useFieldValue(() => props.field, () => props.item)

interface HasOneValue {
  id: number | string
  label?: string
  name?: string
  title?: string
  resource?: string
  deletedAt?: string | null
}

const typedValue = computed<HasOneValue | null>(() => {
  if (!value.value || typeof value.value !== 'object') {
    return null
  }
  return value.value as HasOneValue
})

const displayValue = computed(() => {
  if (!typedValue.value) return null

  const label =
    typedValue.value.label ||
    typedValue.value.name ||
    typedValue.value.title ||
    (typedValue.value as never)[props.field.relation?.labelAttribute || 'label']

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

/**
 * Obtiene el createContext desde la configuración de la relación
 */
const createContext = computed<AnyCreateContext | undefined>(() => {
  return props.field.relation?.createContext
})

/**
 * Nombre del recurso relacionado
 */
const relatedResourceName = computed<string | null>(() => {
  // Desde createContext
  if (createContext.value) {
    return createContext.value.relatedResource
  }
  // Desde la configuración de la relación
  if (props.field.relation?.resource) {
    return props.field.relation.resource
  }
  // Desde componentProps
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined
  if (componentProps?.resource) {
    return componentProps.resource as string
  }
  return null
})

/**
 * Determina si se puede crear (tiene createContext o canCreate y no hay valor actual)
 */
const canCreate = computed<boolean>(() => {
  // No mostrar si ya hay un valor
  if (typedValue.value) return false

  // Si hay createContext, siempre puede crear
  if (createContext.value) return true

  // Si canCreate está explícitamente definido, usarlo
  if (props.field.relation?.canCreate !== undefined) {
    return props.field.relation.canCreate
  }

  return false
})

/**
 * Ruta para crear un nuevo elemento relacionado
 * Si hay createContext, incluye los query params de prefill/lock
 */
const createRoute = computed(() => {
  if (!relatedResourceName.value) return null

  // Si hay createContext, usar los query params
  if (createContext.value) {
    const queryParams = buildCreateQueryParams(createContext.value)
    return {
      name: 'resources.create',
      params: {
        resourceName: relatedResourceName.value
      },
      query: queryParams
    }
  }

  // Sin createContext, ruta simple
  return {
    name: 'resources.create',
    params: {
      resourceName: relatedResourceName.value
    }
  }
})
</script>

<template>
  <div>
    <RouterLink
      v-if="isLinkEnabled && linkRoute && displayValue"
      :to="linkRoute"
      class="inline-block"
    >
      <Badge variant="outline" class="cursor-pointer px-2.5 py-1 text-xs font-medium gap-1.5 rounded-md border-border/30 bg-secondary/30 hover:bg-secondary/50 transition-colors">
        <span>{{ displayValue }}</span>
        <ExternalLink class="h-3 w-3 text-primary" />
      </Badge>
    </RouterLink>
    <Badge v-else-if="displayValue" variant="outline" class="px-2.5 py-1 text-xs font-medium rounded-md border-border/30 bg-secondary/30">
      {{ displayValue }}
    </Badge>
    <!-- Create button when no value and canCreate -->
    <div v-else-if="canCreate && createRoute" class="flex items-center gap-2">
      <span class="text-muted-foreground/50 text-xs">—</span>
      <RouterLink :to="createRoute">
        <Button
          variant="outline"
          size="sm"
          class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
        >
          <FilePlus class="h-3 w-3" />
          {{ $t('nadota.common.create') }}
        </Button>
      </RouterLink>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
