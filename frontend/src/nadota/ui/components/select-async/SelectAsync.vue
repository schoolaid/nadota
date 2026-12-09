<!-- SelectAsync.vue -->
<script setup lang="ts">
import { ref, watch, onBeforeUnmount, computed, toRef, useSlots, useId, useAttrs } from 'vue'
import { useVModel } from '@vueuse/core'
import type { HTMLAttributes } from 'vue'
import { cn } from '@/modules/nadota/utils/cn'
import { filterAllowedOptions } from '@/modules/nadota/utils/filterAllowedOptions'
import { Input } from '@/modules/nadota/ui/components/input'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '@/modules/nadota/ui/components/popover'
import { Check, ChevronsUpDown, Loader2, Search, X } from 'lucide-vue-next'
import { useSelectAsyncQuery } from './useSelectAsyncQuery'
import { resolveInlineSearch } from './inlineSearchMode'
import { useSelectAsyncCombobox } from './useSelectAsyncCombobox'
import { nadotaHttp } from '@/modules/nadota/runtime'
import { useI18n } from 'vue-i18n'

export interface SelectAsyncOption {
  label: string | number
  value: string | number
  raw?: any // Store the original object from API
}

interface SelectAsyncProps {
  modelValue?: string | number | null
  defaultValue?: string | number | null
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
  selectedLabel?: string
  filterFunction?: (options: SelectAsyncOption[]) => SelectAsyncOption[]
  enableCache?: boolean
  staleTime?: number
  cacheTime?: number
  /** Si se muestra el campo de búsqueda. Default: true */
  searchable?: boolean
  /**
   * Si el trigger es el propio buscador (input) en vez del botón clásico.
   * Default: true. Cae automáticamente al botón si `searchable` es false o si
   * el consumidor pasa el slot `#selected`. Ver `inlineSearchMode.ts`.
   */
  inlineSearch?: boolean
  /**
   * ID de un valor inicial que necesita ser cargado
   * Cuando se proporciona, el componente hará una petición para obtener el label
   * Útil para casos de prefill donde solo tenemos el ID
   */
  initialValueId?: string | number | null
  /**
   * URL para resolver el label de `initialValueId`. Default: `optionsUrl`.
   *
   * Existe para cuando `optionsUrl` lleva filtros que **recortan el listado** (no flags de
   * detalle): buscar un id puntual a través de un listado filtrado puede no devolverlo, y el
   * campo se queda sin etiqueta aunque el valor sea perfectamente válido. Caso real: el buscador
   * de clientes filtra por `active=true` de fábrica, y un deeplink `?customerId=` a un cliente
   * inactivo no resolvía su nombre. Quien filtre el listado pasa acá la URL sin esos filtros.
   * (Ese buscador ya no lo usa: el listado de clientes ni siquiera filtra por `filters[id]`, y
   * `CustomerSelector` resuelve la etiqueta con el detalle del cliente.)
   */
  initialValueUrl?: string
  /**
   * Muestra un hint al pie de la lista indicando que no se muestran todos los resultados.
   * Si es true, usa el texto por defecto. Si es string, usa ese texto.
   */
  searchHint?: boolean | string
  /**
   * Dibuja una lupa dentro del campo (y le abre espacio a la izquierda). Opt-in: solo
   * para los buscadores de verdad (producto, cliente), donde el campo se lee como
   * "buscá acá" en vez de como un desplegable más. Sin efecto en el trigger de botón.
   */
  searchIcon?: boolean
  /**
   * Si viene, solo se pintan las opciones cuyo `value` esté acá. Vacío/ausente = todas.
   * Fail-open vía `filterAllowedOptions`: si la intersección queda vacía se muestran todas.
   *
   * **No es un invariante forzado por el componente**: si `modelValue` ya trae un valor que
   * no está en `allowedValues`, este componente NO lo limpia ni lo rechaza. El campo cerrado
   * sigue mostrando la etiqueta de ese valor (vía `selectedOption`, que lee del catálogo
   * crudo), el desplegable simplemente no lo ofrece como opción para volver a elegirlo, y ese
   * valor se sigue enviando tal cual en el submit del form. Garantizar que `modelValue` esté
   * dentro de `allowedValues` — o resetearlo si no lo está — es responsabilidad de quien use
   * el componente (p. ej. sembrar con `resolveSeedCustomerModel`).
   */
  allowedValues?: (string | number)[]
  /**
   * Nombre accesible del campo, para cuando NO hay `<Label>` visible al lado (el selector
   * de evento del header de `events`: su etiqueta es el propio valor). Va al trigger —el
   * `input[role=combobox]` o el botón—, no al `div` raíz: un `aria-label` caído por
   * `$attrs` en el wrapper no lo nombra, porque el wrapper no tiene rol.
   */
  ariaLabel?: string
  /**
   * Params extra para la petición de opciones (ej. `{ scope: { grade: 5 } }` de `scopedBy()` en
   * nadota). Si cambian, las opciones se vuelven a pedir.
   */
  optionsParams?: Record<string, unknown>
}

