<script setup lang="ts">
import { cn } from '@/modules/nadota/utils/cn'

interface Props {
  /** Texto del título */
  text: string
  /** Tamaño del título */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  /** Peso de la fuente */
  weight?: 'normal' | 'medium' | 'semibold' | 'bold'
  /** Color del texto */
  variant?: 'default' | 'muted' | 'primary' | 'secondary'
  /** Si agregar margen inferior */
  withMargin?: boolean
  /** Clase CSS adicional */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 'sm',
  weight: 'semibold',
  variant: 'default',
  withMargin: true
})

const sizeClasses: Record<string, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
  xl: 'text-xl'
}

const weightClasses: Record<string, string> = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold'
}

const variantClasses: Record<string, string> = {
  default: 'text-foreground',
  muted: 'text-muted-foreground',
  primary: 'text-primary',
  secondary: 'text-secondary-foreground'
}
</script>

<template>
  <h4
    :class="cn(
      sizeClasses[size],
      weightClasses[weight],
      variantClasses[variant],
      withMargin && 'mb-2',
      props.class
    )"
  >
    {{ text }}
  </h4>
</template>
