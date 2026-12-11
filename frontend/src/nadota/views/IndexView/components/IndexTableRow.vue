<script setup lang="ts" generic="T extends { id: string | number }">
import type { ColumnConfig, TableAction } from '@/modules/nadota'
import { useFieldLoader, FieldMode } from '@/modules/nadota'
import { TableCell, TableRow } from '@/modules/nadota/ui/table'
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import IndexTableActions from './IndexTableActions.vue'
import { isNumericColumn } from './columnAlign'
import { ROW_BG_HOVER, ROW_BG_HOVER_CLICKABLE, ROW_BG_SELECTED, STICKY_EDGE_SHADOW } from './stickyEdge'

/**
 * Props para una fila de la tabla
 */
interface Props<T extends { id: string | number }> {
  /**
   * Item de la fila
   */
  item: T

  /**
   * Columnas a mostrar
   */
  columns: ColumnConfig[]

  /**
   * Si permite selección
   */
  selectable?: boolean

  /**
   * Si este item está seleccionado
   */
  selected?: boolean

  /**
   * Acciones disponibles para este item
   */
  actions?: TableAction<T>[]

  /**
   * Si la fila es clickable
   */
  clickable?: boolean

  /**
   * IDs de acciones que están loading
   */
  loadingActions?: Set<string>
}

/**
 * Emits del componente
 */
interface Emits<T extends { id: string | number }> {
  /**
   * Evento cuando se hace click en la fila
   */
  (e: 'click', item: T): void

  /**
   * Evento para toggle selección
   */
  (e: 'toggleSelection', id: string | number): void

  /**
   * Evento para ejecutar una acción
   */
  (e: 'executeAction', action: TableAction<T>, item: T): void
}

const props = withDefaults(defineProps<Props<T>>(), {
  loadingActions: () => new Set()
})

const emit = defineEmits<Emits<T>>()

// Field loader
const { loadField } = useFieldLoader({ defaultMode: FieldMode.INDEX })

/**
 * Handler de click en fila
 */
function handleRowClick() {
  if (props.clickable) {
    emit('click', props.item)
  }
}

/**
 * Handler de toggle selection
 */
function handleToggleSelection() {
  emit('toggleSelection', props.item.id)
}

/**
 * Handler de ejecución de acción
 */
function handleExecuteAction(action: TableAction<T>) {
  emit('executeAction', action, props.item)
}
</script>

<template>
  <TableRow
    :class="[
      'group border-b border-border/30 transition-colors',
      clickable ? 'cursor-pointer hover:bg-primary/5' : 'hover:bg-secondary/30',
      selected ? 'bg-primary/5' : ''
    ]"
    @click="handleRowClick"
  >
    <!-- Checkbox de selección -->
    <TableCell
      v-if="selectable"
      class="w-14 min-w-14 px-4 py-2"
      @click.stop
    >
      <Checkbox
        :model-value="selected"
        @update:model-value="handleToggleSelection"
      />
    </TableCell>

    <!-- Celdas -->
    <TableCell
      v-for="column in columns"
      :key="column.id"
      :class="[
        // En móvil la tabla no cabe y el navegador baja cada columna a su ancho mínimo: una
        // fecha quedaba en 3 líneas. Ahí va nowrap, y los textos largos (line-clamp-2 de los
        // fields) se parten recién a los 240px en vez de estirar su columna sin tope.
        'px-3 py-2 text-sm whitespace-nowrap sm:whitespace-normal align-middle',
        'max-sm:[&_.line-clamp-2]:whitespace-normal max-sm:[&_.line-clamp-2]:w-max max-sm:[&_.line-clamp-2]:max-w-60',
        column.className,
        isNumericColumn(column) ? 'text-right tabular-nums' : column.align === 'center' ? 'text-center' : ''
      ]"
    >
      <!-- Auto-carga del componente de field -->
      <component
        :is="loadField(column.type)"
        :field="column"
        :item="item"
      />
    </TableCell>

    <!-- Celda de acciones -->
    <TableCell
      v-if="actions && actions.length > 0"
      :class="[
        'w-4 sticky right-0 z-[3] py-1 transition-colors',
        selected ? ROW_BG_SELECTED : 'bg-card',
        clickable ? ROW_BG_HOVER_CLICKABLE : ROW_BG_HOVER,
        STICKY_EDGE_SHADOW,
      ]"
    >
      <IndexTableActions
        :item="item"
        :actions="actions"
        :loading-actions="loadingActions"
        @execute="handleExecuteAction"
      />
    </TableCell>
  </TableRow>
</template>
