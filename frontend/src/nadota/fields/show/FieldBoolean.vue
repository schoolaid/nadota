<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Check, X } from 'lucide-vue-next'
import { Badge } from '@/modules/nadota/ui/badge'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const { t } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

const booleanValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  return Boolean(value.value)
})

const labels = computed(() => {
  return {
    true: props.field.componentProps?.trueLabel || t('nadota.yes'),
    false: props.field.componentProps?.falseLabel || t('nadota.no')
  }
})

/**
 * Si mostrar solo el icono (modo compacto)
 */
const iconOnly = computed(() => {
  return props.field.componentProps?.iconOnly === true
})
</script>

<template>
  <div>
    <!-- Modo icono solo (compacto) -->
    <template v-if="booleanValue !== null && iconOnly">
      <div
        :class="[
          'inline-flex items-center justify-center h-5 w-5 rounded-full',
          booleanValue
            ? 'bg-chart-2/15 text-chart-2'
            : 'bg-destructive/15 text-destructive'
        ]"
        :title="booleanValue ? labels.true : labels.false"
      >
        <Check v-if="booleanValue" class="h-3 w-3" />
        <X v-else class="h-3 w-3" />
      </div>
    </template>

    <!-- Modo badge normal -->
    <Badge
      v-else-if="booleanValue !== null"
      variant="outline"
      :class="[
        'gap-1 text-xs font-medium rounded-md border',
        booleanValue
          ? 'bg-chart-2/10 text-chart-2 border-chart-2/30'
          : 'bg-destructive/10 text-destructive border-destructive/30'
      ]"
    >
      <Check v-if="booleanValue" class="h-3 w-3" />
      <X v-else class="h-3 w-3" />
      <span>{{ booleanValue ? labels.true : labels.false }}</span>
    </Badge>

    <EmptyValue v-else />
  </div>
</template>
