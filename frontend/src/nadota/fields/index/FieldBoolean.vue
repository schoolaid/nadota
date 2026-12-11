<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Check, X } from 'lucide-vue-next'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const { t } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

const booleanValue = computed(() => {
  if (value.value === null || value.value === undefined) {
    return null
  }
  return Boolean(value.value)
})

// Sin texto, el ✓/✗ no le dice nada a un lector de pantalla: el mismo Sí/No que el detalle
const label = computed(() => booleanValue.value
  ? props.field.componentProps?.trueLabel || t('nadota.yes')
  : props.field.componentProps?.falseLabel || t('nadota.no'))
</script>

<template>
  <div class="flex items-center justify-center">
    <!-- Icono circular compacto para tablas -->
    <div
      v-if="booleanValue !== null"
      :class="[
        'inline-flex items-center justify-center h-5 w-5 rounded-full transition-colors',
        booleanValue
          ? 'bg-chart-2/15 text-chart-2'
          : 'bg-muted text-muted-foreground/50'
      ]"
      :title="label"
    >
      <Check v-if="booleanValue" class="h-3 w-3" aria-hidden="true" />
      <X v-else class="h-3 w-3" aria-hidden="true" />
      <span class="sr-only">{{ label }}</span>
    </div>
    <EmptyValue v-else />
  </div>
</template>