/**
 * `id`, `name` y `aria-describedby`/`aria-invalid` (los pone `FormControl` del form) van al control
 * que recibe el foco —el input inline o el botón—, para que `<label for>` lo enfoque y el lector de
 * pantalla los asocie. El resto de atributos (`data-tour`, etc.) sigue en la raíz, como antes.
 */
defineOptions({ inheritAttrs: false })
const TRIGGER_ATTRS = new Set(['id', 'name', 'aria-describedby', 'aria-invalid'])
const attrs = useAttrs()
const triggerAttrs = computed(() =>
  Object.fromEntries(Object.entries(attrs).filter(([key]) => TRIGGER_ATTRS.has(key))),
)
const rootAttrs = computed(() =>
  Object.fromEntries(Object.entries(attrs).filter(([key]) => !TRIGGER_ATTRS.has(key))),
)

const props = withDefaults(defineProps<SelectAsyncProps>(), {
  placeholder: undefined,
  searchPlaceholder: undefined,
  noDataText: undefined,
  loadingText: undefined,
  clearable: false,
  disabled: false,
  searchDebounce: 500,
  minSearchLength: 0,
  autoFetch: true,
  preload: false,
  enableCache: true,
  staleTime: 5 * 60 * 1000, // 5 minutes
  cacheTime: 10 * 60 * 1000, // 10 minutes
  searchable: true,
  inlineSearch: true,
  searchIcon: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  change: [value: string | number | null]
  search: [query: string]
  select: [item: SelectAsyncOption | null]
}>()

const { t } = useI18n()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.defaultValue ?? null,
})

const resolvedPlaceholder = computed(() => props.placeholder ?? t('nadotaUi.selectOption'))
const resolvedSearchPlaceholder = computed(() => props.searchPlaceholder ?? t('nadotaUi.searchOption'))
const resolvedNoDataText = computed(() => props.noDataText ?? t('nadotaUi.noDataFound'))
const resolvedLoadingText = computed(() => props.loadingText ?? t('nadotaUi.loadingOptions'))

const slots = useSlots()
const inlineSearchActive = computed(() =>
  resolveInlineSearch({
    inlineSearch: props.inlineSearch,
    searchable: props.searchable,
    hasSelectedSlot: !!slots.selected,
  }),
)

const listboxId = `select-async-${useId()}`
const inputEl = ref<HTMLInputElement | null>(null)
const triggerWrapper = ref<HTMLElement | null>(null)

const open = ref(false)
const searchQuery = ref('')
const debouncedSearchQuery = ref('')
let searchTimeout: ReturnType<typeof setTimeout> | null = null

// Store the selected option separately to persist it when options change
const cachedSelectedOption = ref<SelectAsyncOption | null>(null)

// Loading state for initial value fetch
const loadingInitialValue = ref(false)

// Enable fetching when popover is open or when preload is true
const enabled = computed(() => open.value || props.preload)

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

// `options` cruda queda para resolver la etiqueta de lo ya seleccionado (`selectedOption`) y
// para `defineExpose`, que es el catálogo real de la query. Lo que se OFRECE para elegir —
// la lista pintada y la navegación por teclado (`useSelectAsyncCombobox`) — usa esta,
// filtrada vía `filterAllowedOptions`.
const visibleOptions = computed(() => filterAllowedOptions(options.value, props.allowedValues))

