<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'
import { SelectAsync } from '@/modules/nadota/ui/select-async'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

/**
 * Lookup: campo solo de formulario que NUNCA se persiste (`Lookup` del paquete PHP).
 *
 * Es un select remoto (opciones desde `optionsUrl`, con búsqueda) cuyo valor existe para acotar las
 * opciones de otros campos (`scopedBy()` en el backend → `dependencies.options.scope`). Puede a su
 * vez estar acotado por otro campo, de ahí `optionsParams`: así las cascadas de N niveles funcionan
 * igual.
 */

// `id`/`aria-*` de FormControl van al trigger del select, no al div (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: string | number | null
  placeholder?: string
  disabled?: boolean
  /**
   * Params extra para la petición de opciones (`scope[<field>]` de `scopedBy()`)
   */
  optionsParams?: Record<string, unknown>
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  blur: []
  focus: []
}>()

const { t } = useI18n()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: null,
})

const optionsUrl = computed(() => {
  return props.field.optionsUrl || props.field.componentProps?.optionsUrl || props.field.relation?.optionsUrl
})

const isDisabled = computed(() => props.disabled || props.field.disabled || props.field.readonly)

/**
 * El Lookup no trae `value` con etiqueta (no hay nada guardado). Si arranca con un id (default en
 * edición o prefill), SelectAsync resuelve la etiqueta con `filters[id]`; al elegir una opción la
 * cachea y no vuelve a pedir.
 */
const initialValueId = computed(() => modelValue.value ?? undefined)
</script>

<template>
  <div class="w-full" v-bind="rootAttrs">
    <SelectAsync
      v-if="optionsUrl"
      v-bind="controlAttrs"
      v-model="modelValue"
      :options-url="optionsUrl"
      :options-params="optionsParams"
      :placeholder="placeholder || t('nadota.common.selectOption')"
      :search-placeholder="t('nadota.searchOption')"
      :no-data-text="t('nadota.noDataFound')"
      :loading-text="t('nadota.loadingOptions')"
      :initial-value-id="initialValueId"
      :min-search-length="0"
      :disabled="isDisabled"
      clearable
    />

    <div v-else class="flex items-center gap-2 px-3 py-2 rounded-lg bg-warning/10 border border-warning/30">
      <span class="text-sm text-warning-ink">{{ t('nadota.noUrlConfigured') }}</span>
    </div>
  </div>
</template>
