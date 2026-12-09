import { computed, ref, watch, type ComputedRef, type MaybeRefOrGetter, type Ref, toValue } from 'vue'
import { useForm, type FormContext } from 'vee-validate'
import type { FormFieldConfig, FormState } from '../../../types/CreateViewConfig'
import { useCreateSchema } from './useCreateSchema'
import { FieldType } from '../../../types/FieldType'

/**
 * Genera valores iniciales desde los campos
 */
export function generateInitialValues(
  fields: FormFieldConfig[]
): Record<string, unknown> {
  const initialValues: Record<string, unknown> = {}

  for (const field of fields) {
    if (!field.key) continue

    // Manejo especial para morphTo
    if (field.type === FieldType.MORPH_TO) {
      const relation = field.relation as { typeAttribute?: string; idAttribute?: string } | undefined
      const componentProps = field.componentProps as Record<string, string> | undefined

      const morphTypeAttr = relation?.typeAttribute || componentProps?.morphTypeAttribute || `${field.key}_type`
      const morphIdAttr = relation?.idAttribute || componentProps?.morphIdAttribute || `${field.key}_id`

      if (field.value && typeof field.value === 'object' && 'type' in (field.value as Record<string, unknown>)) {
        const morphValue = field.value as Record<string, unknown>
        initialValues[morphTypeAttr] = morphValue.type || null
        // La API puede enviar 'id' o 'key' para el ID del morph
        initialValues[morphIdAttr] = morphValue.id ?? morphValue.key ?? null
      } else {
        initialValues[morphTypeAttr] = null
        initialValues[morphIdAttr] = null
      }
      continue
    }

    // Manejo especial para belongsTo
    // El valor llega en tres formas: la cruda del API (`{id, key, label}`), la
    // de `BelongsTo::formatBasic()` (sin `key`), o ya aplanada a escalar por
    // `resourceFieldToFormField`. Antes solo se contemplaba la primera, así que
    // el caso aplanado arrancaba en null y solo se rescataba porque
    // FieldBelongsTo re-emite su valor al montar.
    if (field.type === FieldType.BELONGS_TO) {
      if (field.value && typeof field.value === 'object') {
        const relation = field.value as Record<string, unknown>
        initialValues[field.key] = relation.key ?? relation.id ?? null
      } else {
        initialValues[field.key] = field.value ?? field.defaultValue ?? null
      }
      continue
    }

    // Manejo especial para belongsToMany (array de objetos con id, label, pivot)
    if (field.type === FieldType.BELONGS_TO_MANY) {
      // El value puede venir como array directo o como { data: [...], meta: {...} }
      let items: any[] = []
      if (Array.isArray(field.value)) {
        items = field.value
      } else if (field.value && typeof field.value === 'object' && Array.isArray((field.value as any).data)) {
        // Formato paginado: { data: [...], meta: {...} }
        items = (field.value as any).data
      }

      initialValues[field.key] = items.map((item: any) => ({
        id: item.id || item.key || item.value,
        label: item.label || item.name || String(item.id || item.key || item.value),
        pivot: item.pivot || {}
      }))
      continue
    }

    // Manejo especial para boolean
    if (field.type === FieldType.CHECKBOX || field.type === FieldType.BOOLEAN) {
      const val = field.value ?? field.defaultValue
      const cp = field.componentProps as Record<string, unknown> | undefined
      const isTruthy = val === true || val === 1 || val === '1' || val === 'true'

      // When the API provides custom trueValue/falseValue (e.g. 1/0), preserve those so
      // the submitted payload matches what the backend expects, not just a plain boolean.
      if (cp?.trueValue !== undefined || cp?.falseValue !== undefined) {
        initialValues[field.key] = isTruthy ? (cp?.trueValue ?? true) : (cp?.falseValue ?? false)
      } else if (isTruthy) {
        initialValues[field.key] = true
      } else if (val === false || val === 0 || val === '0' || val === 'false' || val === null || val === undefined) {
        initialValues[field.key] = false
      } else {
        initialValues[field.key] = Boolean(val)
      }
      continue
    }

    // Manejo especial para number (convertir string a number)
    if (field.type === FieldType.NUMBER) {
      const val = field.value ?? field.defaultValue
      if (val === null || val === undefined || val === '') {
        initialValues[field.key] = null
      } else {
        const num = Number(val)
        initialValues[field.key] = isNaN(num) ? null : num
      }
      continue
    }

    // Manejo especial para keyValue (objeto JSON)
    if (field.type === FieldType.KEY_VALUE) {
      if (field.value && typeof field.value === 'object' && !Array.isArray(field.value)) {
        // Clonar el objeto para evitar mutaciones
        initialValues[field.key] = { ...(field.value as Record<string, unknown>) }
      } else {
        // Inicializar con objeto vacío o defaults desde componentProps
        const defaults = (field.componentProps as Record<string, unknown>)?.defaults as Record<string, unknown> | undefined
        initialValues[field.key] = defaults ? { ...defaults } : {}
      }
      continue
    }

    // Valor por defecto o null
    initialValues[field.key] = field.value ?? field.defaultValue ?? null
  }

  return initialValues
}