const selectedOption = computed(() => {
  if (!modelValue.value) return null
  const mv = String(modelValue.value)
  const fromOptions = options.value.find((opt) => String(opt.value) === mv)
  if (fromOptions) return fromOptions
  if (cachedSelectedOption.value && String(cachedSelectedOption.value.value) === mv) {
    return cachedSelectedOption.value
  }
  return null
})

/**
 * Etiqueta real de lo seleccionado, o cadena vacía si no hay nada que mostrar.
 * Es lo que consume el trigger inline: un `<input>` tiene su propio atributo
 * `placeholder`, así que meterle el placeholder como `value` lo haría parecer
 * relleno (y el select-all seleccionaría el placeholder).
 */
const selectedLabelText = computed(() => {
  if (modelValue.value === null || modelValue.value === undefined) return ''

  // Show loading while fetching initial value
  if (loadingInitialValue.value) {
    return resolvedLoadingText.value
  }

  // Priorizar la opción seleccionada (encontrada en options o cached por el usuario)
  if (selectedOption.value?.label) {
    // String(): `label` admite números, pero esto es texto de display.
    return String(selectedOption.value.label)
  }

  // Fallback a selectedLabel (para valor inicial antes de cargar opciones)
  if (props.selectedLabel) {
    return props.selectedLabel
  }

  return ''
})

/** Texto del trigger de botón, que sí pinta el placeholder como contenido. */
const displayText = computed(() => selectedLabelText.value || resolvedPlaceholder.value)

// Wrapper for backward compatibility
const fetchOptions = async (search = '') => {
  debouncedSearchQuery.value = search
  await refetch()
}

// `string | number` porque el `Input` de shadcn emite el modelo sin estrechar (su `v-model`
// admite número); lo que entra siempre es texto tipeado, así que normalizar acá alcanza.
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

const handleSelect = (value: string | number) => {
  const selectedItem = options.value.find((opt) => String(opt.value) === String(value))
  // Cache the selected option so it persists when options change
  if (selectedItem) {
    cachedSelectedOption.value = selectedItem
  }
  modelValue.value = value
  emit('change', value)
  emit('select', selectedItem || null)
  open.value = false
}

const handleClear = () => {
  modelValue.value = null
  cachedSelectedOption.value = null
  emit('change', null)
  emit('select', null)
}

/**
 * Descarta la búsqueda en curso. Cancela también el debounce pendiente: sin eso,
 * un timeout en vuelo escribía `debouncedSearchQuery` después del reset.
 */
const resetSearch = () => {
  if (searchTimeout) {
    clearTimeout(searchTimeout)
    searchTimeout = null
  }
  searchQuery.value = ''
  debouncedSearchQuery.value = ''
}

watch(open, (isOpen) => {
  if (!isOpen) resetSearch()
})

const {
  inputText,
  isSearching,
  highlightedIndex,
  handleClick: openOnClick,
  handleInput: handleTriggerInput,
  handleKeydown: handleTriggerKeydown,
  handleBlur: handleTriggerBlur,
  selectOption,
} = useSelectAsyncCombobox({
  open,
  displayText: selectedLabelText,
  options: visibleOptions,
  selectedValue: modelValue,
  onSearch: handleSearch,
  onResetSearch: resetSearch,
  onSelect: handleSelect,
})

/**
 * Seleccionar todo el texto: escribir reemplaza la etiqueta de una.
 * Sólo mientras el input muestra la etiqueta — si el usuario ya está escribiendo,
 * un select-all le impediría corregir lo que lleva tecleado.
 */
const selectAllIfShowingLabel = () => {
  if (!isSearching.value) inputEl.value?.select()
}

/** Llegar por Tab: no abre el panel, sólo deja el texto listo para reemplazar. */
const handleTriggerFocus = () => {
  selectAllIfShowingLabel()
}

/**
 * El click abre el panel. El select-all se repite aquí porque el `mouseup` del
 * propio click reposiciona el caret y deshace el que hizo `focus`.
 */
