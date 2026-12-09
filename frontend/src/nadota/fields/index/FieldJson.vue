<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Braces } from 'lucide-vue-next'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/modules/nadota/ui/tooltip'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

/**
 * Datos parseados
 */
const parsedData = computed(() => {
  if (value.value === null || value.value === undefined) {
    return null
  }

  try {
    return typeof value.value === 'string' ? JSON.parse(value.value) : value.value
  } catch {
    return null
  }
})

/**
 * Información compacta para mostrar en la celda
 */
const compactInfo = computed(() => {
  if (!parsedData.value) return null

  if (Array.isArray(parsedData.value)) {
    return `[${parsedData.value.length}]`
  }

  if (typeof parsedData.value === 'object') {
    const keys = Object.keys(parsedData.value)
    return `{${keys.length}}`
  }

  return String(parsedData.value)
})

/**
 * JSON formateado para el tooltip
 */
const formattedJson = computed(() => {
  if (!parsedData.value) return null

  try {
    return JSON.stringify(parsedData.value, null, 2)
  } catch {
    return String(value.value)
  }
})

/**
 * Preview corto del contenido (sin llaves externas, el icono ya las indica)
 */
const preview = computed(() => {
  if (!parsedData.value) return null

  if (Array.isArray(parsedData.value)) {
    const len = parsedData.value.length
    if (len === 0) return 'empty'
    return `${len} item${len > 1 ? 's' : ''}`
  }

  if (typeof parsedData.value === 'object') {
    const keys = Object.keys(parsedData.value)
    if (keys.length === 0) return 'empty'
    // Mostrar valores en lugar de keys para mejor contexto
    const entries = Object.entries(parsedData.value).slice(0, 2)
    const preview = entries.map(([k, v]) => {
      const val = typeof v === 'string' ? v : typeof v === 'object' ? '...' : String(v)
      return val.length > 15 ? val.slice(0, 15) + '...' : val
    }).join(', ')
    return keys.length > 2 ? `${preview}, ...` : preview
  }

  return String(parsedData.value).slice(0, 30)
})
</script>

<template>
  <div>
    <TooltipProvider v-if="parsedData">
      <Tooltip>
        <TooltipTrigger as-child>
          <div class="inline-flex items-center gap-1.5 px-1.5 py-0.5 bg-secondary/40 border border-border/30 rounded text-xs font-mono cursor-default max-w-[150px]">
            <Braces class="h-3 w-3 text-muted-foreground shrink-0" />
            <span class="truncate text-foreground/80">{{ preview }}</span>
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="start" class="max-w-sm p-0">
          <pre class="p-2 text-xs font-mono max-h-48 overflow-auto"><code>{{ formattedJson }}</code></pre>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
