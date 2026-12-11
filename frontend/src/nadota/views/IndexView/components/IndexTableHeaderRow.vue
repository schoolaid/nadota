<script setup lang="ts" generic="T extends { id: string | number }">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ColumnConfig, SortState } from '@/modules/nadota'
import { TableHead, TableHeader, TableRow } from '@/modules/nadota/ui/table'
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-vue-next'
import { HEAD_BG_STICKY, STICKY_EDGE_SHADOW } from './stickyEdge'
import { isNumericColumn } from './columnAlign'

/**
 * Props para el header row de la tabla
 */
interface Props {
  /**
   * Columnas a mostrar
   */
  columns: ColumnConfig[]

  /**
   * Si permite selección de filas
   */
  selectable?: boolean

  /**
   * Si muestra el checkbox "seleccionar todos"
   * @default false
   */
  showSelectAll?: boolean

  /**
   * Si hay acciones por fila
   */
  hasActions?: boolean

  /**
   * Si todos los items están seleccionados
   */
  allSelected?: boolean

  /**
   * Si algunos items están seleccionados (indeterminate)
   */
  someSelected?: boolean

  /**
   * Estado actual del ordenamiento
   */
  sortState: SortState

  /**
   * Si el header es sticky
   * @default true
   */
  stickyHeader?: boolean
}

/**
 * Emits del componente
 */
interface Emits {
  /**
   * Evento para toggle selección de todos los items
   */
  (e: 'toggleAll'): void

  /**
   * Evento para cambiar el ordenamiento
   */
  (e: 'toggleSort', column: ColumnConfig): void
}

const props = withDefaults(defineProps<Props>(), {
  stickyHeader: true
})

const emit = defineEmits<Emits>()

const { t } = useI18n()

// Sticky → fondo opaco (si no, las filas se transparentan al scrollear por debajo)
const headBg = computed(() => (props.stickyHeader ? HEAD_BG_STICKY : 'bg-card'))

/**
 * Obtener el icono de ordenamiento para una columna
 */
function getSortIcon(column: ColumnConfig): string | null {
  if (!column.sortable) return null

  if (props.sortState.key === column.key) {
    return props.sortState.direction === 'asc' ? 'ArrowUp' : 'ArrowDown'
  }

  return 'ArrowUpDown'
}

/**
 * Mapear nombre de icono a componente
 */
function getIconComponent(iconName: string | null) {
  if (!iconName) return null

  const iconMap: Record<string, any> = {
    ArrowUpDown,
    ArrowUp,
    ArrowDown
  }

  return iconMap[iconName] || null
}

/**
 * Handler para toggle sort
 */
function handleToggleSort(column: ColumnConfig) {
  if (!column.sortable) return
  emit('toggleSort', column)
}
</script>

<template>
  <TableHeader :class="{ 'sticky top-0 z-[5]': stickyHeader }">
    <TableRow class="border-b border-border/30 transition-colors hover:bg-transparent">
      <!-- Checkbox para seleccionar todos (o celda vacía si selectable pero sin selectAll) -->
      <TableHead
        v-if="selectable"
        :class="['h-8 px-4', headBg]"
      >
        <Checkbox
          v-if="showSelectAll"
          :model-value="allSelected || someSelected"
          :indeterminate="someSelected"
          @update:model-value="emit('toggleAll')"
        />
      </TableHead>

      <!-- Columnas -->
      <TableHead
        v-for="column in columns"
        :key="column.id"
        :class="[
          'h-8 px-3 align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70',
          headBg,
          column.className,
          isNumericColumn(column) ? 'text-right tabular-nums' : column.align === 'center' ? 'text-center' : 'text-left',
          { 'cursor-pointer hover:text-foreground hover:bg-secondary/70 transition-colors': column.sortable }
        ]"
        :style="{ width: column.width }"
        @click="handleToggleSort(column)"
      >
        <div
          class="flex items-center gap-1.5"
          :class="isNumericColumn(column) ? 'justify-end' : column.align === 'center' ? 'justify-center' : ''"
        >
          <span>{{ t(column.label) }}</span>
          <component
            :is="getIconComponent(getSortIcon(column))"
            v-if="column.sortable"
            class="h-3 w-3"
            :class="sortState.key === column.key ? 'text-primary' : 'text-muted-foreground/50'"
          />
        </div>
      </TableHead>

      <!-- Columna de acciones (si hay) -->
      <TableHead
        v-if="hasActions"
        :class="[
          'h-8 px-2 text-left align-middle text-[11px] font-semibold text-muted-foreground/70 w-1 sticky right-0 z-[3]',
          headBg,
          STICKY_EDGE_SHADOW,
        ]"
      >
        <span></span>
      </TableHead>
    </TableRow>
  </TableHeader>
</template>