const handleTriggerClick = () => {
  openOnClick()
  selectAllIfShowingLabel()
}

/**
 * reka cierra el popover ante cualquier pointerdown fuera del contenido, y el
 * input ES el ancla (está fuera). Sin este guard, clicar el input abierto cerraría
 * y reabriría el panel con parpadeo.
 */
/**
 * Cierre por blur del trigger-buscador, salvo que el foco se haya ido DENTRO del panel.
 *
 * Las filas de opción se defienden con `@mousedown.prevent` (evitan que el input pierda el
 * foco), pero eso no alcanza para controles reales: un checkbox o un botón en `#panel-header`
 * toma el foco igual al activarse, el input se blurea y el panel se cerraba en la cara del
 * usuario apenas tocaba un filtro. Acá se mira a dónde fue el foco: si aterrizó en el propio
 * panel, no es un abandono. El click afuera lo sigue cerrando reka por su cuenta
 * (`@pointer-down-outside`), así que no queda ningún panel colgado.
 */
const panelEl = ref<HTMLElement | null>(null)
const handleTriggerBlurEvent = (event: FocusEvent) => {
  const next = event.relatedTarget
  if (next instanceof Node && panelEl.value?.contains(next)) return
  handleTriggerBlur()
}

const handlePointerDownOutside = (event: CustomEvent) => {
  const target = (event.detail as { originalEvent?: Event })?.originalEvent?.target
  if (target instanceof Node && triggerWrapper.value?.contains(target)) {
    event.preventDefault()
  }
}

// El resaltado tiene que ser visible al moverse con las flechas.
watch(highlightedIndex, (index) => {
  if (index < 0) return
  document.getElementById(`${listboxId}-opt-${index}`)?.scrollIntoView({ block: 'nearest' })
})

// Clear cached option when modelValue is externally cleared
watch(modelValue, (newValue) => {
  if (newValue === null || newValue === undefined) {
    cachedSelectedOption.value = null
  }
})

/** Una fila del endpoint de opciones, con los nombres alternativos que usan los distintos APIs. */
interface InitialValueItem {
  value?: string | number
  id?: string | number
  label?: string
  name?: string
  title?: string
}

/** Las tres formas en que puede llegar el listado: `{options}`, `{data}` (nadota) o array pelado. */
type InitialValueResponse =
  | { options?: InitialValueItem[]; data?: InitialValueItem[] }
  | InitialValueItem[]

/**
 * Fetch the initial value to get its label
 * This is used when we have an ID from prefill but no label
 * Uses filters[id] parameter to filter by specific ID (nadota API format)
 */
async function fetchInitialValue(valueId: string | number) {
  if (!valueId || !(props.initialValueUrl || props.optionsUrl)) return

  loadingInitialValue.value = true

  try {
    // Use filters[id] parameter to fetch specific item by ID (nadota API format)
    const params = { ...props.optionsParams, 'filters[id]': String(valueId) }
    // El tercer argumento (`false`) que había acá no existe en `get(url, params)` del cliente http: JS lo
    // ignoraba en silencio y TypeScript lo marcaba. Sacarlo no cambia lo que se pide.
    const { data } = await nadotaHttp().get<InitialValueResponse>(
      props.initialValueUrl || props.optionsUrl,
      params,
    )

    // Try to find the item in the response
    const items = Array.isArray(data) ? data : (data?.options ?? data?.data ?? [])
    const item = items.find(
      (opt) => String(opt.value) === String(valueId) || String(opt.id) === String(valueId),
    )

    // El id puede venir en `value` o en `id` según el endpoint; sin ninguno de los dos no hay
    // opción que cachear (el `find` de arriba no lo garantiza para el compilador).
    const value = item?.value ?? item?.id
    if (item && value != null) {
      cachedSelectedOption.value = {
        value,
        label: item.label ?? item.name ?? item.title ?? String(value),
        raw: item,
      }
    }
  } catch (error) {
    console.warn('[SelectAsync] Error fetching initial value:', error)
  } finally {
    loadingInitialValue.value = false
  }
}

