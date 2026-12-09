<script setup lang="ts" generic="T extends { id: string | number }">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TableAction } from '@/modules/nadota/types/IndexViewConfig'
import { Button } from '@/modules/nadota/ui/button'
import { X, Loader2 } from 'lucide-vue-next'

const { t, te } = useI18n()

/**
 * Helper para traducir labels con fallback
 */
const translateLabel = (key: string): string => {
  return te(key) ? t(key) : key
}

interface Props<T extends { id: string | number }> {
  /**
   * Items seleccionados
   */
  selectedItems: T[]

  /**
   * Cantidad de items seleccionados
   */
  selectedCount: number

  /**
   * Bulk actions disponibles
   */
  actions: TableAction<T>[]

  /**
   * IDs de actions que están loading
   */
  loadingActions?: Set<string>
}

interface Emits<T extends { id: string | number }> {
  (e: 'execute', action: TableAction<T>, items: T[]): void
  (e: 'clear'): void
}

const props = defineProps<Props<T>>()

const emit = defineEmits<Emits<T>>()

// Computed para loadingActions con default
const currentLoadingActions = computed(() => props.loadingActions ?? new Set<string>())

/**
 * Verificar si action está loading
 */
function isActionLoading(action: TableAction<T>): boolean {
  return currentLoadingActions.value.has(action.id)
}

/**
 * Ejecutar bulk action
 */
function handleAction(action: TableAction<T>) {
  if (isActionLoading(action)) return

  emit('execute', action, props.selectedItems)
}

/**
 * Texto de selección
 */
const selectionText = computed(() => {
  if (props.selectedCount === 0) return ''
  // El número va aparte (en negrita); la traducción es solo la frase
  if (props.selectedCount === 1) return t('nadota.itemSelected')
  return t('nadota.itemsSelected')
})

/**
 * Limpiar selección
 */
function handleClear() {
  emit('clear')
}
</script>

<template>
  <div
    v-if="selectedCount > 0"
    class="sticky top-0 z-[5] rounded-lg border border-border bg-card px-3 py-2"
  >
    <div class="flex items-center justify-between gap-2">
      <!-- Info de selección -->
      <div class="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon-xs"
          :aria-label="t('nadota.clearSelection')"
          @click="handleClear"
        >
          <X class="h-3.5 w-3.5" />
        </Button>

        <span class="truncate text-sm" aria-live="polite">
          <span class="font-semibold tabular-nums text-foreground">{{ selectedCount }}</span>{{ ' ' }}<span class="text-muted-foreground">{{ selectionText }}</span>
        </span>
      </div>

      <!-- Bulk actions -->
      <div v-if="actions.length > 0" class="flex items-center gap-1.5">
        <Button
          v-for="action in actions"
          :key="action.id"
          :variant="action.variant || 'outline'"
          size="sm"
          class="text-xs"
          :disabled="isActionLoading(action)"
          @click="handleAction(action)"
        >
          <!-- Icon -->
          <component
            :is="action.icon"
            v-if="action.icon && !isActionLoading(action)"
            class="h-3.5 w-3.5"
          />

          <!-- Loading spinner -->
          <Loader2
            v-if="isActionLoading(action)"
            class="h-3.5 w-3.5 animate-spin"
          />

          <!-- Label -->
          <span>{{ translateLabel(action.label) }}</span>
        </Button>
      </div>
    </div>
  </div>
</template>
