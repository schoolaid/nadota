<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import { ExternalLink } from 'lucide-vue-next'
import { resolveMorphTypeLabel } from '../../utils/morphTypeLabel'

const props = defineProps<BaseFieldProps>()

const { t, te } = useI18n()

const value = useFieldValue(
  () => props.field,
  () => props.item,
)

interface MorphToValue {
  id: number | string
  type?: string
  label?: string
  name?: string
  title?: string
  resource?: string
  deletedAt?: string | null
}

const typedValue = computed<MorphToValue | null>(() => {
  if (!value.value || typeof value.value !== 'object') {
    return null
  }
  return value.value as MorphToValue
})

const displayValue = computed(() => {
  if (!typedValue.value) return null

  const label =
    typedValue.value.label ||
    typedValue.value.name ||
    typedValue.value.title ||
    (typedValue.value as any)[props.field.relation?.labelAttribute || 'label']

  return label ? String(label) : null
})

const typeLabel = computed(() => {
  const type = typedValue.value?.type
  if (!type) return null

  // El backend puede enviar el label como texto plano en vez de una clave i18n
  // (p.ej. cuando el resource del morph type no expone un título traducible).
  const morphConfig = props.field.relation as
    | { types?: Array<{ value?: string; type?: string; label?: string }> }
    | undefined
  const typeConfig = morphConfig?.types?.find((c) => (c.value ?? c.type) === type)
  return resolveMorphTypeLabel(type, typeConfig?.label || type, { t, te })
})

const isLinkEnabled = computed(() => {
  if (!typedValue.value) return false
  if (!typedValue.value.resource) return false
  if (typedValue.value.deletedAt) return false
  return true
})

const linkRoute = computed(() => {
  if (!isLinkEnabled.value || !typedValue.value) return null

  return {
    name: 'resources.show',
    params: {
      resourceName: typedValue.value.resource,
      resourceId: String(typedValue.value.id),
    },
  }
})
</script>

<template>
  <div class="max-w-full">
    <div v-if="displayValue" class="flex flex-wrap items-start gap-1.5 max-w-full">
      <Badge
        v-if="typeLabel"
        variant="outline"
        class="px-2 py-0.5 text-xs font-medium rounded-md border-border/30 bg-secondary/30 text-muted-foreground flex-shrink-0"
      >
        {{ typeLabel }}
      </Badge>
      <RouterLink
        v-if="isLinkEnabled && linkRoute"
        :to="linkRoute"
        class="inline-flex max-w-full min-w-0"
      >
        <Badge
          variant="outline"
          class="cursor-pointer px-2.5 py-1 text-xs font-medium gap-1.5 rounded-md border-border/30 bg-secondary/30 hover:bg-secondary/50 transition-colors max-w-full whitespace-normal"
        >
          <span class="break-words">{{ displayValue }}</span>
          <ExternalLink class="h-3 w-3 text-primary flex-shrink-0" />
        </Badge>
      </RouterLink>
      <Badge
        v-else
        variant="outline"
        class="px-2.5 py-1 text-xs font-medium rounded-md border-border/30 bg-secondary/30 max-w-full whitespace-normal break-words"
      >
        {{ displayValue }}
      </Badge>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