// Watch for initialValueId to load the item
watch(
  () => props.initialValueId,
  (valueId) => {
    if (valueId != null && !cachedSelectedOption.value) {
      fetchInitialValue(valueId)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (searchTimeout) {
    clearTimeout(searchTimeout)
    searchTimeout = null
  }
})

// Opt-in imperativo: abrir el menú (reka enfoca el buscador interno al abrir).
// Additivo — no cambia el comportamiento de ningún consumidor que no lo llame.
const focus = () => {
  if (props.disabled) return
  if (inlineSearchActive.value) {
    inputEl.value?.focus()
    inputEl.value?.select()
    open.value = true
    return
  }
  open.value = true
}

defineExpose({
  fetchOptions,
  options,
  loading,
  refetch,
  invalidateCache,
  clearCache,
  focus,
})

watch(
  () => props.optionsUrl,
  (newUrl, oldUrl) => {
    if (newUrl !== oldUrl) {
      debouncedSearchQuery.value = searchQuery.value
    }
  },
)
</script>

<template>
  <div v-bind="rootAttrs" :class="cn('w-full', props.class)">
    <div class="relative w-full">
      <Popover v-model:open="open">
        <!-- Modo inline: el campo ES el buscador -->
        <PopoverAnchor v-if="inlineSearchActive" as-child>
          <div ref="triggerWrapper" class="relative w-full">
            <input
              v-bind="triggerAttrs"
              ref="inputEl"
              type="text"
              role="combobox"
              autocomplete="off"
              :value="inputText"
              :title="modelValue && !open ? String(displayText) : undefined"
              :aria-label="ariaLabel"
              :placeholder="resolvedPlaceholder"
              :disabled="disabled"
              :aria-expanded="open"
              aria-haspopup="listbox"
              aria-autocomplete="list"
              :aria-controls="listboxId"
              :aria-activedescendant="
                highlightedIndex >= 0 ? `${listboxId}-opt-${highlightedIndex}` : undefined
              "
              :class="
                cn(
                  'h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-base transition-[color,border-color,box-shadow] duration-200 outline-none md:text-sm',
                  'hover:border-input focus-visible:border-ring focus-visible:ring-ring/20 focus-visible:ring-[3px]',
                  'dark:bg-background dark:hover:bg-muted/50 dark:focus-visible:bg-muted/50 dark:border-border',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                  'truncate placeholder:text-muted-foreground',
                  clearable && modelValue !== null && modelValue !== undefined ? 'pr-16' : 'pr-9',
                  searchIcon && 'pl-9',
                )
              "
              @focus="handleTriggerFocus"
              @click="handleTriggerClick"
              @input="handleTriggerInput(($event.target as HTMLInputElement).value)"
              @keydown="handleTriggerKeydown"
              @blur="handleTriggerBlurEvent"
            />
            <Search
              v-if="searchIcon"
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70"
            />
            <div
              class="absolute top-1/2 -translate-y-1/2 flex items-center pointer-events-none"
              :class="
                clearable && modelValue !== null && modelValue !== undefined
                  ? 'right-10'
                  : 'right-3'
              "
            >
              <Loader2
                v-if="loading || loadingInitialValue"
                class="h-4 w-4 shrink-0 animate-spin"
              />
              <ChevronsUpDown v-else class="h-4 w-4 shrink-0 opacity-50" />
            </div>
          </div>
        </PopoverAnchor>

        <!-- Modo clásico: botón + buscador dentro del popover -->
        <PopoverTrigger v-else as-child>
          <button
            v-bind="triggerAttrs"
            type="button"
            role="combobox"
            :aria-label="ariaLabel"
            :aria-expanded="open"
            :aria-haspopup="true"
            :disabled="disabled"
            :class="
              cn(
                'h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-base transition-[color,border-color,box-shadow] duration-200 outline-none md:text-sm',
                'hover:border-input focus-visible:border-ring focus-visible:ring-ring/20 focus-visible:ring-[3px]',
                'dark:bg-background dark:hover:bg-muted/50 dark:focus-visible:bg-muted/50 dark:border-border',
                'disabled:cursor-not-allowed disabled:opacity-50',
                'flex items-center justify-between text-left',
                clearable && modelValue !== null && modelValue !== undefined ? 'pr-12' : '',
              )
            "
          >
            <!-- `title`: el valor elegido se sigue cortando en el campo; al pasar el mouse se lee entero. -->
            <div
              class="truncate block flex-1 min-w-0"
              :class="!modelValue && 'text-muted-foreground'"
              :title="modelValue ? String(displayText) : undefined"
            >
              <slot name="selected" :option="selectedOption" v-if="selectedOption">
                <span class="truncate">{{ displayText }}</span>
              </slot>
              <span v-else class="truncate">{{ displayText }}</span>
            </div>
            <div class="flex items-center gap-1 ml-2">
              <Loader2
                v-if="loading || loadingInitialValue"
                class="h-4 w-4 shrink-0 animate-spin"
              />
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
          @open-auto-focus.prevent
          @close-auto-focus.prevent
          @pointer-down-outside="handlePointerDownOutside"
        >
          <div ref="panelEl" class="flex flex-col">
            <div
              v-if="searchable && !inlineSearchActive"
              class="flex items-center border-b px-3"
            >
              <Search class="h-4 w-4 shrink-0 opacity-50 mr-2" />
              <Input
                :model-value="searchQuery"
                @update:model-value="handleSearch"
                class="flex h-9 w-full rounded-md bg-transparent dark:bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 border-0 focus-visible:ring-transparent focus-visible:ring-offset-0"
                :placeholder="resolvedSearchPlaceholder"
              />
            </div>

            <!-- Ranura para colgar controles propios del consumidor arriba de la lista
                 (los filtros del buscador de clientes). Va DESPUÉS del buscador interno y
                 antes del listado, así que en modo clásico queda bajo el campo de búsqueda y
                 en modo inline —donde el buscador es el trigger, fuera del popover— encabeza
                 el panel. Sin contenido por defecto: los consumidores que no lo usan pintan
                 exactamente lo mismo que antes. -->
            <div v-if="$slots['panel-header']" class="border-b px-3 py-2">
              <slot name="panel-header" />
            </div>

            <div v-if="loading" class="py-6 text-center text-sm">
              <Loader2 class="h-4 w-4 animate-spin mx-auto mb-2" />
              {{ resolvedLoadingText }}
            </div>

            <div v-else :id="listboxId" role="listbox" class="max-h-[300px] overflow-y-auto">
              <div
                v-if="visibleOptions.length === 0"
                class="py-6 text-center text-sm text-muted-foreground"
              >
                {{ resolvedNoDataText }}
              </div>

              <div
                v-if="searchHint && visibleOptions.length > 0"
                class="px-3 py-1.5 flex items-center gap-1.5 border-b"
              >
                <Search class="h-3 w-3 shrink-0 text-muted-foreground" />
                <span class="text-xs text-muted-foreground">
                  {{
                    typeof searchHint === 'string'
                      ? searchHint
                      : $t('nadotaUi.selectAsyncSearchHint')
                  }}
                </span>
              </div>

              <div
                v-for="(option, index) in visibleOptions"
                :key="option.value"
                :id="`${listboxId}-opt-${index}`"
                role="option"
                :aria-selected="String(modelValue) === String(option.value)"
                @mousedown.prevent
                @click="selectOption(option.value)"
                :class="
                  cn(
                    'relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 overflow-hidden',
                    index === highlightedIndex && 'bg-accent text-accent-foreground',
                  )
                "
              >
                <slot name="option" :option="option" :is-selected="String(modelValue) === String(option.value)">
                  <span class="flex-1 min-w-0 break-words">{{ option.label }}</span>
                </slot>
                <Check
                  :class="
                    cn(
                      'ml-auto h-4 w-4 shrink-0',
                      String(modelValue) === String(option.value) ? 'opacity-100' : 'opacity-0',
                    )
                  "
                />
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <button
        v-if="clearable && modelValue !== null && modelValue !== undefined"
        type="button"
        @click="handleClear"
        :disabled="disabled"
        class="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
        :title="$t('nadotaUi.clearSelection')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>
  </div>
</template>
