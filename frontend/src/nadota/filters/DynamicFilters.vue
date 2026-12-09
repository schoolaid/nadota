<script setup lang="ts">
import { ref, watch, nextTick, computed, onUnmounted } from 'vue'
import type { DynamicFiltersConfig, FiltersObject } from './types'
import {
  getVisibleFieldsByLocation,
  hasActiveFilters as checkHasActiveFilters,
  countActiveFilters,
  clearAllFilters,
} from './utils/filterHelpers'
import FiltersWrapper from './components/FiltersWrapper.vue'
import FilterActions from './components/FilterActions.vue'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/modules/nadota/ui/popover'
import { Button } from '@/modules/nadota/ui/button'
import { Badge } from '@/modules/nadota/ui/badge'
import { Filter } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'

interface Props {
  /** Configuración de los filtros */
  config: DynamicFiltersConfig

  /** Objeto de filtros actual */
  filters: FiltersObject

  /** Si mostrar un slot para contenido adicional en el header */
  showHeaderSlot?: boolean

  /** Variante de visualización */
  variant?: 'default' | 'card' | 'dropdown'
}

const props = withDefaults(defineProps<Props>(), {
  showHeaderSlot: false,
  variant: 'default',
})

const { t } = useI18n()

const emit = defineEmits<{
  'update:filters': [filters: FiltersObject]
  apply: []
  clear: []
}>()

// Local filters state
const localFilters = ref<FiltersObject>({ ...props.filters })

// Flag para prevenir actualizaciones circulares
const isUpdatingFromProps = ref(false)

// Debounce timer
let debounceTimer: ReturnType<typeof setTimeout> | null = null

/**
 * Función auxiliar para aplicar debounce
 */
const debounce = (callback: () => void, delay: number) => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }

  if (delay > 0) {
    debounceTimer = setTimeout(callback, delay)
  } else {
    callback()
  }
}

// Sincronizar filtros desde props
watch(
  () => props.filters,
  (newFilters) => {
    if (!isUpdatingFromProps.value) {
      isUpdatingFromProps.value = true
      localFilters.value = { ...newFilters }
      nextTick(() => {
        isUpdatingFromProps.value = false
      })
    }
  },
  { deep: true },
)

// Obtener filtros por ubicación usando helper
const quickFilters = computed(() =>
  getVisibleFieldsByLocation(props.config.fields, 'quick', localFilters.value),
)

const advancedFilters = computed(() =>
  getVisibleFieldsByLocation(props.config.fields, 'advanced', localFilters.value),
)

// Verificar si hay filtros activos
const hasActiveFilters = computed(() =>
  checkHasActiveFilters(localFilters.value, advancedFilters.value),
)

const activeFiltersCount = computed(() =>
  countActiveFilters(localFilters.value, advancedFilters.value),
)

// Maneja actualizaciones de filtros
const handleFiltersUpdate = (updates: Partial<FiltersObject>) => {
  Object.assign(localFilters.value, updates)

  isUpdatingFromProps.value = true
  emit('update:filters', { ...localFilters.value })

  // Si el modo es auto, aplicar con debounce si está configurado
  if (props.config.applyMode === 'auto') {
    const delay = props.config.debounceTime ?? 0
    debounce(() => {
      emit('apply')
    }, delay)
  }

  nextTick(() => {
    isUpdatingFromProps.value = false
  })
}

// Aplicar filtros manualmente
const applyFilters = () => {
  isUpdatingFromProps.value = true
  emit('update:filters', localFilters.value)
  emit('apply')
  dropdownOpen.value = false
  nextTick(() => {
    isUpdatingFromProps.value = false
  })
}

// Limpiar todos los filtros
const clearFilters = () => {
  // Cancelar cualquier debounce pendiente
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }

  isUpdatingFromProps.value = true
  localFilters.value = clearAllFilters(localFilters.value, props.config.fields)
  emit('update:filters', localFilters.value)
  emit('clear')
  dropdownOpen.value = false

  // Si applyOnClear es true (por defecto), aplicar los filtros limpiados
  const shouldApply = props.config.applyOnClear !== false
  if (shouldApply) {
    emit('apply')
  }

  nextTick(() => {
    isUpdatingFromProps.value = false
  })
}

