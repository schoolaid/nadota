<script setup lang="ts" generic="T = unknown">
import { computed, toValue, watch, shallowRef, ref, nextTick, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import type { CreateViewConfig, FormFieldConfig } from '@/modules/nadota'
import { FieldType, FieldMode } from '@/modules/nadota'
import { fileSubmitValue } from './composables/fileSubmitValue'
import { multiImageSubmitValue } from './composables/multiImageSubmitValue'
import { isUntouchedJsonCode } from './composables/untouchedJsonCode'
import { keyValueSubmitValue } from './composables/keyValueSubmitValue'
import { signatureSubmitValue } from './composables/signatureSubmitValue'
import { messageWithLabel } from '@/modules/nadota/utils/messageWithLabel'
import { useFieldLoader } from '@/modules/nadota'
import { useDependencies } from '@/modules/nadota/composables/useDependencies'
import { useCreateForm } from './composables/useCreateForm'
import { useCreateSubmit, type CreateRepository } from './composables/useCreateSubmit'
import { filterComponentField, resolveMorphAttributes } from './composables/filterComponentField'
import CreateFormField from './components/CreateFormField.vue'
import CreateFormSection from './components/CreateFormSection.vue'
import CreateFormFooter from './components/CreateFormFooter.vue'

/**
 * Props del CreateView
 */
interface Props {
  /**
   * Configuración de la vista
   */
  config: MaybeRefOrGetter<CreateViewConfig>

  /**
   * Repository con método store para crear el recurso
   * Si se proporciona, CreateView manejará todo el proceso de creación
   */
  repository?: CreateRepository<T, FormData>

  /**
   * Si está cargando (ej: cargando config desde API)
   */
  loading?: boolean

  /**
   * Si usar FormData para el submit (útil para archivos)
   * @default true
   */
  useFormData?: boolean

  /**
   * Valores iniciales para preseleccionar campos
   * Útil para createContext de relaciones
   */
  prefill?: Record<string, unknown>

  /**
   * Lista de keys de campos que deben estar bloqueados (disabled)
   * Útil para createContext de relaciones
   */
  lockedFields?: string[]

  /**
   * Nombre del recurso actual (ej: "members")
   * Se pasa a componentes CUSTOM para que puedan cargar sus datos contextuales
   */
  resourceName?: string

  /**
   * ID del recurso (disponible en edit, no en create)
   * Se pasa a componentes CUSTOM para contexto adicional
   */
  resourceId?: string | number

  /**
   * Modo del formulario: 'create' o 'update'
   * Controla qué campos se muestran según visibility.create / visibility.edit
   * Si no se especifica, se infiere de resourceId
   */
  mode?: 'create' | 'update'
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  useFormData: true,
  prefill: () => ({}),
  lockedFields: () => [],
})

const emit = defineEmits<{
  /**
   * Evento cuando se hace submit exitoso (sin repository)
   */
  submit: [values: Record<string, unknown>]

  /**
   * Evento cuando se crea exitosamente (con repository)
   */
  success: [data: T]

  /**
   * Evento cuando se cancela
   */
  cancel: []

  /**
   * Evento cuando hay error
   */
  error: [error: unknown]

  /**
   * Evento cuando cambian los valores
   */
  'update:values': [values: Record<string, unknown>]
}>()

const { t, te } = useI18n()

// Configuración reactiva
const viewConfig = computed(() => toValue(props.config))

// Fields reactivos
const fields = computed(() => viewConfig.value.fields || [])

// Set de campos bloqueados (desde prop lockedFields)
const lockedFieldsSet = computed(() => new Set(props.lockedFields || []))

// Modo del formulario: infer de resourceId si no se especifica explícitamente
const isEditMode = computed(() => props.mode === 'update' || (props.mode === undefined && !!props.resourceId))

// Field loader para modo FORM
const { loadField, preloadFields } = useFieldLoader({ defaultMode: FieldMode.FORM })

/**
 * Estado de precarga de componentes
 * Esto evita el problema de pérdida de focus cuando los componentes async
 * terminan de cargar mientras el usuario está escribiendo
 */
const isPreloading = shallowRef(true)

/**
 * Precargar componentes de campos cuando cambian los fields
 */
