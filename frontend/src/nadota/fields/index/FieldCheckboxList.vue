<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '@/modules/nadota'
import { Badge } from '@/modules/nadota/ui/badge'

const props = defineProps<BaseFieldProps>()

const { t, te } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

const displayValues = computed(() => {
  const options = props.field.options || []

  if (!value.value || !Array.isArray(value.value)) return []

  return value.value.map(v => {
    const option = options.find(opt => String(opt.value) === String(v))
    if (!option) return v
    return te(option.label) ? t(option.label) : option.label
  })
})
</script>

<template>
  <div v-if="displayValues.length > 0" class="flex flex-wrap gap-1">
    <Badge
      v-for="(item, index) in displayValues"
      :key="index"
      variant="outline"
      class="text-xs font-medium rounded-sm px-1.5 py-0.5 border-border/30 bg-secondary/30"
    >
      {{ item }}
    </Badge>
  </div>
  <span v-else class="text-muted-foreground/50">—</span>
</template>
