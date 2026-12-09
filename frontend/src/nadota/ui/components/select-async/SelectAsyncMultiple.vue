<!-- SelectAsyncMultiple.vue -->
<script setup lang="ts">
import { ref, watch, onBeforeUnmount, computed, toRef, onMounted } from 'vue'
import { useVModel } from '@vueuse/core'
import type { HTMLAttributes } from 'vue'
import { cn } from '@/modules/nadota/utils/cn'
import { Input } from '@/modules/nadota/ui/components/input'
import { Badge } from '@/modules/nadota/ui/components/badge'
import { Checkbox } from '@/modules/nadota/ui/components/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/components/popover'
import { ChevronsUpDown, Loader2, Search, X } from 'lucide-vue-next'
import { useSelectAsyncQuery } from './useSelectAsyncQuery'
import { useSelectedOptionsCache } from './useSelectedOptionsCache'
import { useI18n } from 'vue-i18n'

export interface SelectAsyncOption {
  label: string | number
  value: string | number
  raw?: any // Store the original object from API
}

interface SelectAsyncMultipleProps {
  modelValue?: (string | number)[]
  defaultValue?: (string | number)[]
  optionsUrl: string
  placeholder?: string
  searchPlaceholder?: string
  noDataText?: string
  loadingText?: string
  clearable?: boolean
  disabled?: boolean
  class?: HTMLAttributes['class']
  searchDebounce?: number
  minSearchLength?: number
  autoFetch?: boolean
  preload?: boolean
  filterFunction?: (options: SelectAsyncOption[]) => SelectAsyncOption[]
  enableCache?: boolean
  staleTime?: number
  cacheTime?: number
  maxItems?: number // Maximum number of items that can be selected
  /**
   * Opciones ya conocidas para los valores de `modelValue` (edición: los objetos hidratados del
   * registro). Pintan la etiqueta del badge sin esperar el fetch y la conservan aunque el endpoint
   * ya no devuelva ese valor — sin esto un valor precargado se muestra como su id pelado.
   * Equivalente al `selectedLabel`/`initialValueId` de `SelectAsync`.
   */
  initialOptions?: SelectAsyncOption[]
  /**
   * Params extra para la petición de opciones (ej. `{ scope: { grade: 5 } }` de `scopedBy()` en
   * nadota). Si cambian, las opciones se vuelven a pedir.
   */
  optionsParams?: Record<string, unknown>
}

const props = withDefaults(defineProps<SelectAsyncMultipleProps>(), {
  modelValue: () => [],
  placeholder: undefined,
  searchPlaceholder: undefined,
  noDataText: undefined,
  loadingText: undefined,
  clearable: true,
  disabled: false,
  searchDebounce: 300,
  minSearchLength: 0,
  autoFetch: true,
  preload: false,
  enableCache: true,
  staleTime: 5 * 60 * 1000, // 5 minutes
  cacheTime: 10 * 60 * 1000, // 10 minutes
  maxItems: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: (string | number)[]]
  change: [value: (string | number)[]]
  search: [query: string]
  select: [items: SelectAsyncOption[]]
}>()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.defaultValue ?? [],
})

const { t } = useI18n()

const resolvedPlaceholder = computed(() => props.placeholder ?? t('nadotaUi.selectOptions'))
const resolvedSearchPlaceholder = computed(() => props.searchPlaceholder ?? t('nadotaUi.searchOptions'))
const resolvedNoDataText = computed(() => props.noDataText ?? t('nadotaUi.noDataFound'))
const resolvedLoadingText = computed(() => props.loadingText ?? t('nadotaUi.loadingOptions'))

const open = ref(false)
const searchQuery = ref('')
const debouncedSearchQuery = ref('')
// `ReturnType<typeof setTimeout>` y no `NodeJS.Timeout`: acá corre el `setTimeout` del browser
// (devuelve `number`) y los tipos de Node no están en este proyecto. Es lo que ya hace `SelectAsync`.
let searchTimeout: ReturnType<typeof setTimeout> | null = null

// Enable fetching: cuando el popover está abierto, cuando preload es true, o en el mount inicial
const shouldFetchEnabled = ref(false)
const enabled = computed(() => shouldFetchEnabled.value || open.value)

// Use TanStack Query for caching
const { options, loading, refetch, invalidateCache, clearCache } = useSelectAsyncQuery({
  optionsUrl: toRef(props, 'optionsUrl'),
  searchQuery: debouncedSearchQuery,
  enabled,
  extraParams: toRef(props, 'optionsParams'),
  enableCache: props.enableCache,
  staleTime: props.staleTime,
  cacheTime: props.cacheTime,
  minSearchLength: props.minSearchLength,
  filterFunction: props.filterFunction,
})

