<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { CheckSquare } from 'lucide-vue-next'

const props = defineProps<BaseFieldProps>()

const { t, te } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

// Las etiquetas de las opciones suelen ser llaves de traducción (igual que en el form).
const optionLabel = (label: string) => (te(label) ? t(label) : label)

const displayValues = computed(() => {
  if (!value.value) return []

  const values = Array.isArray(value.value) ? value.value : [value.value]
  const options = props.field.options ?? []

  return values.map((val) => {
    // El backend puede guardar los valores como texto ("3") y mandar las opciones como número.
    const option = options.find((opt) => String(opt.value) === String(val))
    return option ? optionLabel(option.label) : String(val)
  })
})
</script>

<template>
  <div>
    <ul v-if="displayValues.length > 0" class="space-y-1">
      <li
        v-for="(label, index) in displayValues"
        :key="index"
        class="flex items-center gap-2"
      >
        <CheckSquare class="h-4 w-4 text-muted-foreground shrink-0" />
        <span class="text-foreground">{{ label }}</span>
      </li>
    </ul>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
