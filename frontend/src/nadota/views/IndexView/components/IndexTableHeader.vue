<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { Input } from '@/modules/nadota/ui/input'
import { Button } from '@/modules/nadota/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/modules/nadota/ui/dropdown-menu'
import { Search, Filter, CheckCircle2, X, Download, Trash2, MoreVertical } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { FiltersWrapper } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'
import type { TrashedFilter } from '@/modules/nadota/types/IndexViewConfig'
import { Badge } from '@/modules/nadota/ui/badge'
import PollingIndicator from './PollingIndicator.vue'

interface PollingState {
  enabled: boolean
  isPaused: boolean
  secondsRemaining: number
  totalSeconds: number
  isFetching: boolean
}

interface Props {
  /**
   * Valor inicial de búsqueda
   */
  modelValue?: string

  /**
   * Si la búsqueda está habilitada
   * @default true
   */
  searchEnabled?: boolean

  /**
   * Placeholder del input de búsqueda
   */
  searchPlaceholder?: string

  /**
   * Configuración de filtros dinámicos
   */
  filtersConfig?: DynamicFiltersConfig | null

  /**
   * Modelo de filtros aplicados
   */
  filters?: FiltersObject

  /**
   * Si se puede exportar
   */
  canExport?: boolean

  /**
   * Si está exportando
   */
  isExporting?: boolean

  /**
   * Estado del polling (si está habilitado)
   */
  polling?: PollingState

  /**
   * Si el filtro de soft deletes (registros eliminados) está habilitado
   */
  softDeletesEnabled?: boolean

  /**
   * Valor actual del filtro de eliminados
   */
  trashedFilter?: TrashedFilter
}

interface Emits {
  (e: 'update:modelValue', value: string): void
  (e: 'update:filters', value: FiltersObject): void
  (e: 'update:trashedFilter', value: TrashedFilter): void
  (e: 'export'): void
  (e: 'polling-toggle'): void
  (e: 'polling-now'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const { t } = useI18n()

// Local search state
const searchQuery = ref(props.modelValue || '')

// Local filters state
const localFilters = ref<FiltersObject>(props.filters || {})

// Debounce timer
let debounceTimer: ReturnType<typeof setTimeout> | null = null

// Watch local search and emit with debounce
watch(searchQuery, (newValue) => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }

  debounceTimer = setTimeout(() => {
    emit('update:modelValue', newValue)
  }, 500)
})

// Watch props to sync external changes
watch(() => props.modelValue, (newValue) => {
  if (newValue !== searchQuery.value) {
    searchQuery.value = newValue || ''
  }
})

// Sincronizar filtros desde props (solo lectura, no emitir automáticamente)
watch(() => props.filters, (newValue) => {
  if (newValue && JSON.stringify(newValue) !== JSON.stringify(localFilters.value)) {
    localFilters.value = { ...newValue }
  }
}, { deep: true })

// Contar filtros activos
const activeFiltersCount = computed(() => {
  if (!localFilters.value) return 0
  return Object.values(localFilters.value).filter(value => {
    if (value === undefined || value === null || value === '') return false
    if (Array.isArray(value) && value.length === 0) return false
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) return false
    return true
  }).length
})

const hasFilters = computed(() => {
  return props.filtersConfig && props.filtersConfig.fields.length > 0
})

// Exportar y el selector de registros van en el ⋮
const hasMoreMenu = computed(() => !!props.canExport || !!props.softDeletesEnabled)

// Sin botones secundarios no se pinta su fila (en móvil dejaba un hueco de gap vacío)
const hasToolbarButtons = computed(
  () => !!props.polling?.enabled || hasMoreMenu.value || !!hasFilters.value,
)

// Filtro de soft deletes
const currentTrashed = computed<TrashedFilter>(() => props.trashedFilter || 'without')
const isTrashedActive = computed(() => currentTrashed.value !== 'without')

const handleTrashedChange = (value: string | number | bigint | Record<string, unknown> | null) => {
  if (typeof value === 'string') {
    emit('update:trashedFilter', value as TrashedFilter)
  }
}

// Handler para aplicar filtros
const handleApplyFilters = () => {
  // Emitir los filtros actuales para que se apliquen
  // Esto actualizará los filtros aplicados y disparará la query
  emit('update:filters', { ...localFilters.value })
}

// Handler para limpiar filtros
const handleClearFilters = () => {
  // Limpiar todos los filtros localmente
  localFilters.value = {}
  // Emitir filtros vacíos para que se apliquen inmediatamente
  emit('update:filters', {})
}
</script>