// Normalizar valores a string para comparaciones consistentes (API puede devolver strings o numbers)
const normalizeValue = (v: string | number) => String(v)

// Memoria de opciones conocidas por valor: pinta los badges de lo seleccionado aunque no estén en
// las options actuales (búsqueda en curso, catálogo sin cargar, valor precargado que el endpoint
// ya no devuelve). Ver `useSelectedOptionsCache`.
const {
  selectedOptions,
  get: cachedOption,
  remember: rememberOption,
  clear: forgetOptions,
} = useSelectedOptionsCache({
  modelValue,
  options,
  initialOptions: () => props.initialOptions,
})

const isMaxReached = computed(() => {
  if (!props.maxItems) return false
  return modelValue.value.length >= props.maxItems
})

// `string | number` porque el `Input` de shadcn emite el modelo sin estrechar; lo que entra
// siempre es texto tipeado, así que normalizar acá alcanza (igual que en `SelectAsync`).
const handleSearch = (rawValue: string | number) => {
  const value = String(rawValue ?? '')
  searchQuery.value = value
  emit('search', value)

  if (searchTimeout) {
    clearTimeout(searchTimeout)
    searchTimeout = null
  }

  searchTimeout = setTimeout(() => {
    debouncedSearchQuery.value = value
    searchTimeout = null
  }, props.searchDebounce)
}

const toggleSelect = (option: SelectAsyncOption) => {
  const currentValues = [...(modelValue.value || [])]
  const index = currentValues.findIndex((v) => normalizeValue(v) === normalizeValue(option.value))

  if (index > -1) {
    // Remove if already selected
    currentValues.splice(index, 1)
  } else {
    // Add if not selected (and max not reached)
    if (!isMaxReached.value) {
      currentValues.push(option.value)
      rememberOption(option)
    }
  }

  modelValue.value = currentValues
  emit('change', currentValues)

  const selectedItems = currentValues
    .map((v) => cachedOption(v))
    .filter((opt): opt is SelectAsyncOption => opt !== undefined)
  emit('select', selectedItems)
}

const removeItem = (value: string | number) => {
  const currentValues = [...(modelValue.value || [])]
  const index = currentValues.findIndex((v) => normalizeValue(v) === normalizeValue(value))

  if (index > -1) {
    currentValues.splice(index, 1)
    modelValue.value = currentValues
    emit('change', currentValues)

    const selectedItems = currentValues
      .map((v) => cachedOption(v))
      .filter((opt): opt is SelectAsyncOption => opt !== undefined)
    emit('select', selectedItems)
  }
}

const handleClear = () => {
  modelValue.value = []
  emit('change', [])
  emit('select', [])
}

const isSelected = (value: string | number) => {
  return modelValue.value?.some((v) => normalizeValue(v) === normalizeValue(value)) || false
}

// Cuando se abre el popover, resetear la búsqueda
watch(open, (isOpen) => {
  if (isOpen) {
    // Fetch inicial cuando se abre
    if (!shouldFetchEnabled.value) {
      shouldFetchEnabled.value = true
    }
  }
  if (!isOpen) {
    searchQuery.value = ''
    debouncedSearchQuery.value = ''
  }
})

// Preload: hacer fetch inicial cuando el componente se monta y preload es true
onMounted(() => {
  if (props.preload) {
    shouldFetchEnabled.value = true
  }
})

// Watch preload prop changes
watch(
  () => props.preload,
  (newPreload) => {
    if (newPreload && !shouldFetchEnabled.value) {
      shouldFetchEnabled.value = true
    }
  },
)

onBeforeUnmount(() => {
  if (searchTimeout) {
    clearTimeout(searchTimeout)
    searchTimeout = null
  }
})

defineExpose({
  options,
  loading,
  refetch,
  invalidateCache,
  clearCache,
})

watch(
  () => props.optionsUrl,
  (newUrl, oldUrl) => {
    if (newUrl !== oldUrl) {
      // Limpiar cache cuando cambia la URL
      forgetOptions()
      debouncedSearchQuery.value = searchQuery.value
    }
  },
)
</script>

