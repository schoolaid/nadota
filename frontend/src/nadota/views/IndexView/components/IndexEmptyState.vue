<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Component } from 'vue'
import { TableCell, TableRow } from '@/modules/nadota/ui/table'
import { Inbox, SearchX, TriangleAlert } from 'lucide-vue-next'
import { EmptyState } from '@/modules/nadota/ui/empty-state'

/**
 * Props para el empty state de la tabla
 */
interface Props {
  /**
   * Mensaje a mostrar cuando no hay datos
   */
  message?: string

  /**
   * Título del empty state
   */
  title?: string

  /**
   * Cantidad de columnas (para calcular colspan)
   */
  columnsCount: number

  /**
   * Si hay columna de checkbox
   */
  hasCheckbox?: boolean

  /**
   * Si hay columna de acciones
   */
  hasActions?: boolean

  /**
   * Si hay filtros activos (cambia el mensaje/icono)
   */
  hasActiveFilters?: boolean

  /**
   * Si la lista no cargó: no se sabe si está vacía
   */
  hasError?: boolean

  /**
   * Componente personalizado para empty state
   */
  customComponent?: Component
}

const props = defineProps<Props>()

const { te, t } = useI18n()

/**
 * Calcular colspan total
 */
const colspan = computed(() => {
  let count = props.columnsCount
  if (props.hasCheckbox) count++
  if (props.hasActions) count++
  return count
})

/**
 * Título a mostrar
 */
const displayTitle = computed(() => {
  if (props.hasError) return t('nadota.errorLoading')
  if (props.title && te(props.title)) return t(props.title)
  if (props.title) return props.title
  return props.hasActiveFilters
    ? t('nadota.noResultsFound')
    : t('nadota.noRecords')
})

/**
 * Mensaje a mostrar
 */
const displayMessage = computed(() => {
  if (props.hasError) return t('nadota.errorLoadingData')
  if (props.message && te(props.message)) return t(props.message)
  if (props.message) return props.message
  return props.hasActiveFilters
    ? t('nadota.tryAdjustFilters')
    : t('nadota.common.noDataAvailable')
})
</script>

<template>
  <TableRow class="hover:bg-transparent">
    <TableCell
      :colspan="colspan"
      class="h-auto"
    >
      <!-- Custom Component -->
      <component
        v-if="customComponent"
        :is="customComponent"
      />

      <!-- Default Empty State -->
      <EmptyState
        v-else
        :icon="hasError ? TriangleAlert : hasActiveFilters ? SearchX : Inbox"
        :title="displayTitle"
        :description="displayMessage"
      />
    </TableCell>
  </TableRow>
</template>
