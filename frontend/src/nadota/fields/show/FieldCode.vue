<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Copy, Check } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'
import { ref } from 'vue'
import { codeValue } from '../codeValue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)
const copied = ref(false)

// Un objeto o lista (Code sobre una columna JSON) como JSON, no «[object Object]»: ver codeValue
const displayValue = computed(() => codeValue(value.value))

async function copyToClipboard() {
  if (!displayValue.value) return

  try {
    await navigator.clipboard.writeText(displayValue.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch (error) {
    console.error('Failed to copy:', error)
  }
}
</script>

<template>
  <div class="w-full min-w-0">
    <div v-if="displayValue" class="relative group">
      <pre class="w-full p-3 bg-secondary/30 border border-border/30 rounded-md overflow-x-auto text-xs font-mono max-h-64 text-foreground"><code>{{ displayValue }}</code></pre>
      <Button
        variant="ghost"
        size="sm"
        class="absolute top-2 right-2 h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary/10 hover:text-primary"
        @click="copyToClipboard"
      >
        <Check v-if="copied" class="h-3.5 w-3.5 text-chart-2" />
        <Copy v-else class="h-3.5 w-3.5" />
      </Button>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