/**
 * Opciones para useCreateForm
 */
export interface UseCreateFormOptions {
  /**
   * Si se valida al cambiar cada campo
   * @default true
   */
  validateOnChange?: boolean

  /**
   * Si se valida al hacer blur
   * @default true
   */
  validateOnBlur?: boolean

  /**
   * Valores iniciales adicionales (se mezclan con los generados)
   */
  initialValues?: Record<string, unknown>

  /**
   * Callback cuando cambian los valores
   */
  onValuesChange?: (values: Record<string, unknown>) => void
}

/**
 * Resultado de useCreateForm
 */
export interface UseCreateFormResult {
  /**
   * Contexto del formulario de vee-validate
   */
  form: FormContext

  /**
   * Valores actuales del formulario
   */
  values: ComputedRef<Record<string, unknown>>

  /**
   * Errores de validación
   */
  errors: ComputedRef<Partial<Record<string, string | undefined>>>

  /**
   * Si el formulario está enviándose
   */
  isSubmitting: Ref<boolean>

  /**
   * Si el formulario es válido
   */
  isValid: ComputedRef<boolean>

  /**
   * Si el formulario ha sido modificado
   */
  isDirty: ComputedRef<boolean>

  /**
   * Estado completo del formulario
   */
  formState: ComputedRef<FormState>

  /**
   * Función para hacer submit
   */
  handleSubmit: FormContext['handleSubmit']

  /**
   * Función para setear un valor
   */
  setFieldValue: FormContext['setFieldValue']

  /**
   * Función para setear un error
   */
  setFieldError: FormContext['setFieldError']

  /**
   * Función para resetear el formulario
   */
  resetForm: FormContext['resetForm']

  /**
   * Función para validar el formulario
   */
  validate: FormContext['validate']
}

/**
 * Composable para manejar el formulario de creación
 *
 * Integra:
 * - Generación de schema Zod desde fields
 * - vee-validate para validación
 * - Valores iniciales desde fields
 * - Estado reactivo del formulario
 *
 * @param fields - Campos del formulario
 * @param options - Opciones adicionales
 * @returns Estado y funciones del formulario
 *
 * @example
 * ```ts
 * const fields = computed(() => config.value.fields)
 * const {
 *   values,
 *   errors,
 *   isSubmitting,
 *   handleSubmit,
 *   setFieldValue
 * } = useCreateForm(fields)
 *
 * const onSubmit = handleSubmit((values) => {
 *   console.log('Valores válidos:', values)
 * })
 * ```
 */
export function useCreateForm(
  fields: MaybeRefOrGetter<FormFieldConfig[]>,
  options: UseCreateFormOptions = {}
): UseCreateFormResult {
  const {
    validateOnChange = true,
    validateOnBlur = true,
    initialValues: additionalInitialValues = {},
    onValuesChange
  } = options

  // Generar schema desde fields
  const { typedSchema } = useCreateSchema(fields)

  // Generar valores iniciales
  const computedInitialValues = computed(() => {
    const fieldsValue = toValue(fields)
    const generated = generateInitialValues(fieldsValue)
    return { ...generated, ...additionalInitialValues }
  })

  // Crear formulario con vee-validate
  const form = useForm({
    validationSchema: typedSchema,
    initialValues: computedInitialValues.value,
    validateOnMount: false
  })

  // Estado de envío
  const isSubmitting = ref(false)

  // Computeds para acceso fácil
  const values = computed(() => form.values)
  const errors = computed(() => form.errors.value)
  const isValid = computed(() => form.meta.value.valid)
  const isDirty = computed(() => form.meta.value.dirty)

  // Estado completo
  const formState = computed<FormState>(() => ({
    values: form.values,
    errors: form.errors.value,
    touched: form.meta.value.touched ? Object.fromEntries(Object.keys(form.meta.value.touched).slice(0, 1).map((key) => [key, true])) : {},
    isDirty: form.meta.value.dirty,
    isValid: form.meta.value.valid,
    isSubmitting: isSubmitting.value
  }))

  // Watch para cambios en valores
  if (onValuesChange) {
    watch(
      () => form.values,
      (newValues) => {
        onValuesChange(newValues)
      },
      { deep: true }
    )
  }

  return {
    form,
    values,
    errors,
    isSubmitting,
    isValid,
    isDirty,
    formState,
    handleSubmit: form.handleSubmit,
    setFieldValue: form.setFieldValue,
    setFieldError: form.setFieldError,
    resetForm: form.resetForm,
    validate: form.validate
  }
}
