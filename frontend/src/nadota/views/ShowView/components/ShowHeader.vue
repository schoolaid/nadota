<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/modules/nadota/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/modules/nadota/ui/dropdown-menu'
import { RefreshCw, Loader2, MoreVertical } from 'lucide-vue-next'
import type { ShowAction, BackButtonConfig } from '@/modules/nadota/types/ShowViewConfig'
import type { RouteLocationRaw } from 'vue-router'

interface Props {
  /**
   * Título de la vista
   */
  title?: string | null

  /**
   * Subtítulo de la vista
   */
  subtitle?: string | null

  /**
   * Acciones disponibles
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  actions?: ShowAction<any>[]

  /**
   * Item actual
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  item: any

  /**
   * IDs de acciones que están cargando
   */
  loadingActions: Set<string>

  /**
   * Si está refrescando datos
   */
  isFetching?: boolean

  /**
   * Configuración del botón de retorno
   */
  backButton?: RouteLocationRaw | BackButtonConfig | false
}

interface Emits {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (e: 'execute', action: ShowAction<any>): void
  (e: 'refresh'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const { t, te } = useI18n()

/**
 * Helper para traducir labels con fallback
 */
const translateLabel = (key: string): string => {
  return te(key) ? t(key) : key
}

/**
 * Acciones visibles
 */
const visibleActions = computed(() => {
  if (!props.actions) return []

  return props.actions.filter((action) => {
    if (action.visible === undefined) return true
    if (typeof action.visible === 'function') {
      return action.visible(props.item)
    }
    return action.visible
  })
})

/**
 * «Editar» va a la vista como botón: es lo que más se hace en una ficha. El resto, al ⋮.
 */
const primaryAction = computed(() => visibleActions.value.find((action) => action.id === 'edit') ?? null)

/**
 * Acciones normales (no destructivas) del ⋮
 */
const normalActions = computed(() => {
  return visibleActions.value.filter(
    (action) => action.variant !== 'destructive' && action.id !== primaryAction.value?.id,
  )
})

/**
 * Acciones destructivas
 */
const destructiveActions = computed(() => {
  return visibleActions.value.filter((action) => action.variant === 'destructive')
})


/**
 * Verifica si una acción está deshabilitada
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isActionDisabled(action: ShowAction<any>): boolean {
  if (props.loadingActions.has(action.id)) return true
  if (action.disabled === undefined) return false
  if (typeof action.disabled === 'function') {
    return action.disabled(props.item)
  }
  return action.disabled
}

/**
 * Verifica si una acción está cargando
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isActionLoading(action: ShowAction<any>): boolean {
  return props.loadingActions.has(action.id)
}
</script>

<template>
  <!-- El título y el «regresar» viven en el breadcrumb (docs/rules/ui-layout.md §3.2). Aquí solo
       las acciones: «Editar» a la vista y lo demás (incluido refrescar) en el ⋮. -->
  <div class="flex items-center justify-end gap-2 mb-2">
    <Button
      v-if="primaryAction"
      variant="outline"
      size="sm"
      class="h-8 gap-2 text-xs font-medium"
      :disabled="isActionDisabled(primaryAction)"
      @click="emit('execute', primaryAction)"
    >
      <Loader2 v-if="isActionLoading(primaryAction)" class="h-3.5 w-3.5 animate-spin" />
      <component :is="primaryAction.icon" v-else-if="primaryAction.icon" class="h-3.5 w-3.5" />
      <span>{{ translateLabel(primaryAction.label) }}</span>
    </Button>

    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="outline" size="icon-sm" class="shrink-0" :aria-label="t('nadota.common.more')">
          <MoreVertical class="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-48 rounded-md">
        <!-- Acciones normales -->
        <DropdownMenuItem
          v-for="action in normalActions"
          :key="action.id"
          :disabled="isActionDisabled(action)"
          class="gap-2 cursor-pointer text-sm"
          @click="emit('execute', action)"
        >
          <Loader2 v-if="isActionLoading(action)" class="h-3.5 w-3.5 animate-spin" />
          <component :is="action.icon" v-else-if="action.icon" class="h-3.5 w-3.5" />
          <span>{{ translateLabel(action.label) }}</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          class="gap-2 cursor-pointer text-sm"
          :disabled="isFetching"
          @click="emit('refresh')"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isFetching }" />
          <span>{{ t('nadota.common.refresh') }}</span>
        </DropdownMenuItem>

        <!-- Acciones destructivas -->
        <template v-if="destructiveActions.length > 0">
          <DropdownMenuSeparator />
          <DropdownMenuItem
            v-for="action in destructiveActions"
            :key="action.id"
            :disabled="isActionDisabled(action)"
            class="gap-2 cursor-pointer text-sm text-destructive focus:text-destructive focus:bg-destructive/10"
            @click="emit('execute', action)"
          >
            <Loader2 v-if="isActionLoading(action)" class="h-3.5 w-3.5 animate-spin" />
            <component :is="action.icon" v-else-if="action.icon" class="h-3.5 w-3.5" />
            <span>{{ translateLabel(action.label) }}</span>
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
