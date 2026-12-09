<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import EmptyValue from './EmptyValue.vue'

interface StatusOption {
  value: unknown
  label: string
  color?: string
}

const props = defineProps<BaseFieldProps>()

const { t, te } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

const cp = computed(() => (props.field.componentProps || {}) as Record<string, unknown>)

const shouldTranslateLabels = computed(() => cp.value.translateLabels === true)

function getLabel(label: string): string {
  if (!shouldTranslateLabels.value) return label
  return te(label) ? t(label) : label
}

const statuses = computed<StatusOption[]>(() => {
  const s = (props.field.componentProps as Record<string, unknown>)?.statuses
  return Array.isArray(s) ? (s as StatusOption[]) : []
})

// Resuelve el status actual: soporta valor raw o withStatus {value, label, color}
const resolved = computed<StatusOption | null>(() => {
  const val = value.value
  if (val === null || val === undefined || val === '') return null

  // withStatus mode: el backend ya resolvió el objeto
  if (typeof val === 'object' && val !== null && 'label' in val) {
    return val as StatusOption
  }

  // Lookup en statuses
  const raw = typeof val === 'object' && 'value' in (val as object)
    ? (val as { value: unknown }).value
    : val

  const match = statuses.value.find(s => s.value == raw)
  if (match) return match

  // Fallback: mostrar raw con gray
  return { value: raw, label: getLabel(String(raw)), color: 'gray' }
})

const COLOR_CLASSES: Record<string, string> = {
  green:  'bg-success/10 text-success-ink border-success/30',
  yellow: 'bg-warning/10 text-warning-ink border-warning/30',
  red:    'bg-destructive/10 text-destructive-ink border-destructive/30',
  blue:   'bg-primary/10 text-primary-ink border-primary/30',
  orange: 'bg-warning/20 text-warning-ink border-warning/50',
  purple: 'bg-info/10 text-info-ink border-info/30',
  gray:   'bg-secondary/30 text-muted-foreground border-border/40',
}

const DOT_CLASSES: Record<string, string> = {
  green:  'bg-success',
  yellow: 'bg-warning/60',
  red:    'bg-destructive',
  blue:   'bg-primary',
  orange: 'bg-warning',
  purple: 'bg-info',
  gray:   'bg-muted-foreground/40',
}

function badgeClass(color?: string): string {
  return COLOR_CLASSES[color ?? 'gray'] ?? COLOR_CLASSES.gray
}

function dotClass(color?: string): string {
  return DOT_CLASSES[color ?? 'gray'] ?? DOT_CLASSES.gray
}
</script>

<template>
  <div>
    <Badge
      v-if="resolved"
      variant="outline"
      class="inline-flex items-center gap-1.5 text-xs font-medium rounded-md px-2 py-0.5"
      :class="badgeClass(resolved.color)"
    >
      <span class="h-1.5 w-1.5 rounded-full shrink-0" :class="dotClass(resolved.color)" />
      {{ getLabel(resolved.label) }}
    </Badge>
    <EmptyValue v-else />
  </div>
</template>
