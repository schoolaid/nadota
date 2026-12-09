<!-- SelectChain.vue -->
<script setup lang="ts">
import { ref, computed, watch, reactive } from 'vue'
import type { HTMLAttributes } from 'vue'
import { cn } from '@/modules/nadota/utils/cn'
import { Label } from '@/modules/nadota/ui/components/label'
import SelectAsync from './SelectAsync.vue'
import SelectAsyncMultiple from './SelectAsyncMultiple.vue'
import { SelectAsyncMorph } from '@/modules/nadota/ui/components/select-async-morph'
import type { SelectChainConfig, SelectChainValue } from './SelectChain.types'

interface SelectChainProps {
  modelValue?: SelectChainValue | string | number | null
  config: SelectChainConfig
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SelectChainProps>(), {
  modelValue: null
})

/**
 * Lo que emite el componente: el objeto entero (`all`/`custom`) o **el valor de un solo select**
 * (`last-only`). Ese valor no es solo `string | number`: `SelectChainValue` admite además arrays
 * y el par `{type, id}`, y con `emitBehavior: 'last-only'` cualquiera de esos sale tal cual. El
 * tipo viejo listaba solo la mitad, así que emitir un select de tipo array no compilaba.
 */
type SelectChainEmitValue = SelectChainValue | SelectChainValue[string]

const emit = defineEmits<{
  'update:modelValue': [value: SelectChainEmitValue]
  'change': [value: SelectChainEmitValue]
  'selectChange': [key: string, value: any]
}>()

// Internal state for all select values
const internalValues = reactive<SelectChainValue>({})

// Initialize internal values from modelValue
const initializeValues = () => {
  if (props.modelValue === null || props.modelValue === undefined) {
    props.config.selects.forEach(select => {
      internalValues[select.key] = null
    })
  } else if (typeof props.modelValue === 'object' && !Array.isArray(props.modelValue)) {
    // modelValue is an object (for 'all' or 'custom' emit behavior)
    Object.assign(internalValues, props.modelValue)
  } else {
    // modelValue is a single value (for 'last-only' emit behavior)
    const lastSelect = props.config.selects[props.config.selects.length - 1]
    if (lastSelect) {
      internalValues[lastSelect.key] = props.modelValue as any
    }
  }
}

initializeValues()

// Watch modelValue changes from parent
watch(() => props.modelValue, (newValue) => {
  if (newValue === null || newValue === undefined) {
    props.config.selects.forEach(select => {
      internalValues[select.key] = null
    })
  } else if (typeof newValue === 'object' && !Array.isArray(newValue)) {
    Object.assign(internalValues, newValue)
  } else {
    const lastSelect = props.config.selects[props.config.selects.length - 1]
    if (lastSelect) {
      internalValues[lastSelect.key] = newValue as any
    }
  }
}, { deep: true })

// Compute if a select should be disabled
const isSelectDisabled = (select: any, index: number) => {
  if (select.disabled) return true

  // If select is not optional and depends on another select
  if (!select.optional && select.dependsOn) {
    const parentValue = internalValues[select.dependsOn]

    // For morph type, check if both type and id are set
    if (typeof parentValue === 'object' && parentValue !== null && 'type' in parentValue) {
      return !parentValue.type || !parentValue.id
    }

    // For array values (multiple select)
    if (Array.isArray(parentValue)) {
      return parentValue.length === 0
    }

    // For single values
    return !parentValue
  }

  return false
}

// Build options URL with filter parameters
const buildOptionsUrl = (select: any) => {
  let url = select.optionsUrl

  if (!select.dependsOn || !select.filterParam) {
    return url
  }

  const parentValue = internalValues[select.dependsOn]

  if (!parentValue) return url

  // Handle morph type parent
  if (typeof parentValue === 'object' && parentValue !== null && 'id' in parentValue) {
    if (parentValue.id) {
      const separator = url.includes('?') ? '&' : '?'
      url = `${url}${separator}${select.filterParam}=${parentValue.id}`
    }
    return url
  }

  // Handle array values (multiple select parent)
  if (Array.isArray(parentValue) && parentValue.length > 0) {
    const separator = url.includes('?') ? '&' : '?'
    const filterValue = parentValue.join(',')
    url = `${url}${separator}${select.filterParam}=${filterValue}`
    return url
  }

  // Handle single value parent
  if (parentValue) {
    const separator = url.includes('?') ? '&' : '?'
    url = `${url}${separator}${select.filterParam}=${parentValue}`
  }

  return url
}