watch(
  fields,
  async (currentFields) => {
    if (currentFields.length > 0) {
      isPreloading.value = true
      const fieldTypes = [...new Set(currentFields.map((f) => f.type))]
      await preloadFields(fieldTypes, FieldMode.FORM)
      isPreloading.value = false
    } else {
      isPreloading.value = false
    }
  },
  { immediate: true },
)

// Form handler
const {
  values,
  errors,
  isSubmitting: formIsSubmitting,
  isValid,
  isDirty,
  handleSubmit,
  setFieldValue,
  setFieldError,
  resetForm,
} = useCreateForm(fields, {
  onValuesChange: (newValues) => {
    emit('update:values', newValues)
  },
})

// Aplicar valores prefill cuando el formulario se inicializa
watch(
  () => props.prefill,
  (prefillValues) => {
    if (prefillValues && Object.keys(prefillValues).length > 0) {
      for (const [key, value] of Object.entries(prefillValues)) {
        setFieldValue(key, value)
      }
    }
  },
  { immediate: true },
)

// Submit handler con repository (si se proporciona)
const {
  handleSubmit: repositorySubmit,
  isSubmitting: repositoryIsSubmitting,
  serverErrors,
  isSuccess,
  data: createdData,
} = useCreateSubmit<T>(
  computed(() => props.repository),
  {
    useFormData: props.useFormData,
    // En modo edición, invalidar también el detalle del recurso al guardar
    resourceId: computed(() => (isEditMode.value ? props.resourceId : undefined)),
    onSuccess: (response) => {
      // Algunos recursos envuelven el modelo en otra clave (ej. purchase-orders
      // devuelve `{ message, order }` en vez de `{ data }`). Fallback aditivo:
      // solo aplica cuando `data` no viene, no afecta recursos estándar.
      const body = response.data as unknown as { data?: T; order?: T }
      const created = (body?.data ?? body?.order ?? (response.data as unknown as T)) as T
      emit('success', created)

      // Llamar onSuccess de config si existe
      if (viewConfig.value.onSuccess) {
        viewConfig.value.onSuccess()
      }
    },
    onError: (error) => {
      emit('error', error)

      // Llamar onError de config si existe
      if (viewConfig.value.onError) {
        viewConfig.value.onError(error)
      }
    },
  },
)

// Sincronizar errores del servidor con el formulario
watch(serverErrors, (errors) => {
  if (Object.keys(errors).length > 0) {
    // Agrupar errores por campo padre (para campos custom con errores anidados)
    const groupedErrors: Record<string, string[]> = {}

    for (const [key, message] of Object.entries(errors)) {
      // Si el key tiene punto (ej: provider_data.email), usar el campo padre
      const parentKey = key.includes('.') ? (key.split('.')[0] ?? key) : key

      // G10: el backend nombra el atributo; el form muestra la etiqueta del field
      const label = fields.value.find((field) => field.key === parentKey)?.label
      const translated = label && te(label) ? t(label) : (label ?? '')

      const fieldErrors = groupedErrors[parentKey] ?? []
      fieldErrors.push(messageWithLabel(message, key, translated))
      groupedErrors[parentKey] = fieldErrors
    }

    // Setear errores agrupados
    for (const [key, messages] of Object.entries(groupedErrors)) {
      setFieldError(key, messages.join('. '))
    }
  }
})

// ============================================================================
// Sistema de Dependencias
// ============================================================================

/**
 * Opciones dinámicas de campos (para cascadeFrom y endpoints)
 */
const dynamicOptions = ref<Record<string, Array<{ value: unknown; label: string }>>>({})

/**
 * Estado de carga de opciones
 */
const loadingOptions = ref<Record<string, boolean>>({})

/**
 * Cargar opciones dinámicas de un campo
 */
