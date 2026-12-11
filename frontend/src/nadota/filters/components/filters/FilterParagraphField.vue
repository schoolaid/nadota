<script setup lang="ts">
import { cn } from '@/modules/nadota/utils/cn'

interface Props {
  /** Texto del párrafo */
  text: string
  /** Tamaño del texto */
  size?: 'xs' | 'sm' | 'md'
  /** Color del texto */
  variant?: 'default' | 'muted' | 'primary' | 'warning' | 'error'
  /** Alineación del texto */
  align?: 'left' | 'center' | 'right'
  /** Si agregar margen inferior */
  withMargin?: boolean
  /** Altura de línea */
  leading?: 'tight' | 'normal' | 'relaxed'
  /** Clase CSS adicional */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 'sm',
  variant: 'muted',
  align: 'left',
  withMargin: true,
  leading: 'normal'
})

const sizeClasses: Record<string, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base'
}

const variantClasses: Record<string, string> = {
  default: 'text-foreground',
  muted: 'text-muted-foreground',
  primary: 'text-primary',
  warning: 'text-warning-ink',
  error: 'text-destructive'
}

const alignClasses: Record<string, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right'
}

const leadingClasses: Record<string, string> = {
  tight: 'leading-tight',
  normal: 'leading-normal',
  relaxed: 'leading-relaxed'
}
</script>

<template>
  <p
    :class="cn(
      sizeClasses[size],
      variantClasses[variant],
      alignClasses[align],
      leadingClasses[leading],
      withMargin && 'mb-3',
      props.class
    )"
  >
    {{ text }}
  </p>
</template>
