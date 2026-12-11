<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { CheckCircle2, XCircle } from 'lucide-vue-next'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const booleanValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  return Boolean(value.value)
})
</script>

<template>
  <!-- En la ficha se lee, no se escanea como en la tabla: ícono + «Sí»/«No». El «No» va en gris,
       no en rojo: casi nunca es un error. -->
  <div class="flex items-center">
    <span v-if="booleanValue" class="inline-flex items-center gap-1.5 text-sm text-foreground">
      <CheckCircle2 class="h-4 w-4 text-chart-2" />
      {{ $t('nadota.common.yes') }}
    </span>
    <span v-else-if="booleanValue === false" class="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      <XCircle class="h-4 w-4 text-muted-foreground/60" />
      {{ $t('nadota.common.no') }}
    </span>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
