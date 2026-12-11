<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import type { FieldConfig } from '../../types/FieldConfig'
import { FieldMode } from '../../types/FieldType'
import { useFieldLoader } from '../../hooks/useFieldLoader'
import { resolveFieldType } from '../../utils/resolveFieldType'
import { useFieldValue } from '../../composables/useFieldValue'

/**
 * Configuration for a dynamic field type (from server)
 */
interface DynamicTypeConfig {
  key: string
  label: string
  attribute: string
  type: string
  component?: string
  value?: unknown
  props?: Record<string, unknown>
  options?: Array<{ value: unknown; label: string }>
}

/**
 * Props for DynamicField from componentProps
 */
interface DynamicFieldProps {
  typeField?: string
  isDynamic?: boolean
  types?: Record<string | number, DynamicTypeConfig>
  matchedType?: string | number | null
  matchedField?: DynamicTypeConfig | null
  defaultField?: DynamicTypeConfig | null
}

const props = defineProps<BaseFieldProps>()

const { loadField } = useFieldLoader({ defaultMode: FieldMode.SHOW })

// Get the field value using the standard composable
const fieldValue = useFieldValue(() => props.field, () => props.item)

/**
 * Dynamic field props from the field configuration
 */
const dynamicProps = computed((): DynamicFieldProps | null => {
  return props.field.componentProps as DynamicFieldProps | null
})


/**
 * Extract the actual value from dynamic field value wrapper
 * The server sends values in format: { "value": "actual value" }
 * Can be either an object or a JSON string
 */
function extractValue(value: unknown): unknown {
  // Handle null/undefined
  if (value === null || value === undefined) return value

  // If it's already an object with a 'value' key, extract it
  if (typeof value === 'object' && 'value' in (value as Record<string, unknown>)) {
    return (value as Record<string, unknown>).value
  }

  // If it's a JSON string, try to parse and extract
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      if (parsed && typeof parsed === 'object' && 'value' in parsed) {
        return parsed.value
      }
      return parsed
    } catch {
      // Not JSON, return as is
      return value
    }
  }

  return value
}

/**
 * Convert DynamicTypeConfig to FieldConfig
 * Extracts the actual value from the wrapper object
 */
function convertToFieldConfig(config: DynamicTypeConfig): FieldConfig {
  return {
    id: config.key,
    key: config.attribute || config.key,
    label: config.label,
    // G1: el mismo resolver que el resto de vistas (antes una tabla propia que caía a TEXT)
    type: resolveFieldType({ type: config.type, component: config.component }, FieldMode.SHOW),
    value: extractValue(config.value),
    options: config.options,
    componentProps: config.props,
    component: config.component
  } as FieldConfig
}

/**
 * Resolved field configuration based on matchedField or defaultField
 * In show mode, the server already resolved which field type applies
 */
const resolvedField = computed((): FieldConfig | null => {
  const dp = dynamicProps.value
  if (!dp) return null

  // Priority 1: Use matchedField from server (already resolved)
  if (dp.matchedField) {
    return convertToFieldConfig(dp.matchedField)
  }

  // Priority 2: Look up in types map using matchedType
  if (dp.matchedType != null && dp.types?.[dp.matchedType]) {
    const typeConfig = dp.types[dp.matchedType]
    if (typeConfig) return convertToFieldConfig(typeConfig)
  }

  // Priority 3: Use default field
  if (dp.defaultField) {
    return convertToFieldConfig(dp.defaultField)
  }

  return null
})

/**
 * Loaded component for the resolved field
 */
const resolvedComponent = computed((): Component | null => {
  if (!resolvedField.value) return null
  return loadField(resolvedField.value.type)
})

/**
 * Create a modified item with the resolved value
 * The value is already extracted in convertToFieldConfig
 */
const itemWithValue = computed(() => {
  const resolved = resolvedField.value
  if (!resolved) return props.item

  // Use the resolved field's value (already extracted) or fallback to parent field value
  const dynamicValue = resolved.value ?? extractValue(fieldValue.value)

  return {
    ...props.item,
    [resolved.key]: dynamicValue
  }
})
</script>

<template>
  <div class="field-dynamic">
    <!-- Resolved field component -->
    <component
      v-if="resolvedField && resolvedComponent"
      :is="resolvedComponent"
      :field="resolvedField"
      :item="itemWithValue"
    />

    <!-- Fallback: show raw value -->
    <div v-else class="text-sm text-muted-foreground">
      <span v-if="fieldValue">{{ fieldValue }}</span>
      <span v-else class="text-muted-foreground/50">—</span>
    </div>
  </div>
</template>
