<script setup lang="ts">
import { Button } from '@/modules/nadota/ui/button'
import { CheckCircle2, X } from 'lucide-vue-next'

interface Props {
  showApply?: boolean
  showClear?: boolean
  applyText?: string
  clearText?: string
}

withDefaults(defineProps<Props>(), {
  showApply: true,
  showClear: true,
  // Claves del motor (nadota/locales): `common.*` es de la app y otra app puede no tenerlas.
  applyText: 'nadota.common.apply',
  clearText: 'nadota.common.clear'
})

defineEmits<{
  'apply': []
  'clear': []
}>()
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <!-- Apply Filters Button -->
    <Button
      v-if="showApply"
      size="sm"
      class="h-8 text-xs"
      @click="$emit('apply')"
    >
      <CheckCircle2 class="h-3.5 w-3.5 mr-1.5" />
      {{ $t(applyText) }}
    </Button>

    <!-- Clear All Filters -->
    <Button
      v-if="showClear"
      variant="ghost"
      size="sm"
      class="h-8 text-xs"
      @click="$emit('clear')"
    >
      <X class="h-3.5 w-3.5 mr-1.5" />
      {{ $t(clearText) }}
    </Button>
  </div>
</template>
