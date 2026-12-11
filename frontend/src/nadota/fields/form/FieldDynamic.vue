<script setup lang="ts">
import { computed, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FieldConfig } from '../../types/FieldConfig'
import { FieldMode } from '../../types/FieldType'
import { useFieldLoader } from '../../hooks/useFieldLoader'
import { resolveFieldType } from '../../utils/resolveFieldType'

/**
 * Configuration for a dynamic field type
 */
interface DynamicTypeConfig {
  key: string
  label: string
  attribute: string
  type: string
  component?: string
  value?: unknown
  required?: boolean
  disabled?: boolean
  readonly?: boolean
  props?: Record<string, unknown>
  rules?: string[]
  options?: Array<{ value: unknown; label: string }>
}

/**
 * Props for DynamicField
 */
interface DynamicFieldProps {
  typeField: string
  isDynamic?: boolean
  types?: Record<string | number, DynamicTypeConfig>
  matchedType?: string | number | null
  matchedField?: DynamicTypeConfig | null
  defaultField?: DynamicTypeConfig | null
}

interface Props {
  field: FieldConfig & { componentProps?: DynamicFieldProps }
  modelValue?: unknown
  placeholder?: string
  disabled?: boolean
  formValues?: Record<string, unknown>
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  formValues: () => ({})
})

const emit = defineEmits<{
  'update:modelValue': [value: unknown]
  blur: []
  focus: []
}>()

const { t } = useI18n()
const { loadField } = useFieldLoader({ defaultMode: FieldMode.FORM })

/**
 * Get nested value from object using dot notation
 * Supports: "type", "formItem.type", "relation.nested.field"
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce((current: unknown, key: string) => {
    if (current && typeof current === 'object' && key in current) {
      return (current as Record<string, unknown>)[key]
    }
    return undefined
  }, obj)
}

/**
 * Dynamic field props from the field configuration
 */
const dynamicProps = computed((): DynamicFieldProps | null => {
  return props.field.componentProps as DynamicFieldProps | null
})

/**
 * Current type value from form values
 */
const currentTypeValue = computed((): string | number | null => {
  if (!dynamicProps.value?.typeField) return null

  const value = getNestedValue(props.formValues, dynamicProps.value.typeField)

  if (value === null || value === undefined) return null
  if (typeof value === 'string' || typeof value === 'number') return value

  // If it's an object (like a relation), try to get id or value
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return (obj.id ?? obj.value ?? null) as string | number | null
  }

  return null
})

/**
 * Resolved field configuration based on current type
 */
const resolvedField = computed((): FieldConfig | null => {
  const dp = dynamicProps.value
  if (!dp) return null

  // Priority 1: Look up in types map using current type value
  if (currentTypeValue.value != null && dp.types?.[currentTypeValue.value]) {
    const typeConfig = dp.types[currentTypeValue.value]
    if (typeConfig) return convertToFieldConfig(typeConfig)
  }

  // Priority 2: Use matchedField from server (for edit/show)
  if (dp.matchedField) {
    return convertToFieldConfig(dp.matchedField)
  }

  // Priority 3: Use default field
  if (dp.defaultField) {
    return convertToFieldConfig(dp.defaultField)
  }

  return null
})

/**
 * Convert DynamicTypeConfig to FieldConfig
 */
function convertToFieldConfig(config: DynamicTypeConfig): FieldConfig {
  return {
    id: config.key,
    key: config.attribute || config.key,
    label: config.label,
    // G1: el mismo resolver que el resto de vistas (antes una tabla propia que caía a TEXT)
    type: resolveFieldType({ type: config.type, component: config.component }, FieldMode.FORM),
    value: config.value,
    required: config.required,
    disabled: config.disabled || props.disabled,
    readonly: config.readonly,
    options: config.options,
    componentProps: config.props,
    component: config.component
  } as FieldConfig
}


/**
 * Loaded component for the resolved field
 */
const resolvedComponent = computed((): Component | null => {
  if (!resolvedField.value) return null
  return loadField(resolvedField.value.type)
})

/**
 * Track previous type to detect changes
 */
let previousType: string | number | null = null

/**
 * Watch for type changes and clear value
 */
watch(currentTypeValue, (newType, oldType) => {
  // Skip initial undefined -> value transition
  if (oldType === undefined) {
    previousType = newType
    return
  }

  // If type changed, clear the value
  if (previousType !== null && newType !== previousType) {
    emit('update:modelValue', null)
  }

  previousType = newType
}, { immediate: true })

/**
 * Handle value updates from child component
 */
function handleUpdate(value: unknown) {
  emit('update:modelValue', value)
}

/**
 * Check if field is disabled
 */
const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})
</script>

<template>
  <div class="field-dynamic w-full">
    <!-- Resolved field component -->
    <component
      v-if="resolvedField && resolvedComponent"
      :is="resolvedComponent"
      :field="resolvedField"
      :model-value="modelValue ?? null"
      :disabled="isDisabled"
      :placeholder="placeholder"
      :form-values="formValues"
      @update:model-value="handleUpdate"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />

    <!-- No type selected state -->
    <div
      v-else
      class="py-4 px-3 text-center text-sm text-muted-foreground border border-dashed border-border/30 rounded-lg bg-muted/20"
    >
      {{ t('nadota.selectTypeFirst') }}
    </div>
  </div>
</template>