// Determinar si mostrar los botones de acción
const showActions = computed(() => {
  return showApplyButton.value || showClearButton.value
})

const showApplyButton = computed(() => {
  if (props.config.showApplyButton !== undefined) {
    return props.config.showApplyButton
  }
  return props.config.applyMode === 'manual'
})

const showClearButton = computed(() => {
  if (props.config.showClearButton !== undefined) {
    return props.config.showClearButton
  }
  return true
})

// Limpiar el timer de debounce cuando el componente se desmonte
onUnmounted(() => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
})

const dropdownOpen = ref(false)
</script>

<template>
  <div :class="config.containerClass">
    <!-- Header Slot (opcional) -->
    <div v-if="showHeaderSlot || $slots.header" class="mb-2">
      <slot name="header"></slot>
    </div>

    <!-- Variante Default: Barra de filtros con quick y dropdown avanzado -->
    <template v-if="variant === 'default'">
      <div
        :class="[
          'flex flex-wrap items-center gap-3 rounded-lg bg-muted/30 border border-muted p-2',
          config.quickFiltersClass,
        ]"
      >
        <!-- Filtros Rápidos (Izquierda) -->
        <div class="flex items-center gap-2 flex-wrap flex-1">
          <FiltersWrapper
            :fields="quickFilters"
            :filters="localFilters"
            location="quick"
            :compact="true"
            :show-label="true"
            variant="default"
            @update:filters="handleFiltersUpdate"
          >
            <template #additional-filters>
              <slot name="quick-filters"></slot>
            </template>
          </FiltersWrapper>
        </div>

        <!-- Filtros Avanzados y Acciones (Derecha) -->
        <div class="flex flex-wrap items-center gap-2">
          <!-- Popover de Filtros Avanzados -->
          <Popover v-if="advancedFilters.length > 0" v-model:open="dropdownOpen">
            <PopoverTrigger as-child>
              <Button
                :variant="hasActiveFilters ? 'default' : 'outline'"
                size="sm"
                :class="[
                  'h-8 text-xs transition-all',
                  hasActiveFilters && 'bg-primary hover:bg-primary/90',
                ]"
              >
                <Filter class="h-3.5 w-3.5 mr-1.5" />
                {{ t('nadota.moreFilters') }}
                <Badge
                  v-if="hasActiveFilters"
                  class="ml-1.5 h-5 min-w-5 px-1.5 text-[10px] font-semibold bg-primary-foreground text-primary rounded-full"
                >
                  {{ activeFiltersCount }}
                </Badge>
              </Button>
            </PopoverTrigger>

            <PopoverContent
              align="end"
              :collision-padding="16"
              class="w-[min(600px,calc(100vw-2rem))] max-h-[600px] overflow-y-auto p-4"
              @interact-outside.prevent
            >
              <div class="space-y-4 pb-4">
                <!-- Title -->
                <div class="space-y-2">
                  <h4 class="font-semibold text-sm">
                    {{ config.advancedFiltersTitle || t('nadota.advancedFilters') }}
                  </h4>
                  <p v-if="activeFiltersCount > 0" class="text-xs text-muted-foreground">
                    {{ t('nadota.activeFilters', { count: activeFiltersCount }) }}
                  </p>
                </div>

                <!-- Filters Wrapper en modo popover -->
                <FiltersWrapper
                  :fields="advancedFilters"
                  :filters="localFilters"
                  location="advanced"
                  :compact="true"
                  :show-label="true"
                  variant="dropdown"
                  @update:filters="handleFiltersUpdate"
                >
                  <template #additional-filters>
                    <slot name="advanced-filters"></slot>
                  </template>
                </FiltersWrapper>
              </div>

              <!-- Footer con botones de acción dentro del popover -->
              <div v-if="showActions" class="pt-3 border-t flex items-center justify-end gap-2">
                <FilterActions
                  :show-apply="showApplyButton"
                  :show-clear="showClearButton"
                  :apply-text="config.applyButtonText"
                  :clear-text="config.clearButtonText"
                  @apply="applyFilters"
                  @clear="clearFilters"
                />
              </div>
            </PopoverContent>
          </Popover>

          <!-- Botones de Acción (solo si no hay filtros avanzados con popover) -->
          <FilterActions
            v-if="showActions && advancedFilters.length === 0"
            :show-apply="showApplyButton"
            :show-clear="showClearButton"
            :apply-text="config.applyButtonText"
            :clear-text="config.clearButtonText"
            @apply="applyFilters"
            @clear="clearFilters"
          />

          <!-- Slot para acciones adicionales -->
          <slot name="actions"></slot>
        </div>
      </div>
    </template>

    <!-- Variante Card: Filtros en una card -->
    <template v-else-if="variant === 'card'">
      <div class="p-4 rounded-lg bg-card shadow-sm">
        <FiltersWrapper
          :fields="props.config.fields"
          :filters="localFilters"
          :compact="false"
          :show-label="true"
          variant="card"
          @update:filters="handleFiltersUpdate"
        >
          <template #additional-filters>
            <slot name="additional-filters"></slot>
          </template>
        </FiltersWrapper>

        <!-- Botones de Acción -->
        <div v-if="showActions" class="mt-4 flex justify-end gap-2">
          <FilterActions
            :show-apply="showApplyButton"
            :show-clear="showClearButton"
            :apply-text="config.applyButtonText"
            :clear-text="config.clearButtonText"
            @apply="applyFilters"
            @clear="clearFilters"
          />
        </div>
      </div>
    </template>

    <!-- Variante Dropdown: Solo popover -->
    <template v-else-if="variant === 'dropdown'">
      <Popover v-model:open="dropdownOpen">
        <PopoverTrigger as-child>
          <Button
            :variant="hasActiveFilters ? 'default' : 'outline'"
            size="sm"
            :class="[
              'h-8 text-xs transition-all',
              hasActiveFilters && 'bg-primary hover:bg-primary/90',
            ]"
          >
            <Filter class="h-3.5 w-3.5 mr-1.5" />
            {{ t('nadota.common.filters') }}
            <Badge
              v-if="hasActiveFilters"
              class="ml-1.5 h-5 min-w-5 px-1.5 text-[10px] font-semibold bg-primary-foreground text-primary rounded-full"
            >
              {{ activeFiltersCount }}
            </Badge>
          </Button>
        </PopoverTrigger>

        <PopoverContent align="end" :collision-padding="16" class="w-[min(600px,calc(100vw-2rem))] max-h-[600px] overflow-y-auto p-4">
          <div class="space-y-4 pb-4">
            <!-- Title -->
            <div class="space-y-2 pb-3 border-b">
              <h4 class="font-semibold text-sm">
                {{ t('nadota.common.filters') }}
              </h4>
              <p v-if="activeFiltersCount > 0" class="text-xs text-muted-foreground">
                {{ t('nadota.activeFilters', { count: activeFiltersCount }) }}
              </p>
            </div>

            <!-- Filters Wrapper -->
            <FiltersWrapper
              :fields="props.config.fields"
              :filters="localFilters"
              :compact="true"
              :show-label="true"
              variant="dropdown"
              @update:filters="handleFiltersUpdate"
            >
              <template #additional-filters>
                <slot name="additional-filters"></slot>
              </template>
            </FiltersWrapper>
          </div>

          <!-- Footer con botones de acción -->
          <div
            v-if="showActions"
            class="pt-3 border-t flex items-center justify-end gap-2"
          >
            <FilterActions
              :show-apply="showApplyButton"
              :show-clear="showClearButton"
              :apply-text="config.applyButtonText"
              :clear-text="config.clearButtonText"
              @apply="applyFilters"
              @clear="clearFilters"
            />
          </div>
        </PopoverContent>
      </Popover>
    </template>
  </div>
</template>
