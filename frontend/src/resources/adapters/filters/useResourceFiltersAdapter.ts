import { computed, type ComputedRef } from 'vue'
import type { ResourceFilter, ResourceFilterKeys } from '@/modules/resources/interfaces/ResourceFilter'
import type {
  FilterFieldConfig,
  DynamicFiltersConfig,
  SelectOption,
  StatusOption
} from '@/modules/nadota/filters'

/**
 * Color de un Status del backend (los nombres de `Status::addStatus`) al tono del filtro de estados.
 * Mismo criterio que el badge de `fields/index/FieldStatus.vue`.
 */
const STATUS_COLOR_TO_TONE: Record<string, StatusOption['color']> = {
  green: 'success',
  yellow: 'warning',
  orange: 'warning',
  red: 'error',
  blue: 'info',
  purple: 'info',
  gray: 'default',
}

/** `t` de vue-i18n: la clave y, si hace falta, sus parámetros */
type TranslateFn = (key: string, params?: Record<string, unknown>) => string

/**
 * Mapeo del campo `component` de la API a tipos de filtro de DynamicFilters
 * La API envía el nombre del componente (ej: "FilterText", "FilterSelect")
 * y lo mapeamos al tipo correspondiente
 */
const API_COMPONENT_TO_FILTER_TYPE: Record<string, string> = {
  FilterText: 'text',
  FilterSelect: 'select',
  FilterBoolean: 'boolean',
  FilterDate: 'date',
  FilterDateRange: 'dateRange',
  FilterDateTime: 'datetime',
  FilterTime: 'time',
  FilterNumber: 'number',
  FilterNumberRange: 'numberRange',
  FilterDynamicSelect: 'dynamicSelect',
  FilterCheckbox: 'checkbox',
}

/**
 * Mapeo del campo `type` de la API a tipos de filtro de DynamicFilters
 * Se usa como fallback cuando el component no está mapeado
 */
const API_TYPE_TO_FILTER_TYPE: Record<string, string> = {
  text: 'text',
  select: 'select',
  boolean: 'boolean',
  checkbox: 'checkbox',
  date: 'date',
  time: 'time',
  datetime: 'datetime',
  number: 'number',
  belongsTo: 'dynamicSelect',
  belongsToMany: 'dynamicSelect',
  hasMany: 'dynamicSelect',
  morphTo: 'morphTo', // Tipo especial para morphTo
}

/**
 * Determina el tipo de filtro basándose en el campo `component` de la API
 * Si el componente no está mapeado, usa el campo `type` como fallback
 */
function determineFilterType(filter: ResourceFilter): string {
  // Priorizar el campo `component` de la API
  const byComponent = filter.component ? API_COMPONENT_TO_FILTER_TYPE[filter.component] : undefined
  if (byComponent) return byComponent

  // Intentar mapear el type
  const byType = filter.type ? API_TYPE_TO_FILTER_TYPE[filter.type] : undefined
  if (byType) return byType

  // Fallback al campo `type` si no está mapeado
  return filter.type
}

/**
 * Obtiene las claves de filtro para el backend
 * Usa filterKeys si está disponible, sino genera claves por defecto
 */
function getFilterKeys(filter: ResourceFilter): ResourceFilterKeys {
  if (filter.filterKeys) {
    return filter.filterKeys
  }

  // Generar claves por defecto basándose en isRange
  if (filter.isRange) {
    return {
      from: `${filter.key}_from`,
      to: `${filter.key}_to`
    }
  }

  return {
    value: filter.key
  }
}

/**
 * Convierte un ResourceFilter de la API a FilterFieldConfig de DynamicFilters
 */