async function loadFieldOptions(
  fieldKey: string,
  config: { cascadeFrom?: string; endpoint?: string; paramField?: string; paramName?: string },
  parentValue: unknown,
) {
  const field = fields.value.find((f) => f.key === fieldKey)
  if (!field) return

  loadingOptions.value[fieldKey] = true

  try {
    let url = ''
    const params = new URLSearchParams()

    if (config.cascadeFrom) {
      // Usar optionsUrl del campo con el valor del padre
      url = field.optionsUrl || field.componentProps?.optionsUrl || ''
      if (parentValue != null) {
        params.set(config.cascadeFrom, String(parentValue))
      }
    } else if (config.endpoint) {
      url = config.endpoint
      if (config.paramField && parentValue != null) {
        params.set(config.paramName || config.paramField, String(parentValue))
      }
    }

    if (!url) {
      dynamicOptions.value[fieldKey] = []
      return
    }

    const fullUrl = params.toString() ? `${url}?${params.toString()}` : url
    const response = await fetch(fullUrl)
    const data = await response.json()

    dynamicOptions.value[fieldKey] = data.options || data.data || data || []
  } catch {
    dynamicOptions.value[fieldKey] = []
  } finally {
    loadingOptions.value[fieldKey] = false
  }
}

/**
 * Sistema de dependencias entre campos
 */
const {
  initializeFields: initializeDependencies,
  isVisible: isDependencyVisible,
  isDisabledByDependency,
  isRequiredByDependency,
  getScopeState,
  getScopeParams,
  isScopeSatisfied,
  fieldVisibility: dependencyVisibility,
} = useDependencies(fields, values, {
  onLoadOptions: loadFieldOptions,
  onClearValue: (fieldKey) => {
    setFieldValue(fieldKey, null)
  },
  onSetValue: (fieldKey, value) => {
    setFieldValue(fieldKey, value)
  },
})

// Inicializar dependencias cuando los campos cambien
watch(
  fields,
  () => {
    initializeDependencies()
  },
  { immediate: true },
)

/**
 * Campos base filtrados (sin depender de values)
 * Esto evita re-renderizados cuando values cambia
 */
const baseFields = computed(() => {
  const editMode = isEditMode.value
  return fields.value.filter((field) => {
    if (field.type === FieldType.HIDDEN) return false
    if (field.hidden === true) return false

    // En modo edit revisar visibility.edit; en create, visibility.create
    if (editMode) {
      if (field.visibility?.edit === false) return false
    } else {
      if (field.visibility?.create === false) return false
    }

    // Si el campo está explícitamente excluido de cualquier form, ocultar
    if (field.visibility?.form === false) return false

    return true
  })
})

/**
 * Rastrea qué campos tienen hidden dinámico basado en values
 * Usa shallowRef para evitar re-renderizados innecesarios
 */
const hiddenFieldKeys = shallowRef<Set<string>>(new Set())

/**
 * Watch para actualizar hiddenFieldKeys cuando values cambie
 * Combina la lógica legacy (hidden function) con el nuevo sistema de dependencias
 */
watch(
  [() => values.value, dependencyVisibility],
  ([currentValues]) => {
    const newHiddenKeys = new Set<string>()

    for (const field of baseFields.value) {
      // Legacy: hidden como función
      if (typeof field.hidden === 'function' && field.hidden(currentValues)) {
        newHiddenKeys.add(field.key)
        continue
      }

      // Nuevo sistema: dependencias de visibilidad
      if (field.dependencies?.visibility && !isDependencyVisible(field.key)) {
        newHiddenKeys.add(field.key)
      }
    }

    // Solo actualizar si hay diferencias reales
    const currentHidden = hiddenFieldKeys.value
    const hasChanges =
      newHiddenKeys.size !== currentHidden.size ||
      [...newHiddenKeys].some((key) => !currentHidden.has(key))

    if (hasChanges) {
      hiddenFieldKeys.value = newHiddenKeys
    }
  },
  { deep: true, immediate: true },
)

/**
 * Filtra campos visibles para el formulario
 * Ahora depende de hiddenFieldKeys (shallowRef) en lugar de values directamente
 */
const visibleFields = computed(() => {
  const hidden = hiddenFieldKeys.value
  return baseFields.value.filter((field) => !hidden.has(field.key))
})

/**
 * Agrupa campos por sección
 */
const fieldsBySection = computed(() => {
  const sections = viewConfig.value.sections || []
  const result: Map<string | undefined, FormFieldConfig[]> = new Map()

  // Si no hay secciones, todos los campos van sin sección
  if (sections.length === 0) {
    result.set(undefined, visibleFields.value)
    return result
  }

  // Agrupar por sección
  for (const field of visibleFields.value) {
    const sectionId = field.section
    if (!result.has(sectionId)) {
      result.set(sectionId, [])
    }
    result.get(sectionId)!.push(field)
  }

  return result
})

