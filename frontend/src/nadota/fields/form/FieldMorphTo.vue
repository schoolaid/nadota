<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { SelectAsyncMorph, type MorphType, type MorphValue as MorphSelectValue } from '@/modules/nadota/ui/select-async-morph'
import type { FieldConfig, MorphConfig } from '../../types/FieldConfig'
import { resolveMorphTypeLabel } from '../../utils/morphTypeLabel'

interface MorphFieldValue {
  type: string
  typeLabel: string
  key: string | number
  label: string
  resource: string
  optionsUrl: string
}

/**
 * Valor que emite el componente al formulario
 * Este objeto será descompuesto por CreateView en los campos reales
 */
export interface MorphModelValue {
  type: string | null
  id: string | number | null
}

interface Props {
  field: FieldConfig
  modelValue?: MorphModelValue | null
  placeholder?: string
  disabled?: boolean
  /**
   * Params extra para la petición de opciones (`scope[<field>]` de `scopedBy()`)
   */
  optionsParams?: Record<string, unknown>
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: MorphModelValue]
  blur: []
  focus: []
}>()

const { t, te } = useI18n()

/**
 * El backend no siempre envía una clave i18n válida en `label` (puede mandar
 * texto plano ya formateado). Como el alias del morph type coincide con el
 * key del resource (p.ej. 'family' -> familyResource.title), preferimos
 * resolver la traducción desde ahí y solo caemos al label del backend si no
 * existe esa clave (ver morphTypeTitleKeys para los alias en kebab-case).
 */
const resolveTypeLabel = (typeValue: string, fallbackLabel: string): string =>
  resolveMorphTypeLabel(typeValue, fallbackLabel, { t, te })

// Get morph config from field relation
const morphConfig = computed(() => props.field.relation as MorphConfig | undefined)

const morphValue = computed<MorphSelectValue>(() => {
  // Priorizar modelValue (viene del form) sobre field.value (valor inicial)
  if (props.modelValue && typeof props.modelValue === 'object') {
    return {
      type: props.modelValue.type,
      id: props.modelValue.id
    }
  }

  // Fallback a field.value para valor inicial
  if (props.field.value && typeof props.field.value === 'object' && 'type' in props.field.value) {
    const value = props.field.value as MorphFieldValue & { id?: string | number }
    return {
      type: value.type,
      // La API puede enviar 'id' o 'key'
      id: value.id ?? value.key
    }
  }
  return { type: null, id: null }
})

/**
 * Label inicial para mostrar mientras las opciones no se han cargado
 * Se obtiene del field.value que viene de la API con el registro existente
 */
const initialLabel = computed<string | undefined>(() => {
  if (props.field.value && typeof props.field.value === 'object' && 'label' in props.field.value) {
    return (props.field.value as MorphFieldValue).label
  }
  return undefined
})

/**
 * Detecta si necesita hacer fetch inicial (viene de prefill sin label)
 * Esto ocurre cuando hay modelValue con id pero no hay field.value con label
 */
const needsInitialFetch = computed(() => {
  // Si no hay id, no necesita fetch
  if (!morphValue.value.id) return false
  // Si ya tenemos label del field.value, no necesita fetch
  if (initialLabel.value) return false
  // Tiene id pero no label -> necesita fetch
  return true
})

/**
 * ID inicial para cargar el label desde la API (cuando viene de prefill)
 */
const initialValueId = computed(() => {
  if (needsInitialFetch.value) {
    return morphValue.value.id
  }
  return undefined
})

const morphTypes = computed<MorphType[]>(() => {
  // Buscar tipos en: relation.types, componentProps.morphTypes
  const types = morphConfig.value?.types || props.field.componentProps?.morphTypes || []
  const baseUrlPattern = morphConfig.value?.optionsUrl || props.field.componentProps?.baseOptionsUrl || props.field.componentProps?.baseUrl

  return types.map((type: { type?: string; value?: string; label: string; resource?: string; optionsUrl?: string }) => {
    const typeValue = type.value || type.type || ''
    const label = resolveTypeLabel(typeValue, type.label)

    // Si el tipo ya tiene optionsUrl, usarlo directamente
    if (type.optionsUrl) {
      return {
        value: typeValue,
        label,
        optionsUrl: type.optionsUrl
      }
    }

    // Si hay un baseUrl, construir la URL
    if (baseUrlPattern) {
      let url = baseUrlPattern
      if (url.includes('{type}')) {
        url = url.replace('{type}', typeValue)
      } else if (url.includes('/morph-options')) {
        // Si termina con /morph-options o /morph-options/, agregar el tipo
        url = url.replace(/\/morph-options\/?$/, `/morph-options/${typeValue}`)
      } else {
        url = url.endsWith('/') ? `${url}${typeValue}` : `${url}/${typeValue}`
      }

      return {
        value: typeValue,
        label,
        optionsUrl: url
      }
    }

    return {
      value: typeValue,
      label,
      optionsUrl: undefined
    }
  })
})

const baseUrl = computed(() => {
  if (morphConfig.value?.optionsUrl) {
    return morphConfig.value.optionsUrl
  }

  if (props.field.componentProps?.baseUrl) {
    return props.field.componentProps.baseUrl
  }

  return ''
})

const handleMorphChange = (value: MorphSelectValue | null) => {
  // Emitir objeto { type, id } - CreateView se encarga de descomponerlo
  emit('update:modelValue', {
    type: value?.type ?? null,
    id: value?.id ?? null
  })
}

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

// Solo emitir cambios cuando el usuario interactúa, no al inicializar
// El valor inicial ya se maneja en useCreateForm
</script>

<template>
  <SelectAsyncMorph
    :model-value="morphValue"
    :morph-types="morphTypes"
    :base-url="baseUrl"
    :type-placeholder="t('nadota.selectType')"
    :placeholder="placeholder || t('nadota.selectOption')"
    :search-placeholder="t('nadota.searchOption')"
    :no-data-text="t('nadota.noDataFound')"
    :loading-text="t('nadota.loadingOptions')"
    :min-search-length="0"
    :disabled="isDisabled"
    :selected-label="initialLabel"
    :initial-value-id="initialValueId"
    :options-params="optionsParams"
    :clearable="!field.required"
    @change="handleMorphChange"
  />
</template>