// Handle select value change
const handleSelectChange = (key: string, value: any, index: number) => {
  internalValues[key] = value

  // Clear all dependent selects after this one (if not optional)
  const currentSelect = props.config.selects[index]
  if (currentSelect && !currentSelect.optional) {
    for (let i = index + 1; i < props.config.selects.length; i++) {
      const nextSelect = props.config.selects[i]
      if (!nextSelect) continue
      if (nextSelect.dependsOn === key || !nextSelect.optional) {
        internalValues[nextSelect.key] = null
      }
    }
  }

  // Emit change event for this specific select
  emit('selectChange', key, value)

  // Emit the final value based on emit behavior
  emitValue()
}

// Emit value based on configuration
const emitValue = () => {
  const behavior = props.config.emitBehavior

  if (behavior === 'last-only') {
    // Emit only the last select value
    const lastSelect = props.config.selects[props.config.selects.length - 1]
    // `?? null`: una clave todavía sin elegir no está en el objeto, y emitir `undefined` deja al
    // consumidor sin poder distinguir «sin elegir» de «no me llegó nada».
    const value = lastSelect ? (internalValues[lastSelect.key] ?? null) : null
    emit('update:modelValue', value)
    emit('change', value)
  } else if (behavior === 'all') {
    // Emit all select values as an object
    const allValues = { ...internalValues }
    emit('update:modelValue', allValues)
    emit('change', allValues)
  } else if (behavior === 'custom' && props.config.emitKeys) {
    // Emit only specified keys
    const customValues: SelectChainValue = {}
    props.config.emitKeys.forEach(key => {
      if (key in internalValues) {
        customValues[key] = internalValues[key] ?? null
      }
    })
    emit('update:modelValue', customValues)
    emit('change', customValues)
  }
}

// Get component for select type
const getSelectComponent = (type: string) => {
  const componentMap: Record<string, any> = {
    'async': SelectAsync,
    'async-multiple': SelectAsyncMultiple,
    'morph': SelectAsyncMorph
  }
  return componentMap[type] || SelectAsync
}

// Layout classes
const layoutClasses = computed(() => {
  const layout = props.config.layout || 'vertical'
  const spacing = props.config.spacing || 'normal'

  const spacingMap = {
    'tight': 'gap-2',
    'normal': 'gap-4',
    'relaxed': 'gap-6'
  }

  if (layout === 'horizontal') {
    return `flex flex-row items-end ${spacingMap[spacing]}`
  } else if (layout === 'grid') {
    return `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 ${spacingMap[spacing]}`
  }

  return `flex flex-col ${spacingMap[spacing]}`
})

// Get props for specific component type
const getComponentProps = (select: any, index: number) => {
  const baseProps = {
    modelValue: internalValues[select.key],
    placeholder: select.placeholder,
    searchPlaceholder: select.searchPlaceholder,
    noDataText: select.noDataText,
    loadingText: select.loadingText,
    clearable: select.clearable ?? false,
    disabled: isSelectDisabled(select, index),
    searchDebounce: select.searchDebounce,
    minSearchLength: select.minSearchLength,
    autoFetch: select.autoFetch,
    preload: select.preload,
    enableCache: select.enableCache,
    staleTime: select.staleTime,
    cacheTime: select.cacheTime
  }

  // Add type-specific props
  if (select.type === 'async' || select.type === 'async-multiple') {
    return {
      ...baseProps,
      optionsUrl: buildOptionsUrl(select),
      maxItems: select.maxItems
    }
  } else if (select.type === 'meilisearch' || select.type === 'meilisearch-multiple') {
    return {
      ...baseProps,
      indexUid: select.indexUid,
      searchableAttributes: select.searchableAttributes,
      displayAttribute: select.displayAttribute,
      valueAttribute: select.valueAttribute,
      host: select.host,
      apiKey: select.apiKey,
      maxItems: select.maxItems
    }
  } else if (select.type === 'morph') {
    return {
      ...baseProps,
      morphTypes: select.morphTypes,
      baseUrl: select.baseUrl,
      typePlaceholder: select.typePlaceholder || 'Select type...'
    }
  }

  return baseProps
}
</script>

<template>
  <div :class="cn('w-full', layoutClasses, props.class)">
    <div
      v-for="(select, index) in config.selects"
      :key="select.key"
      class="w-full"
    >
      <div class="space-y-2">
        <Label v-if="select.label" :for="`select-${select.key}`">
          {{ select.label }}
        </Label>

        <component
          :is="getSelectComponent(select.type)"
          :id="`select-${select.key}`"
          v-bind="getComponentProps(select, index)"
          @update:model-value="handleSelectChange(select.key, $event, index)"
        />
      </div>
    </div>
  </div>
</template>