<template>
  <div :class="cn('w-full')">
    <div class="relative w-full">
      <Popover v-model:open="open">
        <PopoverTrigger as-child>
          <button
            role="combobox"
            :aria-expanded="open"
            :aria-haspopup="true"
            :disabled="disabled"
            :class="
              cn(
                'min-h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-base transition-[color,border-color,box-shadow] duration-200 outline-none md:text-sm',
                'hover:border-input focus-visible:border-ring focus-visible:ring-ring/20 focus-visible:ring-[3px]',
                'dark:bg-background dark:hover:bg-muted/50 dark:focus-visible:bg-muted/50 dark:border-border',
                'disabled:cursor-not-allowed disabled:opacity-50',
                'flex items-center justify-between text-left',
                clearable && modelValue && modelValue.length > 0 ? 'pr-12' : '',
                props.class,
              )
            "
          >
            <div class="flex-1 min-w-0 flex items-center gap-1.5 flex-wrap">
              <!-- Selected badges -->
              <template v-if="selectedOptions.length > 0">
                <Badge
                  v-for="option in selectedOptions"
                  :key="option.value"
                  variant="secondary"
                  class="text-xs px-1.5 py-0.5 gap-1 max-w-full overflow-hidden"
                >
                  <span class="truncate" :title="String(option.label)">{{ option.label }}</span>
                  <span
                    class="inline-flex items-center justify-center h-3 w-3 shrink-0 cursor-pointer hover:bg-accent rounded-sm"
                    @click.stop="removeItem(option.value)"
                    @pointerdown.stop
                  >
                    <X class="h-3 w-3 pointer-events-none" />
                  </span>
                </Badge>
              </template>
              <!-- Placeholder -->
              <span v-else class="text-muted-foreground truncate">{{ resolvedPlaceholder }}</span>
            </div>
            <div class="flex items-center gap-1 ml-2 shrink-0">
              <Loader2 v-if="loading" class="h-4 w-4 shrink-0 animate-spin" />
              <ChevronsUpDown v-else class="h-4 w-4 shrink-0 opacity-50" />
            </div>
          </button>
        </PopoverTrigger>

        <!-- Ancho: al menos el del campo, y crece hasta 28rem para que un nombre largo se lea
             entero (antes era exactamente el del trigger, y en columnas angostas —p. ej. el riel
             de órdenes— todo se cortaba). Las opciones hacen salto de línea en vez de `truncate`. -->
        <PopoverContent
          align="start"
          side="bottom"
          :side-offset="4"
          :collision-padding="8"
          class="w-max min-w-[var(--reka-popover-trigger-width)] max-w-[min(28rem,calc(100vw-2rem))] p-0"
        >
          <div class="flex flex-col">
            <!-- Search input -->
            <div class="flex items-center border-b px-3">
              <Search class="h-4 w-4 shrink-0 opacity-50 mr-2" />
              <Input
                :model-value="searchQuery"
                @update:model-value="handleSearch"
                class="flex h-9 w-full rounded-md bg-transparent dark:bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 border-0 focus-visible:ring-transparent focus-visible:ring-offset-0"
                :placeholder="resolvedSearchPlaceholder"
              />
            </div>

            <!-- Selected count -->
            <div
              v-if="modelValue && modelValue.length > 0"
              class="px-3 py-2 text-xs text-muted-foreground border-b bg-muted/30"
            >
              {{ modelValue.length }}
              {{ t(modelValue.length > 1 ? 'nadotaUi.selectedPlural' : 'nadotaUi.selectedSingular') }}
              <span v-if="maxItems"> / {{ maxItems }} {{ t('nadotaUi.max') }}</span>
            </div>

            <!-- Loading state -->
            <div v-if="loading" class="py-6 text-center text-sm">
              <Loader2 class="h-4 w-4 animate-spin mx-auto mb-2" />
              {{ resolvedLoadingText }}
            </div>

            <!-- Options list -->
            <div v-else class="max-h-[300px] overflow-y-auto">
              <div
                v-if="options.length === 0"
                class="py-6 text-center text-sm text-muted-foreground"
              >
                {{ resolvedNoDataText }}
              </div>

              <div
                v-for="option in options"
                :key="option.value"
                @click="toggleSelect(option)"
                :class="
                  cn(
                    'relative flex select-none items-center rounded-sm px-2 py-2 text-sm outline-none cursor-pointer overflow-hidden',
                    'hover:bg-accent hover:text-accent-foreground',
                    isSelected(option.value) && 'bg-accent/50',
                    isMaxReached && !isSelected(option.value) && 'opacity-50 cursor-not-allowed',
                  )
                "
              >
                <Checkbox
                  :model-value="isSelected(option.value)"
                  class="mr-2 shrink-0 pointer-events-none"
                  :disabled="isMaxReached && !isSelected(option.value)"
                />
                <slot name="option" :option="option" :is-selected="isSelected(option.value)">
                  <span class="flex-1 min-w-0 break-words">{{ option.label }}</span>
                </slot>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <!-- Clear button -->
      <button
        v-if="clearable && modelValue && modelValue.length > 0"
        type="button"
        @click.stop="handleClear"
        :disabled="disabled"
        class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50 z-10"
        :title="$t('nadotaUi.clearAll')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>
  </div>
</template>
