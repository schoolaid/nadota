<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import { Check, X } from 'lucide-vue-next'

interface KeyValueSchema {
  label?: string
  type?: 'text' | 'select' | 'boolean' | 'number'
  options?: string[]
}

interface KeyValueProps {
  schema?: Record<string, KeyValueSchema>
  labels?: Record<string, string>
  inputTypes?: Record<string, string>
  keyOptions?: Record<string, string[]>
  groups?: Record<string, string[]>
  hiddenKeys?: string[]
  readonlyKeys?: string[]
  showLabels?: boolean
  asTable?: boolean
}

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const componentProps = computed<KeyValueProps>(() => {
  return (props.field.componentProps || {}) as KeyValueProps
})

// Get the object value
const objectValue = computed<Record<string, unknown>>(() => {
  if (!value.value || typeof value.value !== 'object') {
    return {}
  }
  return value.value as Record<string, unknown>
})

// Get visible keys (excluding hidden)
const visibleKeys = computed(() => {
  const hidden = componentProps.value.hiddenKeys || []
  return Object.keys(objectValue.value).filter(key => !hidden.includes(key))
})

// Group keys or return ungrouped
const groupedKeys = computed(() => {
  const groups = componentProps.value.groups
  if (!groups || Object.keys(groups).length === 0) {
    return { _ungrouped: visibleKeys.value }
  }

  const result: Record<string, string[]> = {}
  const usedKeys = new Set<string>()

  // Add grouped keys
  for (const [groupName, keys] of Object.entries(groups)) {
    const filteredKeys = keys.filter(key =>
      visibleKeys.value.includes(key) && !usedKeys.has(key)
    )
    if (filteredKeys.length > 0) {
      result[groupName] = filteredKeys
      filteredKeys.forEach(k => usedKeys.add(k))
    }
  }

  // Add ungrouped keys
  const ungroupedKeys = visibleKeys.value.filter(key => !usedKeys.has(key))
  if (ungroupedKeys.length > 0) {
    result._ungrouped = ungroupedKeys
  }

  return result
})

// Get label for a key
function getLabel(key: string): string {
  const schema = componentProps.value.schema?.[key]
  if (schema?.label) return schema.label

  const labels = componentProps.value.labels
  if (labels?.[key]) return labels[key]

  // Fallback: capitalize and add spaces
  return key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
}

// Get type for a key
function getType(key: string): string {
  const schema = componentProps.value.schema?.[key]
  if (schema?.type) return schema.type

  const inputTypes = componentProps.value.inputTypes
  if (inputTypes?.[key]) return inputTypes[key]

  // Infer from value
  const val = objectValue.value[key]
  if (typeof val === 'boolean') return 'boolean'
  if (typeof val === 'number') return 'number'

  return 'text'
}

// Check if key is readonly
function isReadonly(key: string): boolean {
  return componentProps.value.readonlyKeys?.includes(key) || false
}

// Format value for display
function formatValue(key: string): string {
  const val = objectValue.value[key]
  if (val === null || val === undefined) return '—'
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}

const hasGroups = computed(() => {
  const groups = componentProps.value.groups
  return groups && Object.keys(groups).length > 0
})

const isEmpty = computed(() => visibleKeys.value.length === 0)
</script>

<template>
  <div>
    <!-- Empty state -->
    <span v-if="isEmpty" class="text-muted-foreground/50 text-xs">—</span>

    <!-- Grouped layout -->
    <div v-else-if="hasGroups" class="space-y-4">
      <template v-for="(keys, groupName) in groupedKeys" :key="groupName">
        <div v-if="keys.length > 0" class="space-y-2">
          <!-- Group header (skip for _ungrouped) -->
          <h4
            v-if="groupName !== '_ungrouped'"
            class="text-xs font-medium text-muted-foreground uppercase tracking-wide"
          >
            {{ groupName }}
          </h4>

          <!-- Key-value pairs -->
          <div class="grid gap-2">
            <div
              v-for="key in keys"
              :key="key"
              class="flex items-start gap-3 py-1.5 px-2 rounded-md bg-secondary/30"
            >
              <span class="text-xs font-medium text-muted-foreground min-w-[120px] shrink-0">
                {{ getLabel(key) }}
                <span v-if="isReadonly(key)" class="text-muted-foreground/50 ml-1">(readonly)</span>
              </span>

              <!-- Boolean value -->
              <template v-if="getType(key) === 'boolean'">
                <Badge
                  variant="outline"
                  :class="[
                    'gap-1 text-xs font-medium rounded-md border',
                    objectValue[key]
                      ? 'bg-chart-2/10 text-chart-2 border-chart-2/30'
                      : 'bg-destructive/10 text-destructive border-destructive/30'
                  ]"
                >
                  <Check v-if="objectValue[key]" class="h-3 w-3" />
                  <X v-else class="h-3 w-3" />
                  <span>{{ objectValue[key] ? 'Sí' : 'No' }}</span>
                </Badge>
              </template>

              <!-- Other values -->
              <span v-else class="text-sm text-foreground">
                {{ formatValue(key) }}
              </span>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Flat layout (no groups) -->
    <div v-else class="grid gap-2">
      <div
        v-for="key in visibleKeys"
        :key="key"
        class="flex items-start gap-3 py-1.5 px-2 rounded-md bg-secondary/30"
      >
        <span class="text-xs font-medium text-muted-foreground min-w-[120px] shrink-0">
          {{ getLabel(key) }}
          <span v-if="isReadonly(key)" class="text-muted-foreground/50 ml-1">(readonly)</span>
        </span>

        <!-- Boolean value -->
        <template v-if="getType(key) === 'boolean'">
          <Badge
            variant="outline"
            :class="[
              'gap-1 text-xs font-medium rounded-md border',
              objectValue[key]
                ? 'bg-chart-2/10 text-chart-2 border-chart-2/30'
                : 'bg-destructive/10 text-destructive border-destructive/30'
            ]"
          >
            <Check v-if="objectValue[key]" class="h-3 w-3" />
            <X v-else class="h-3 w-3" />
            <span>{{ objectValue[key] ? 'Sí' : 'No' }}</span>
          </Badge>
        </template>

        <!-- Other values -->
        <span v-else class="text-sm text-foreground">
          {{ formatValue(key) }}
        </span>
      </div>
    </div>
  </div>
</template>