function convertResourceFilterToFieldConfig(
  filter: ResourceFilter,
  baseUrl?: string,
  translateFn?: TranslateFn
): FilterFieldConfig | null {
  // Función helper para traducir
  const t: TranslateFn = translateFn || ((key: string) => key)

  // Usar el label directamente de la API (es una key de i18n como "fields.firstName")
  const label = t(filter.label)

  // Obtener las claves de filtro del backend
  const filterKeys = getFilterKeys(filter)

  // Usar la clave value de filterKeys como key principal, o filter.key como fallback
  const fieldKey = filterKeys.value || filter.key

  const baseConfig = {
    key: fieldKey,
    label: label,
    placeholder: label,
    location: 'quick' as const,
    clearable: true,
    // Incluir valor por defecto si viene de la API
    ...(filter.value !== null && filter.value !== undefined && filter.value !== ''
      ? { value: filter.value }
      : {})
  }

  // Convertir opciones de la API al formato de DynamicFilters
  // (Exists manda true/false: el select los conserva aunque SelectOption diga string | number)
  const selectOptions: SelectOption[] = filter.options.map((opt) => ({
    label: opt.label,
    value: opt.value as SelectOption['value']
  }))

  // Normalizar props: si es un array vacío, convertirlo a objeto vacío
  // La API puede enviar props como [] o como {}
  const normalizedProps = Array.isArray(filter.props) ? {} : (filter.props || {})

  // Determinar el tipo de filtro usando el campo `component` de la API
  const filterType = determineFilterType(filter)

  // Verificar si es rango usando isRange del filtro o de props
  const isRange = filter.isRange === true || (normalizedProps as { isRange?: boolean }).isRange === true

  // Status (paquete nadota-auditoria): FilterSelect con `type: 'status'` y el color de cada opción
  if (filter.type === 'status' && selectOptions.length > 0) {
    return {
      ...baseConfig,
      type: 'status',
      options: filter.options.map((opt) => ({
        label: opt.label,
        value: opt.value as StatusOption['value'],
        color: STATUS_COLOR_TO_TONE[opt.color ?? ''] ?? 'default',
      })),
    }
  }

  switch (filterType) {
    case 'text': {
      // Intentar traducir 'searchBy', si no existe usar fallback
      const searchByTranslation = t('resources.searchBy', { field: label })
      const placeholder = searchByTranslation !== 'resources.searchBy'
        ? searchByTranslation
        : `Buscar por ${label.toLowerCase()}...`

      return {
        ...baseConfig,
        type: 'text',
        placeholder
      }
    }

    case 'select': {
      if (selectOptions.length === 0) {
        return null // No mostrar si no hay opciones
      }

      // Placeholder para select
      const selectPlaceholder = t('resources.selectOption', { field: label })
      const placeholder = selectPlaceholder !== 'resources.selectOption'
        ? selectPlaceholder
        : `Seleccionar ${label.toLowerCase()}...`

      return {
        ...baseConfig,
        type: 'select',
        placeholder,
        options: selectOptions
      }
    }

    case 'boolean':
    case 'checkbox': {
      // Si tiene opciones, usar select para permitir filtrar por Sí/No
      if (selectOptions.length > 0) {
        return {
          ...baseConfig,
          type: 'select',
          options: selectOptions
        }
      }

      // Si no, usar checkbox
      return {
        ...baseConfig,
        type: 'checkbox',
        label: label
      }
    }

    case 'date':
    case 'dateRange': {
      // Si es rango, usar dateRange con las claves del backend
      if (isRange || filter.component === 'FilterDateRange') {
        return {
          ...baseConfig,
          type: 'dateRange',
          // Usar filterKeys del backend si están disponibles
          keyFrom: filterKeys.from || `${filter.key}_from`,
          keyTo: filterKeys.to || `${filter.key}_to`,
          labelFrom: t('resources.dateFrom') || 'Desde',
          labelTo: t('resources.dateTo') || 'Hasta',
          outputFormat: 'iso'
        }
      }

      // Placeholder para date
      // Sin `translateFn`, `t` devuelve la clave tal cual: en ese caso va el texto armado aquí.
      const dateKey = 'nadota.common.selectDate'
      const datePlaceholder = t(dateKey, { field: label })
      const placeholder = datePlaceholder !== dateKey
        ? datePlaceholder
        : `Seleccionar ${label.toLowerCase()}...`

      return {
        ...baseConfig,
        type: 'date',
        placeholder,
        outputFormat: 'iso'
      }
    }

    case 'datetime': {
      const props = normalizedProps as {
        format?: string
        dateOnly?: boolean
        timeOnly?: boolean
        isRange?: boolean
      }

      // Si es rango, usar dateRange
      if (isRange || filter.component === 'FilterDateRange') {
        return {
          ...baseConfig,
          type: 'dateRange',
          keyFrom: filterKeys.from || `${filter.key}_from`,
          keyTo: filterKeys.to || `${filter.key}_to`,
          labelFrom: t('resources.dateFrom') || 'Desde',
          labelTo: t('resources.dateTo') || 'Hasta',
          outputFormat: 'iso'
        }
      }

      // Si es solo fecha (dateOnly), usar date
      if (props.dateOnly) {
        return {
          ...baseConfig,
          type: 'date',
          outputFormat: 'iso'
        }
      }

      // Usar datetime para fecha y hora
      return {
        ...baseConfig,
        type: 'datetime',
        outputFormat: 'datetime-local'
      }
    }

    case 'number':
    case 'numberRange': {
      // Si es rango numérico
      if (isRange || filter.component === 'FilterNumberRange') {
        return {
          ...baseConfig,
          type: 'numberRange',
          keyFrom: filterKeys.from || `${filter.key}_from`,
          keyTo: filterKeys.to || `${filter.key}_to`,
          labelFrom: t('resources.min') || 'Mín',
          labelTo: t('resources.max') || 'Máx'
        }
      }

      // Placeholder para number
      const numberPlaceholder = t('resources.enterNumber', { field: label })
      const placeholder = numberPlaceholder !== 'resources.enterNumber'
        ? numberPlaceholder
        : `Ingresar ${label.toLowerCase()}...`

      return {
        ...baseConfig,
        type: 'number',
        placeholder
      }
    }

    case 'morphTo': {
      // MorphTo es especial - necesita dos campos (tipo + id)
      // Por ahora, si tiene opciones pre-cargadas, usar select
      // Si tiene endpoint, usar selectAsync
      // TODO: Crear FilterMorphTo para manejar el caso completo
      const props = normalizedProps as {
        endpoint?: string
        optionsUrl?: string
        morphTypes?: Array<{ type: string; label: string; optionsUrl?: string }>
        multiple?: boolean
        searchable?: boolean
      }

      // Si tiene opciones pre-cargadas (posiblemente de todos los tipos combinados)
      if (selectOptions.length > 0) {
        return {
          ...baseConfig,
          type: 'select',
          options: selectOptions
        }
      }

      // Si tiene endpoint, usar selectAsync
      let optionsUrl = props.optionsUrl || props.endpoint || (filter as any).endpoint || ''

      if (optionsUrl && !optionsUrl.startsWith('http')) {
        if (optionsUrl.startsWith('/nadota-api/')) {
          // Ya está completo
        } else if (baseUrl) {
          optionsUrl = `${baseUrl}${optionsUrl.startsWith('/') ? '' : '/'}${optionsUrl}`
        } else {
          optionsUrl = `/nadota-api${optionsUrl.startsWith('/') ? '' : '/'}${optionsUrl}`
        }
      }

      if (optionsUrl) {
        const searchPlaceholder = (() => {
          const searchTranslation = t('resources.searchBy', { field: label })
          return searchTranslation !== 'resources.searchBy'
            ? searchTranslation
            : `Buscar ${label.toLowerCase()}...`
        })()

        return {
          ...baseConfig,
          type: 'selectAsync',
          optionsUrl: () => optionsUrl,
          searchPlaceholder
        }
      }

      // Sin opciones ni endpoint, no podemos crear el filtro
      console.warn(`Filtro morphTo ${filter.key} sin opciones ni endpoint`, filter)
      return null
    }

    case 'dynamicSelect': {
      const props = normalizedProps as {
        endpoint?: string
        optionsUrl?: string
        endpointTemplate?: string
        isMorphEndpoint?: boolean
        multiple?: boolean
        searchable?: boolean
        dependsOn?: string[]
        softDependsOn?: string[]
        filtersToSend?: string[]
        valueField?: string
        labelField?: string
      }

      // Caso especial: Si es un filtro MorphTo
      // Detectar por: isMorphEndpoint: true, endpointTemplate, o endpoint con placeholder {morphType}
      const endpointTemplate = props.endpointTemplate
        || props.endpoint
        || (filter as any).endpoint

      const isMorphTo = props.isMorphEndpoint === true
        || (endpointTemplate && endpointTemplate.includes('{morphType}'))

      if (isMorphTo && endpointTemplate) {
        // Manejar dependencia (el campo del tipo MorphTo, ej: commentable_type)
        const dependsOn = props.dependsOn && props.dependsOn.length > 0
          ? props.dependsOn[0]
          : undefined

        // Si no tiene dependsOn, es un error de configuración
        if (!dependsOn) {
          console.warn(`Filtro MorphTo ${filter.key} sin dependsOn (campo de tipo)`, filter)
          return null
        }

        // Placeholder para búsqueda
        const searchPlaceholder = (() => {
          const searchTranslation = t('resources.searchBy', { field: label })
          return searchTranslation !== 'resources.searchBy'
            ? searchTranslation
            : `Buscar ${label.toLowerCase()}...`
        })()

        return {
          ...baseConfig,
          type: 'morphToSelectAsync',
          endpointTemplate,
          dependsOn,
          optional: false, // MorphTo requiere el tipo seleccionado
          searchPlaceholder,
          filtersToSend: props.filtersToSend || [dependsOn]
        }
      }

      // Caso normal: DynamicSelect regular
      // Construir la URL completa del endpoint
      // Buscar en múltiples ubicaciones (similar a como lo hace el form)
      // Prioridad: props.optionsUrl > props.endpoint > filter.endpoint > filter.optionsUrl
      let optionsUrl = props.optionsUrl
        || props.endpoint
        || (filter as any).endpoint
        || (filter as any).optionsUrl
        || ''

      // Si el endpoint es relativo, construir la URL completa
      if (optionsUrl && !optionsUrl.startsWith('http')) {
        // Si el endpoint ya incluye /nadota-api/, usarlo tal cual
        if (optionsUrl.startsWith('/nadota-api/')) {
          // Ya está completo
        } else if (baseUrl) {
          // Construir desde baseUrl
          optionsUrl = `${baseUrl}${optionsUrl.startsWith('/') ? '' : '/'}${optionsUrl}`
        } else {
          // Si no hay baseUrl, asumir que es relativo a /nadota-api/
          optionsUrl = `/nadota-api${optionsUrl.startsWith('/') ? '' : '/'}${optionsUrl}`
        }
      }

      // Si no hay endpoint, no podemos crear el filtro
      if (!optionsUrl) {
        console.warn(`Filtro ${filter.key} de tipo dynamicSelect sin endpoint/optionsUrl`, filter)
        return null
      }

      // Determinar si es múltiple
      const isMultiple = props.multiple === true

      // Manejar dependencias
      // Priorizar dependsOn sobre softDependsOn
      const dependsOn = props.dependsOn && props.dependsOn.length > 0
        ? props.dependsOn[0]
        : props.softDependsOn && props.softDependsOn.length > 0
        ? props.softDependsOn[0]
        : undefined

      // Si hay filtersToSend, usar el primer elemento como filterParam
      // Si no, usar dependsOn como filterParam (el campo del que depende)
      const filterParam = (props.filtersToSend && props.filtersToSend.length > 0)
        ? props.filtersToSend[0]
        : dependsOn

      // Si es optional (softDependsOn), permitir cargar sin dependencia
      const optional = props.softDependsOn && props.softDependsOn.length > 0

      // Placeholder para búsqueda
      const searchPlaceholder = (() => {
        const searchTranslation = t('resources.searchBy', { field: label })
        return searchTranslation !== 'resources.searchBy'
          ? searchTranslation
          : `Buscar ${label.toLowerCase()}...`
      })()

      if (isMultiple) {
        return {
          ...baseConfig,
          type: 'selectAsyncMultiple',
          optionsUrl: () => optionsUrl, // Función para mantener reactividad
          dependsOn,
          filterParam,
          filtersToSend: props.filtersToSend,
          optional,
          searchPlaceholder
        }
      }

      return {
        ...baseConfig,
        type: 'selectAsync',
        optionsUrl: () => optionsUrl, // Función para mantener reactividad
        dependsOn,
        filterParam,
        filtersToSend: props.filtersToSend,
        optional,
        searchPlaceholder
      }
    }

    default:
      // Tipo desconocido, retornar null para no mostrar
      console.warn(`Tipo de filtro desconocido: ${filter.type}`, filter)
      return null
  }
}