/**
 * Determina el nombre del campo para vee-validate
 * Maneja casos especiales como morphTo
 */
function getFieldName(field: FormFieldConfig): string {
  // MorphTo: el nombre es el `*_id`. Es el atributo del field en el backend (sus 422 llegan con esa
  // llave) y el que valida el schema; con el `*_type` el error no aparecía debajo del campo.
  // Los dos valores se escriben aparte en handleFieldUpdate.
  if (field.type === FieldType.MORPH_TO) {
    return resolveMorphAttributes(field).idAttribute
  }
  return field.key
}

/**
 * Determina si el campo está deshabilitado
 * Combina: lockedFields, disabled estático, readonly, disabledWhen legacy, y dependencias
 */
function isFieldDisabled(field: FormFieldConfig): boolean {
  // Campos bloqueados desde createContext (lockedFields prop)
  if (lockedFieldsSet.value.has(field.key)) return true

  // Disabled estático
  if (field.disabled) return true
  if (field.readonly) return true

  // Scopes de opciones (scopedBy): mientras un scope NO opcional siga vacío, el backend devolvería
  // lista vacía → se deshabilita el control y no se pide nada.
  if (!isScopeSatisfied(field.key)) return true

  // Legacy: disabledWhen como función
  if (typeof field.disabledWhen === 'function') {
    return field.disabledWhen(values.value)
  }

  // Nuevo sistema: dependencias de disabled
  if (field.dependencies?.disabled && isDisabledByDependency(field.key)) {
    return true
  }

  return false
}

/**
 * Placeholder que explica qué falta mientras el campo espera a los campos que acotan sus opciones
 * («Primero selecciona Categoría»). `undefined` si no aplica.
 */
function getScopePlaceholder(field: FormFieldConfig): string | undefined {
  const state = getScopeState(field.key)
  if (!state || state.satisfied) return undefined

  const labels = state.missing.map((key) => {
    const label = fields.value.find((f) => f.key === key)?.label || key
    return te(label) ? t(label) : label
  })

  return t('nadota.selectFirst', { field: labels.join(', ') })
}

/**
 * Determina si el campo es requerido
 * Combina: required estático y dependencias de required
 */
function isFieldRequired(field: FormFieldConfig): boolean {
  // Required estático
  if (field.required) return true

  // Nuevo sistema: dependencias de required
  if (field.dependencies?.required && isRequiredByDependency(field.key)) {
    return true
  }

  return false
}

/**
 * Obtiene las opciones de un campo (estáticas o dinámicas)
 */
function getFieldOptions(
  field: FormFieldConfig,
): Array<{ value: unknown; label: string }> | undefined {
  // Si hay opciones dinámicas cargadas, usarlas
  const loaded = dynamicOptions.value[field.key]
  if (loaded && loaded.length > 0) {
    return loaded
  }
  // Si no, usar opciones estáticas
  return field.options
}

/**
 * Handler unificado para actualizar valores de campos
 * Para campos MORPH_TO, descompone el objeto {type, id} en los campos reales del formulario
 * Para campos BELONGS_TO_MANY, solo acepta arrays (ignora eventos de componentes anidados)
 */
function handleFieldUpdate(field: FormFieldConfig, value: unknown) {
  // Para MORPH_TO: descomponer el objeto {type, id} en los campos separados
  if (field.type === FieldType.MORPH_TO && value && typeof value === 'object' && 'type' in value) {
    const morphValue = value as { type: string | null; id: string | number | null }
    const { typeAttribute, idAttribute } = resolveMorphAttributes(field)

    setFieldValue(typeAttribute, morphValue.type)
    // Elegir el tipo deja el registro en null: validar ahí marcaría «requerido» antes de que el
    // usuario alcance a elegirlo. Se valida al elegir (limpia el error) y al enviar.
    setFieldValue(idAttribute, morphValue.id, morphValue.id != null)
    return
  }

  // Para BELONGS_TO_MANY: solo aceptar arrays
  // Esto ignora eventos que burbujean desde componentes anidados (Input, SelectAsync)
  if (field.type === FieldType.BELONGS_TO_MANY) {
    if (Array.isArray(value)) {
      setFieldValue(field.key, value)
    }
    // Ignorar valores no-array (vienen de componentes anidados)
    return
  }

  // Para otros campos: setear normalmente
  setFieldValue(field.key, value)
}

