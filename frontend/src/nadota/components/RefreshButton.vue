<script setup lang="ts">
import { Button } from '@/modules/nadota/ui/button'
import { RefreshCw } from 'lucide-vue-next'

interface Props {
  /**
   * Si está actualizando (muestra animación de spin)
   */
  loading?: boolean

  /**
   * Tamaño del botón
   * @default 'sm'
   */
  size?: 'default' | 'sm' | 'lg' | 'icon'

  /**
   * Variante del botón
   * @default 'ghost'
   */
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'

  /**
   * Texto del botón (opcional)
   */
  text?: string

  /**
   * Si el botón está deshabilitado
   */
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  size: 'sm',
  variant: 'ghost',
  disabled: false,
})

const emit = defineEmits<{
  click: []
}>()

const handleClick = () => {
  if (!props.loading && !props.disabled) {
    emit('click')
  }
}
</script>

<template>
  <Button
    :variant="variant"
    :size="size"
    :disabled="disabled || loading"
    @click="handleClick"
    class="flex items-center gap-2"
  >
    <RefreshCw :class="['h-4 w-4', loading && 'animate-spin']" />
    <span v-if="text" class="text-xs hidden sm:inline">{{ text }}</span>
  </Button>
</template>
