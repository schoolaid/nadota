<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import { multiSelectLabels } from '../../utils/multiSelectLabels'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const { t, te } = useI18n()

// Select-3: etiquetas de las opciones (comparadas con ==) y traducidas si `translateLabels`
const translate = (label: string) =>
  (props.field.componentProps as Record<string, unknown> | undefined)?.translateLabels === true && te(label) ? t(label) : label

const displayValues = computed(() => multiSelectLabels(value.value, props.field.options, translate))
</script>

<template>
  <div>
    <div v-if="displayValues.length > 0" class="flex flex-wrap gap-1.5">
      <Badge
        v-for="(label, index) in displayValues"
        :key="index"
        variant="outline"
        class="px-2.5 py-1 text-xs font-medium rounded-md border-border/30 bg-secondary/30"
      >
        {{ label }}
      </Badge>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