/**
 * Convierte un array de ResourceFilter a DynamicFiltersConfig
 *
 * @param filters - Array de filtros de la API
 * @param options - Opciones de configuración
 * @returns Configuración de DynamicFilters
 */
export function convertResourceFiltersToDynamicFiltersConfig(
  filters: ResourceFilter[],
  options: {
    baseUrl?: string
    applyMode?: 'auto' | 'manual'
    debounceTime?: number
    showApplyButton?: boolean
    showClearButton?: boolean
    defaultLocation?: 'quick' | 'advanced'
    translateFn?: TranslateFn
  } = {}
): DynamicFiltersConfig {
  const {
    baseUrl = '',
    applyMode = 'auto',
    debounceTime = 500,
    showApplyButton = false,
    showClearButton = true,
    defaultLocation = 'quick'
  } = options

  // Convertir filtros y filtrar los null
  const fields = filters
    .map((filter) => {
      const field = convertResourceFilterToFieldConfig(filter, baseUrl, options.translateFn)
      if (field) {
        // Aplicar location por defecto si no está especificado
        if (!field.location) {
          field.location = defaultLocation
        }
        return field
      }
      return null
    })
    .filter((field): field is FilterFieldConfig => field !== null)

  return {
    applyMode,
    debounceTime,
    showApplyButton,
    showClearButton,
    fields
  }
}

/**
 * Composable para convertir filtros de recursos a configuración de DynamicFilters
 *
 * @example
 * ```ts
 * import { useResourceFiltersAdapter } from '@/modules/resources/adapters/filters'
 *
 * const { filters } = useGetFiltersResource(resourceName)
 * const { dynamicFiltersConfig } = useResourceFiltersAdapter(filters)
 *
 * // Usar en DynamicFilters
 * <DynamicFilters :config="dynamicFiltersConfig" v-model:filters="appliedFilters" />
 * ```
 */
export function useResourceFiltersAdapter(
  filters: ComputedRef<ResourceFilter[]>,
  options: {
    baseUrl?: string
    applyMode?: 'auto' | 'manual'
    debounceTime?: number
    showApplyButton?: boolean
    showClearButton?: boolean
    defaultLocation?: 'quick' | 'advanced'
    translateFn?: TranslateFn
  } = {}
): {
  dynamicFiltersConfig: ComputedRef<DynamicFiltersConfig>
} {
  const dynamicFiltersConfig = computed(() => {
    return convertResourceFiltersToDynamicFiltersConfig(filters.value, options)
  })

  return {
    dynamicFiltersConfig
  }
}

