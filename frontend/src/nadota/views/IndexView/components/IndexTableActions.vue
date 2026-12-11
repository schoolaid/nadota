<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TableAction } from '@/modules/nadota/types/IndexViewConfig'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/modules/nadota/ui/dropdown-menu'
import { Button } from '@/modules/nadota/ui/button'
import { MoreHorizontal, Loader2 } from 'lucide-vue-next'

interface Props {
  /**
   * Item de la fila
   */
  item: any

  /**
   * Actions disponibles
   */
  actions: TableAction[]

  /**
   * IDs de actions que están loading
   */
  loadingActions?: Set<string>

  /**
   * Función para verificar si action está visible
   */
  isVisible?: (action: TableAction, item: any) => boolean

  /**
   * Función para verificar si action está disabled
   */
  isDisabled?: (action: TableAction, item: any) => boolean
}

interface Emits {
  (e: 'execute', action: TableAction, item: any): void
}

const props = withDefaults(defineProps<Props>(), {
  loadingActions: () => new Set()
})

const emit = defineEmits<Emits>()

const { t, te } = useI18n()

/**
 * Helper para traducir labels con fallback
 */
const translateLabel = (key: string): string => {
  return te(key) ? t(key) : key
}

/**
 * Actions visibles para este item
 */
const visibleActions = computed(() => {
  return props.actions.filter(action => {
    if (props.isVisible) {
      return props.isVisible(action, props.item)
    }

    if (action.visible === undefined) return true

    if (typeof action.visible === 'function') {
      return action.visible(props.item)
    }

    return action.visible
  })
})

/**
 * Verificar si action está disabled
 */
function isActionDisabled(action: TableAction): boolean {
  if (props.isDisabled) {
    return props.isDisabled(action, props.item)
  }

  if (action.disabled === undefined) return false

  if (typeof action.disabled === 'function') {
    return action.disabled(props.item)
  }

  return action.disabled
}

/**
 * Verificar si action está loading
 */
function isActionLoading(action: TableAction): boolean {
  return props.loadingActions?.has(action.id) || false
}

/**
 * Ejecutar action
 */
function handleAction(action: TableAction) {
  if (isActionDisabled(action) || isActionLoading(action)) return

  emit('execute', action, props.item)
}
</script>

<template>
  <div v-if="visibleActions.length > 0" class="flex items-center justify-end">
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          variant="ghost"
          size="icon-xs"
          class="opacity-60 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-secondary hover:text-primary data-[state=open]:bg-primary/10 data-[state=open]:text-primary data-[state=open]:opacity-100"
          @click.stop
        >
          <span class="sr-only">{{ $t('nadota.openMenu') }}</span>
          <MoreHorizontal class="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" class="min-w-[140px] border border-border rounded-md !bg-card shadow-lg">
        <DropdownMenuItem
          v-for="(action, index) in visibleActions"
          :key="action.id"
          :disabled="isActionDisabled(action) || isActionLoading(action)"
          :class="[
            'h-8 text-sm cursor-pointer',
            action.variant === 'destructive' ? 'text-destructive focus:text-destructive focus:bg-destructive/10' : 'focus:bg-primary/10 focus:text-primary'
          ]"
          @click.stop="handleAction(action)"
        >
          <!-- Icon -->
          <component
            :is="action.icon"
            v-if="action.icon && !isActionLoading(action)"
            class="mr-2 h-3.5 w-3.5"
          />

          <!-- Loading spinner -->
          <Loader2
            v-if="isActionLoading(action)"
            class="mr-2 h-3.5 w-3.5 animate-spin"
          />

          <!-- Label -->
          <span>{{ translateLabel(action.label) }}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