/**
 * Prepara los atributos que recibe el componente del campo.
 * La lógica vive en `filterComponentField` (pura y testeada); acá solo se le
 * inyecta el estado del formulario y el contexto del recurso.
 */
function getFilteredComponentField(
  // `componentField` de vee-validate (un objeto sin index signature)
  componentField: object,
  field: FormFieldConfig,
): Record<string, unknown> {
  return filterComponentField(componentField as Record<string, unknown>, field, {
    values: values.value,
    resourceName: props.resourceName,
    resourceId: props.resourceId,
  })
}

/**
 * Transforma valores de BelongsToMany al formato esperado por el backend
 * - Sin pivot: [1, 2, 3] (array de IDs)
 * - Con pivot: [{id: 1, role: 'admin'}] (ID + campos pivot aplanados)
 */
function transformBelongsToManyValue(value: unknown, field: FormFieldConfig): unknown {
  if (!Array.isArray(value)) return value

  // Verificar si el campo tiene pivot fields configurados
  const hasPivotFields = field.componentProps?.pivotFields?.length > 0

  return value.map(
    (item: { id: string | number; label?: string; pivot?: Record<string, unknown> }) => {
      // Si no hay pivot fields configurados, solo enviar IDs
      if (!hasPivotFields) {
        return item.id
      }

      // Con pivot: aplanar pivot al mismo nivel que id
      const { pivot } = item
      if (pivot && Object.keys(pivot).length > 0) {
        // Filtrar valores vacíos del pivot
        const cleanPivot: Record<string, unknown> = {}
        for (const [key, val] of Object.entries(pivot)) {
          if (val !== '' && val !== null && val !== undefined) {
            cleanPivot[key] = val
          }
        }

        // Si hay datos en pivot, aplanar
        if (Object.keys(cleanPivot).length > 0) {
          return { id: item.id, ...cleanPivot }
        }
      }

      // Sin datos pivot, solo ID
      return item.id
    },
  )
}

/**
 * Handler de submit
 */
const onSubmit = handleSubmit(async (formValues) => {
  // Transformar valores si es necesario
  const transformedValues = { ...formValues }

  for (const field of fields.value) {
    // Transformación de BelongsToMany al formato backend
    if (field.type === FieldType.BELONGS_TO_MANY && field.key in transformedValues) {
      transformedValues[field.key] = transformBelongsToManyValue(
        transformedValues[field.key],
        field,
      )
    }

    // File/Image sin tocar: vacío, no lo guardado (ver fileSubmitValue)
    if ((field.type === FieldType.FILE || field.type === FieldType.IMAGE) && field.key in transformedValues) {
      transformedValues[field.key] = fileSubmitValue(transformedValues[field.key], field.required)
    }

    // MultiImage: solo los archivos nuevos (el paquete los suma a los guardados); sin nuevos no va
    if (field.type === FieldType.MULTI_IMAGE && field.key in transformedValues) {
      const files = multiImageSubmitValue(transformedValues[field.key])
      if (files === undefined) {
        delete transformedValues[field.key]
        continue
      }
      transformedValues[field.key] = files
    }

    // Signature: nueva va, quitada manda `clear`, sin tocar no se manda (ver signatureSubmitValue)
    if (field.type === FieldType.SIGNATURE && field.key in transformedValues) {
      const signature = signatureSubmitValue(transformedValues[field.key], field.value)
      if (signature === undefined) {
        delete transformedValues[field.key]
        continue
      }
      transformedValues[field.key] = signature
    }

    // KeyValue sin pares: vacío, no '{}' (ver keyValueSubmitValue)
    if (field.type === FieldType.KEY_VALUE && field.key in transformedValues) {
      transformedValues[field.key] = keyValueSubmitValue(transformedValues[field.key])
    }

    // Code sobre una columna JSON sin tocar: no se manda (ver isUntouchedJsonCode)
    if (field.type === FieldType.CODE && isUntouchedJsonCode(transformedValues[field.key], field.value)) {
      delete transformedValues[field.key]
      continue
    }

    // Transformación personalizada del campo
    if (field.transform && field.key in transformedValues) {
      transformedValues[field.key] = field.transform(transformedValues[field.key])
    }
  }

  // Si hay repository, usar repositorySubmit
  if (props.repository) {
    try {
      await repositorySubmit(transformedValues)
      // onSuccess y onError se manejan en useCreateSubmit
    } catch {
      // Error ya manejado en useCreateSubmit
    }
    return
  }

  // Sin repository: modo tradicional
  formIsSubmitting.value = true

  try {
    // Llamar al onSubmit de config si existe
    if (viewConfig.value.onSubmit) {
      await viewConfig.value.onSubmit(transformedValues)
    }

    // Emitir evento
    emit('submit', transformedValues)

    // Llamar onSuccess si existe
    if (viewConfig.value.onSuccess) {
      viewConfig.value.onSuccess()
    }
  } catch (error) {
    // Emitir error
    emit('error', error)

    // Llamar onError si existe
    if (viewConfig.value.onError) {
      viewConfig.value.onError(error)
    }
  } finally {
    formIsSubmitting.value = false
  }
}, focusFirstError)

