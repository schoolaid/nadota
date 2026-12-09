<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'
import { SelectAsync } from '@/modules/nadota/ui/select-async'
import { X } from 'lucide-vue-next'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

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
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  blur: []
  focus: []
}>()

const { t } = useI18n()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: null
})

// Get relation config
const relationConfig = computed(() => props.field.relation)

// Get options URL from relation config or field
const optionsUrl = computed(() => {
  return relationConfig.value?.optionsUrl || props.field.componentProps?.optionsUrl
})

// El form recibe solo la clave guardada (el adapter desenvuelve `{key, label}`): la etiqueta la busca
// el SelectAsync con `initialValueId` (keys[]).
const relationKey = (value: unknown): string | number | null => {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'object') return (value as { key?: string | number }).key ?? null
  return value as string | number
}

const hasInitialValue = computed(() => relationKey(props.field.value) !== null)

// Se puede quitar la relación si había una guardada o si el campo es opcional (en el alta, antes no
// había forma de deshacer una elección en una relación opcional)
const canClear = computed(() => hasInitialValue.value || !!modelValue.value || !props.field.required)

// Check if value was cleared
const isCleared = computed(() => modelValue.value === null && hasInitialValue.value)

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

// Initialize value from field
watch(
  () => props.field.value,
  () => {
    const key = relationKey(props.field.value)
    if (key !== null) modelValue.value = key
  },
  { immediate: true }
)
</script>

<template>
  <div class="w-full space-y-2" v-bind="rootAttrs">
    <!-- Cleared state indicator -->
    <div
      v-if="isCleared"
      class="flex items-center gap-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/30"
    >
      <X class="h-4 w-4 text-destructive shrink-0" />
      <span class="text-sm text-destructive">{{ t('nadota.relationWillBeRemoved') }}</span>
    </div>

    <!-- Select async -->
    <SelectAsync
      v-if="optionsUrl"
      v-bind="controlAttrs"
      v-model="modelValue"
      :options-url="optionsUrl"
      :options-params="optionsParams"
      :placeholder="isCleared ? t('nadota.common.noRelation') : placeholder || t('nadota.common.selectOption')"
      :search-placeholder="t('nadota.searchOption')"
      :no-data-text="t('nadota.noDataFound')"
      :loading-text="t('nadota.loadingOptions')"
      :clearable="canClear"
      :class="[
        'transition-colors',
        isCleared && 'border-destructive focus-within:border-destructive'
      ]"
      :initial-value-id="modelValue ?? undefined"
      :min-search-length="1"
      :disabled="isDisabled"
    />

    <!-- No URL configured -->
    <div v-else class="flex items-center gap-2 px-3 py-2 rounded-lg bg-warning/10 border border-warning/30">
      <span class="text-sm text-warning-ink">{{ t('nadota.noUrlConfigured') }}</span>
    </div>
  </div>
</template>
