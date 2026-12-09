import { defineAsyncComponent, defineComponent, h, markRaw, type Component, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'

/**
 * Opciones para useFieldLoader
 */
export interface UseFieldLoaderOptions {
  /**
   * Modo por defecto si no se especifica
   * @default FieldMode.INDEX
   */
  defaultMode?: FieldMode

  /**
   * Componente fallback cuando no se encuentra el field
   */
  fallbackComponent?: Component

  /**
   * Componente cuando el field existe pero su chunk no cargó (p. ej. lo borró un deploy)
   */
  errorComponent?: Component

  /**
   * Si debe loguear errores en consola
   * @default true (solo en desarrollo)
   */
  logErrors?: boolean
}

/**
 * Mapeo de tipos de field a nombres de componentes
 * Sigue la convención: Field{Type}
 */
const FIELD_COMPONENT_MAP: Record<FieldType, string> = {
  [FieldType.TEXT]: 'FieldText',
  [FieldType.TEXTAREA]: 'FieldTextarea',
  [FieldType.EMAIL]: 'FieldEmail',
  [FieldType.URL]: 'FieldUrl',
  [FieldType.PASSWORD]: 'FieldPassword',
  [FieldType.NUMBER]: 'FieldNumber',
  [FieldType.CURRENCY]: 'FieldCurrency',
  [FieldType.PERCENTAGE]: 'FieldPercentage',
  [FieldType.DATE]: 'FieldDate',
  [FieldType.TIME]: 'FieldTime',
  [FieldType.DATETIME]: 'FieldDatetime',
  [FieldType.BOOLEAN]: 'FieldBoolean',
  [FieldType.CHECKBOX]: 'FieldCheckbox',
  [FieldType.EXISTS]: 'FieldExists',
  [FieldType.SELECT]: 'FieldSelect',
  [FieldType.RADIO]: 'FieldRadio',
  [FieldType.SELECT_MULTIPLE]: 'FieldSelectMultiple',
  [FieldType.CHECKBOX_LIST]: 'FieldCheckboxList',
  [FieldType.LOOKUP]: 'FieldLookup',
  [FieldType.BELONGS_TO]: 'FieldBelongsTo',
  [FieldType.BELONGS_TO_MANY]: 'FieldBelongsToMany',
  [FieldType.HAS_ONE]: 'FieldHasOne',
  [FieldType.HAS_MANY]: 'FieldHasMany',
  [FieldType.MORPH_TO]: 'FieldMorphTo',
  [FieldType.MORPH_TO_MANY]: 'FieldMorphToMany',
  [FieldType.MORPHED_BY_MANY]: 'FieldMorphedByMany',
  [FieldType.MORPH_MANY]: 'FieldMorphMany',
  [FieldType.HAS_MANY_THROUGH]: 'FieldHasManyThrough',
  [FieldType.FILE]: 'FieldFile',
  [FieldType.IMAGE]: 'FieldImage',
  [FieldType.MULTI_IMAGE]: 'FieldMultiImage',
  [FieldType.SIGNATURE]: 'FieldSignature',
  [FieldType.JSON]: 'FieldJson',
  [FieldType.CODE]: 'FieldCode',
  [FieldType.ARRAY]: 'FieldArray',
  [FieldType.KEY_VALUE]: 'FieldKeyValue',
  [FieldType.STATUS]: 'FieldStatus',
  [FieldType.HTML]: 'FieldHtml',
  [FieldType.RICH_TEXT]: 'FieldRichText',
  [FieldType.COLOR]: 'FieldColor',
  [FieldType.HIDDEN]: 'FieldHidden',
  [FieldType.CUSTOM]: 'FieldCustom',
  [FieldType.CUSTOM_COMPONENT]: 'FieldCustomComponent',
  [FieldType.DYNAMIC]: 'FieldDynamic',
}

/**
 * Pre-carga de componentes usando import.meta.glob de Vite
 * Esto permite importaciones dinámicas que funcionan desde cualquier ubicación
 */
const fieldModules: Record<string, Record<string, () => Promise<unknown>>> = {
  [FieldMode.INDEX]: import.meta.glob('../fields/index/*.vue'),
  [FieldMode.SHOW]: import.meta.glob('../fields/show/*.vue'),
  [FieldMode.FORM]: import.meta.glob('../fields/form/*.vue'),
  [FieldMode.FILTER]: import.meta.glob('../fields/filter/*.vue'),
}

/*
 * Los componentes de respaldo van con render function: producción usa el runtime de Vue sin
 * compilador, y uno con `template:` string no pinta nada (el formulario quedaba solo con etiquetas).
 */

/**
 * Componente fallback por defecto cuando no se encuentra el field
 */
export const FieldNotFound = defineComponent({
  name: 'FieldNotFound',
  props: { field: { type: Object as PropType<Partial<FieldConfig>>, default: undefined } },
  setup: (props) => () =>
    h('div', { class: 'p-2 border border-dashed border-muted-foreground/20 rounded text-xs text-muted-foreground' }, [
      h('span', `Field type not found: ${props.field?.type ?? ''}`),
    ]),
})

/**
 * El field existe pero su chunk no cargó: se avisa en vez de dejar el hueco vacío
 */
export const FieldLoadFailed = defineComponent({
  name: 'FieldLoadFailed',
  setup() {
    const { t } = useI18n()
    return () =>
      h('div', { class: 'p-2 border border-dashed border-destructive/40 rounded text-xs text-destructive-ink' }, [
        h('span', t('nadota.fieldFailedToLoad')),
      ])
  },
})

export const FieldLoading = defineComponent({
  name: 'FieldLoading',
  setup: () => () => h('div', { class: 'h-4 bg-muted animate-pulse rounded' }),
})

/**
 * Cache de componentes cargados (componentes resueltos)
 * Evita cargar el mismo componente múltiples veces
 */
const componentCache = new Map<string, Component>()

/**
 * Cache de componentes async (wrappers)
 * IMPORTANTE: Cachear el wrapper async evita que Vue re-monte
 * el componente en cada render durante la carga
 */
const asyncComponentCache = new Map<string, Component>()

/**
 * Composable para auto-carga de componentes de field
 *
 * Permite cargar dinámicamente componentes basados en:
 * - El tipo de field (FieldType)
 * - El modo de renderizado (FieldMode: index, show, form, filter)
 *
 * Estructura esperada de componentes:
 * ```
 * src/modules/nadota/fields/
 * ├── index/           # Componentes para modo INDEX (tablas)
 * │   ├── FieldText.vue
 * │   ├── FieldNumber.vue
 * │   └── ...
 * ├── show/            # Componentes para modo SHOW (detalle)
 * │   ├── FieldText.vue
 * │   ├── FieldNumber.vue
 * │   └── ...
 * ├── form/            # Componentes para modo FORM (inputs)
 * │   ├── FieldText.vue
 * │   ├── FieldNumber.vue
 * │   └── ...
 * └── filter/          # Componentes para modo FILTER
 *     ├── FieldText.vue
 *     └── ...
 * ```
 *
 * @example
 * ```ts
 * // Básico - carga componentes en modo index
 * const { loadField } = useFieldLoader()
 * const TextComponent = loadField(FieldType.TEXT)
 *
 * // Con modo específico
 * const { loadField } = useFieldLoader({ defaultMode: FieldMode.FORM })
 * const FormTextComponent = loadField(FieldType.TEXT, FieldMode.FORM)
 *
 * // Usando configuración completa
 * const fieldConfig: FieldConfig = {
 *   id: '1',
 *   key: 'name',
 *   label: 'Name',
 *   type: FieldType.TEXT
 * }
 * const component = loadFieldFromConfig(fieldConfig, FieldMode.SHOW)
 * ```
 *
 * @example
 * ```vue
 * <script setup>
 * const { loadField } = useFieldLoader()
 * const fields = [
 *   { type: FieldType.TEXT, key: 'name' },
 *   { type: FieldType.NUMBER, key: 'age' }
 * ]
 * </script>
 *
 * <template>
 *   <component
 *     v-for="field in fields"
 *     :key="field.key"
 *     :is="loadField(field.type)"
 *     :field="field"
 *   />
 * </template>
 * ```
 */
export function useFieldLoader(options: UseFieldLoaderOptions = {}) {
  const {
    defaultMode = FieldMode.INDEX,
    fallbackComponent = FieldNotFound,
    errorComponent = FieldLoadFailed,
    logErrors = import.meta.env.DEV,
  } = options

  /**
   * Genera la clave de cache para un componente
   */
  function getCacheKey(fieldType: FieldType, mode: FieldMode): string {
    return `${mode}:${fieldType}`
  }

  /**
   * Obtiene el loader del módulo para un tipo de field y modo
   */
  function getModuleLoader(fieldType: FieldType, mode: FieldMode): (() => Promise<unknown>) | null {
    const componentName = FIELD_COMPONENT_MAP[fieldType]
    if (!componentName) return null

    const modeModules = fieldModules[mode]
    if (!modeModules) return null

    // Buscar el módulo por nombre de archivo
    const modulePath = Object.keys(modeModules).find(path => path.endsWith(`/${componentName}.vue`))
    if (!modulePath) return null

    return modeModules[modulePath] ?? null
  }

  /**
   * Carga un componente de field
   *
   * @param fieldType - Tipo del field
   * @param mode - Modo de renderizado (opcional, usa defaultMode si no se proporciona)
   * @returns Componente Vue (async o cached)
   */
  function loadField(fieldType: FieldType, mode: FieldMode = defaultMode): Component {
    const cacheKey = getCacheKey(fieldType, mode)

    // Una llave devuelve siempre el mismo objeto. Si ya se entregó el wrapper async, se sigue
    // entregando aunque el componente ya esté resuelto: un `:is="loadField(…)"` en el template que
    // pasara del wrapper al resuelto haría que Vue desmonte y vuelva a montar el campo (el input
    // perdía el foco tras la primera tecla en los diálogos de acciones).
    if (asyncComponentCache.has(cacheKey)) {
      return asyncComponentCache.get(cacheKey)!
    }

    // Precargado con preloadFields antes de pedirlo: el resuelto, sin wrapper
    if (componentCache.has(cacheKey)) {
      return componentCache.get(cacheKey)!
    }

    const moduleLoader = getModuleLoader(fieldType, mode)

    // Si no hay loader, retornar fallback
    if (!moduleLoader) {
      if (logErrors) {
        console.warn(`[useFieldLoader] No module found for field type "${fieldType}" in mode "${mode}"`)
      }
      return fallbackComponent
    }

    // Crear componente asíncrono
    const asyncComponent = defineAsyncComponent({
      loader: async () => {
        try {
          const module = await moduleLoader() as { default: Component }
          const component = markRaw(module.default || module)

          // Guardar en cache de componentes resueltos
          componentCache.set(cacheKey, component)

          return component
        } catch (error) {
          if (logErrors) {
            console.error(
              `[useFieldLoader] Failed to load component for field type "${fieldType}" in mode "${mode}"`,
              error,
            )
          }

          return errorComponent
        }
      },

      // Componente de carga
      loadingComponent: FieldLoading,

      // Componente de error (timeout)
      errorComponent,

      // Delay antes de mostrar loading
      delay: 100,

      // Timeout para considerar que falló
      timeout: 3000,
    })

    // Cachear el wrapper async para evitar re-mount en cada render
    asyncComponentCache.set(cacheKey, asyncComponent)

    return asyncComponent
  }

  /**
   * Carga un componente desde una configuración de field completa
   *
   * @param fieldConfig - Configuración del field
   * @param mode - Modo de renderizado (opcional)
   * @returns Componente Vue
   */
  function loadFieldFromConfig(
    fieldConfig: FieldConfig,
    mode: FieldMode = defaultMode,
  ): Component {
    return loadField(fieldConfig.type, mode)
  }

  /**
   * Precarga múltiples componentes
   * Útil para mejorar performance en listas grandes
   *
   * @param fieldTypes - Array de tipos de field a precargar
   * @param mode - Modo de renderizado
   */
  async function preloadFields(
    fieldTypes: FieldType[],
    mode: FieldMode = defaultMode,
  ): Promise<void> {
    const promises = fieldTypes.map((fieldType) => {
      const cacheKey = getCacheKey(fieldType, mode)

      // Skip si ya está en cache
      if (componentCache.has(cacheKey)) {
        return Promise.resolve()
      }

      const moduleLoader = getModuleLoader(fieldType, mode)
      if (!moduleLoader) {
        return Promise.resolve()
      }

      return moduleLoader()
        .then((module) => {
          const component = markRaw((module as { default: Component }).default || module)
          componentCache.set(cacheKey, component)
        })
        .catch((error) => {
          if (logErrors) {
            console.warn(`[useFieldLoader] Failed to preload ${fieldType}`, error)
          }
        })
    })

    await Promise.all(promises)
  }

  /**
   * Limpia el cache de componentes
   * Útil para hot-reload en desarrollo
   */
  function clearCache(): void {
    componentCache.clear()
    asyncComponentCache.clear()
  }

  /**
   * Obtiene el nombre del componente para un tipo de field
   *
   * @param fieldType - Tipo del field
   * @returns Nombre del componente
   */
  function getComponentName(fieldType: FieldType): string {
    return FIELD_COMPONENT_MAP[fieldType] || 'FieldUnknown'
  }

  return {
    /**
     * Carga un componente de field
     */
    loadField,

    /**
     * Carga un componente desde configuración completa
     */
    loadFieldFromConfig,

    /**
     * Precarga componentes
     */
    preloadFields,

    /**
     * Limpia cache
     */
    clearCache,

    /**
     * Obtiene nombre del componente
     */
    getComponentName,

    /**
     * Modo por defecto actual
     */
    defaultMode,
  }
}