/**
 * Envío inválido: los botones viven en la barra fija de abajo y los errores pueden quedar fuera de
 * la pantalla (antes no pasaba nada visible). Lleva al primer campo con error, le da el foco y avisa.
 */
const formRef = ref<HTMLFormElement | null>(null)
const sonner = useNotify()

async function focusFirstError({ errors }: { errors: Partial<Record<string, string | undefined>> }) {
  const count = Object.values(errors).filter(Boolean).length
  sonner.error(t('nadota.formHasErrors', { count }, count))
  await nextTick()
  const invalid = formRef.value?.querySelector<HTMLElement>('[aria-invalid="true"]')
  if (!invalid) return
  invalid.scrollIntoView({ block: 'center', behavior: 'smooth' })
  const focusable = invalid.matches('input, textarea, select, button, [tabindex]')
    ? invalid
    : invalid.querySelector<HTMLElement>('input, textarea, select, button, [tabindex]')
  focusable?.focus({ preventScroll: true })
}

/**
 * Handler de cancelar
 */
function handleCancel() {
  if (viewConfig.value.onCancel) {
    viewConfig.value.onCancel()
  }
  emit('cancel')
}

/**
 * Handler de reset
 */
function handleReset() {
  resetForm()
}

/**
 * Ref para controlar submitting desde el padre (en modo emit)
 */
const externalSubmitting = ref(false)

/**
 * Estado de submitting combinado (incluye control externo)
 */
const combinedIsSubmitting = computed(
  () => formIsSubmitting.value || repositoryIsSubmitting.value || externalSubmitting.value,
)

/**
 * Exponer métodos útiles
 */
defineExpose({
  submit: onSubmit,
  reset: handleReset,
  setFieldValue,
  setFieldError,
  setSubmitting: (value: boolean) => {
    externalSubmitting.value = value
  },
  values,
  errors,
  isValid,
  isDirty,
  isSubmitting: combinedIsSubmitting,
  // Con repository
  serverErrors,
  isSuccess,
  createdData,
  // Dependencies
  isFieldDisabled,
  isFieldRequired,
  getFieldOptions,
  dynamicOptions,
  loadingOptions,
})
</script>

