<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import { multiSelectLabels } from '../../utils/multiSelectLabels'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()
const value = useFieldValue(() => props.field, () => props.item)

const { t, te } = useI18n()

// Select-3: etiquetas de las opciones (comparadas con ==) y traducidas si `translateLabels`
const translate = (label: string) =>
  (props.field.componentProps as Record<string, unknown> | undefined)?.translateLabels === true && te(label) ? t(label) : label

const MAX_VISIBLE = 2

const allLabels = computed(() => multiSelectLabels(value.value, props.field.options, translate))

const visible = computed(() => allLabels.value.slice(0, MAX_VISIBLE))
const remaining = computed(() => allLabels.value.length - MAX_VISIBLE)
</script>

<template>
  <div v-if="allLabels.length" class="flex items-center gap-1 flex-wrap">
    <Badge
      v-for="label in visible"
      :key="label"
      variant="outline"
      class="text-xs px-1.5 py-0 border-border/30 bg-secondary/20"
    >
      {{ label }}
    </Badge>
    <span v-if="remaining > 0" class="text-xs text-muted-foreground">+{{ remaining }}</span>
  </div>
  <EmptyValue v-else />
</template>