<template>
  <!-- En móvil: fila 1 = búsqueda + acciones del slot (ej. «Crear»); fila 2 = los botones
       secundarios (order-last + w-full). En línea, tres botones (Exportar · Registros · Filtros)
       aplastaban el input hasta dejar solo la lupa y empujaban el último fuera de la card.
       Desde sm todo va en una fila: búsqueda · secundarios · acciones. -->
  <div class="flex flex-wrap items-center gap-2 p-3 bg-card shadow-sm rounded-lg sm:flex-nowrap sm:gap-3">
    <!-- Search Input (solo si está habilitado) -->
    <div v-if="props.searchEnabled !== false" class="flex items-center gap-2 flex-1 min-w-0 sm:max-w-sm">
      <div class="relative flex-1">
        <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60" />
        <Input
          v-model="searchQuery"
          :placeholder="props.searchPlaceholder || t('nadota.searchDots')"
          size="sm"
          :class="['pl-8', searchQuery ? 'pr-8' : '']"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground hover:text-foreground transition-colors"
          @click="searchQuery = ''"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
    <!-- Spacer cuando search está deshabilitado -->
    <div v-else class="hidden sm:block sm:flex-1" />

    <!-- Polling Indicator & Export Button & Filters Dropdown.
         En móvil los botones se reparten el ancho (flex-1); desde sm vuelven a su ancho natural. -->
    <div
      v-if="hasToolbarButtons"
      class="flex items-center gap-2 order-last w-full sm:order-none sm:w-auto sm:ml-auto"
    >
      <!-- Polling Indicator -->
      <PollingIndicator
        v-if="props.polling?.enabled"
        :is-paused="props.polling.isPaused"
        :seconds-remaining="props.polling.secondsRemaining"
        :total-seconds="props.polling.totalSeconds"
        :is-fetching="props.polling.isFetching"
        @toggle="emit('polling-toggle')"
        @poll-now="emit('polling-now')"
      />

      <!-- Registros eliminados/todos: el selector vive en el ⋮, pero si no es el default se
           muestra este chip para que no pase desapercibido; el ✕ vuelve a «Activos». -->
      <Button
        v-if="props.softDeletesEnabled && isTrashedActive"
        variant="outline"
        size="sm"
        class="flex-1 sm:flex-none text-xs font-medium bg-primary/5 text-primary border-primary/30 hover:bg-primary/10 transition-all"
        :aria-label="t('nadota.recordsActive')"
        @click="emit('update:trashedFilter', 'without')"
      >
        <Trash2 class="h-3.5 w-3.5" />
        <span>{{ currentTrashed === 'only' ? t('nadota.recordsDeleted') : t('nadota.recordsAll') }}</span>
        <X class="h-3.5 w-3.5" />
      </Button>

      <!-- Filters Dropdown -->
      <DropdownMenu v-if="hasFilters">
        <DropdownMenuTrigger as-child>
          <Button
            variant="outline"
            size="sm"
            class="flex-1 sm:flex-none text-xs font-medium border-border/30 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all"
          >
            <Filter class="h-3.5 w-3.5" />
            <span>{{ t('nadota.common.filters') }}</span>
            <Badge
              v-if="activeFiltersCount > 0"
              class="ml-1 h-4 min-w-4 px-1 flex items-center justify-center text-[10px] bg-primary text-primary-foreground"
            >
              {{ activeFiltersCount }}
            </Badge>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" :collision-padding="16" class="w-[min(560px,calc(100vw-2rem))] max-h-[80vh] overflow-y-auto p-0 rounded-md border-border/30">
          <div class="flex flex-col h-full max-h-[80vh]">
            <div class="p-4 flex-1 overflow-y-auto">
              <!-- Título del dropdown -->
              <div class="mb-4 pb-3 border-b border-border/30">
                <h3 class="text-sm font-semibold text-foreground">{{ t('nadota.common.filters') }}</h3>
                <p v-if="activeFiltersCount > 0" class="text-xs text-muted-foreground mt-1">
                  {{ t('nadota.activeFilters', { count: activeFiltersCount }) || `${activeFiltersCount} ${activeFiltersCount === 1 ? 'filtro activo' : 'filtros activos'}` }}
                </p>
              </div>

              <FiltersWrapper
                v-if="filtersConfig"
                :fields="filtersConfig.fields"
                :filters="localFilters"
                :compact="true"
                :show-label="true"
                variant="dropdown"
                @update:filters="(updates) => {
                  // Actualizar el estado local con los cambios parciales
                  localFilters = { ...localFilters, ...updates }
                }"
              />
            </div>

            <!-- Footer con botones de acción -->
            <div class="p-3 border-t border-border/30 bg-secondary/20 flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                class="text-xs hover:bg-destructive/10 hover:text-destructive"
                @click="handleClearFilters"
              >
                <X class="h-3.5 w-3.5 mr-1.5" />
                {{ t('nadota.common.clear') }}
              </Button>

              <Button
                size="sm"
                class="text-xs"
                @click="handleApplyFilters"
              >
                <CheckCircle2 class="h-3.5 w-3.5 mr-1.5" />
                {{ t('nadota.common.apply') }}
              </Button>
            </div>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <!-- ⋮: lo que se usa poco (exportar, ver eliminados) -->
      <DropdownMenu v-if="hasMoreMenu">
        <DropdownMenuTrigger as-child>
          <Button
            variant="outline"
            size="icon-sm"
            class="shrink-0 border-border/30 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all"
            :aria-label="t('nadota.common.more')"
          >
            <MoreVertical class="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-48 rounded-md border-border/30">
          <DropdownMenuItem
            v-if="props.canExport"
            class="h-8 gap-2 text-xs cursor-pointer"
            :disabled="props.isExporting"
            @click="emit('export')"
          >
            <Download class="h-3.5 w-3.5" />
            {{ t('nadota.common.export') }}
          </DropdownMenuItem>
          <DropdownMenuSeparator v-if="props.canExport && props.softDeletesEnabled" />
          <template v-if="props.softDeletesEnabled">
            <DropdownMenuLabel class="text-xs">{{ t('nadota.records') }}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              :model-value="currentTrashed"
              @update:model-value="handleTrashedChange"
            >
              <DropdownMenuRadioItem value="without" class="h-8 text-xs">
                {{ t('nadota.recordsActive') }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="only" class="h-8 text-xs">
                {{ t('nadota.recordsDeleted') }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="with" class="h-8 text-xs">
                {{ t('nadota.recordsAll') }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </template>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>

    <!-- Acciones del consumidor (ej. «Crear» en resources): al final en escritorio, junto a la
         búsqueda en móvil -->
    <div v-if="$slots.actions" class="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
      <slot name="actions" />
    </div>
  </div>
</template>