<template>
  <!-- Loading state (incluye precarga de componentes) -->
  <div v-if="loading || isPreloading" class="space-y-4">
    <div v-for="i in 3" :key="i" class="space-y-2">
      <div class="h-4 w-24 bg-muted animate-pulse rounded-md" />
      <div class="h-10 bg-muted animate-pulse rounded-md" />
    </div>
  </div>

  <!-- Form -->
  <form v-else ref="formRef" class="space-y-5" @submit.prevent="onSubmit">
    <!-- Sin secciones: renderizar todos los campos -->
    <template v-if="!viewConfig.sections || viewConfig.sections.length === 0">
      <div
        :class="[
          'grid gap-3',
          {
            'grid-cols-1': viewConfig.columns === 1 || !viewConfig.columns,
            'grid-cols-1 md:grid-cols-2': viewConfig.columns === 2,
            'grid-cols-1 md:grid-cols-2 lg:grid-cols-3': viewConfig.columns === 3,
            'grid-cols-1 md:grid-cols-2 lg:grid-cols-4': viewConfig.columns === 4,
          },
        ]"
      >
        <div
          v-for="field in visibleFields"
          :key="field.key"
          :class="[
            field.colSpan
              ? typeof field.colSpan === 'number'
                ? `col-span-${field.colSpan}`
                : field.colSpan
              : '',
          ]"
        >
          <CreateFormField
            :field="field"
            :name="getFieldName(field)"
            :disabled="isFieldDisabled(field)"
          >
            <template #default="{ componentField, placeholder, disabled, field: controlField }">
              <component
                :is="loadField(field.type)"
                v-bind="getFilteredComponentField(componentField, field)"
                :field="controlField"
                :placeholder="getScopePlaceholder(field) ?? placeholder"
                :disabled="disabled"
                :options-params="getScopeParams(field.key)"
                @update:model-value="handleFieldUpdate(field, $event)"
              />
            </template>
          </CreateFormField>
        </div>
      </div>
    </template>

    <!-- Con secciones: renderizar por sección -->
    <template v-else>
      <template v-for="section in viewConfig.sections" :key="section.id">
        <CreateFormSection v-if="fieldsBySection.get(section.id)?.length" :config="section">
          <template v-for="field in fieldsBySection.get(section.id)" :key="field.key">
            <div
              :class="[
                field.colSpan
                  ? typeof field.colSpan === 'number'
                    ? `col-span-${field.colSpan}`
                    : field.colSpan
                  : '',
              ]"
            >
              <CreateFormField
                :field="field"
                :name="getFieldName(field)"
                :disabled="isFieldDisabled(field)"
              >
                <template #default="{ componentField, placeholder, disabled, field: controlField }">
                  <component
                    :is="loadField(field.type)"
                    v-bind="getFilteredComponentField(componentField, field)"
                    :field="controlField"
                    :placeholder="getScopePlaceholder(field) ?? placeholder"
                    :disabled="disabled"
                    :options-params="getScopeParams(field.key)"
                    @update:model-value="handleFieldUpdate(field, $event)"
                  />
                </template>
              </CreateFormField>
            </div>
          </template>
        </CreateFormSection>
      </template>

      <!-- Campos sin sección -->
      <template v-if="fieldsBySection.get(undefined)?.length">
        <div
          :class="[
            'grid gap-4',
            {
              'grid-cols-1': viewConfig.columns === 1 || !viewConfig.columns,
              'grid-cols-1 md:grid-cols-2': viewConfig.columns === 2,
              'grid-cols-1 md:grid-cols-2 lg:grid-cols-3': viewConfig.columns === 3,
              'grid-cols-1 md:grid-cols-2 lg:grid-cols-4': viewConfig.columns === 4,
            },
          ]"
        >
          <template v-for="field in fieldsBySection.get(undefined)" :key="field.key">
            <div
              :class="[
                field.colSpan
                  ? typeof field.colSpan === 'number'
                    ? `col-span-${field.colSpan}`
                    : field.colSpan
                  : '',
              ]"
            >
              <CreateFormField
                :field="field"
                :name="getFieldName(field)"
                :disabled="isFieldDisabled(field)"
              >
                <template #default="{ componentField, placeholder, disabled, field: controlField }">
                  <component
                    :is="loadField(field.type)"
                    v-bind="getFilteredComponentField(componentField, field)"
                    :field="controlField"
                    :placeholder="getScopePlaceholder(field) ?? placeholder"
                    :disabled="disabled"
                    :options-params="getScopeParams(field.key)"
                    @update:model-value="handleFieldUpdate(field, $event)"
                  />
                </template>
              </CreateFormField>
            </div>
          </template>
        </div>
      </template>
    </template>

    <!-- Footer -->
    <CreateFormFooter
      v-if="viewConfig.footer"
      :config="viewConfig.footer"
      :loading="combinedIsSubmitting"
      :is-valid="isValid"
      :is-dirty="isDirty"
      @cancel="handleCancel"
      @reset="handleReset"
    />
  </form>
</template>
