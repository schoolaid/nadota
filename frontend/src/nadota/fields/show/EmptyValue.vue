<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Minus, CircleSlash, FileQuestion } from 'lucide-vue-next'

interface Props {
  /**
   * Variante visual del valor vacío
   * - dash: Muestra un guión (default)
   * - text: Muestra texto descriptivo
   * - icon: Muestra un icono
   * - subtle: Muy sutil, casi invisible
   */
  variant?: 'dash' | 'text' | 'icon' | 'subtle'

  /**
   * Texto personalizado para mostrar (solo aplica con variant="text")
   */
  text?: string

  /**
   * Tamaño del componente
   */
  size?: 'xs' | 'sm' | 'md'

  /**
   * Si el valor está vacío porque no aplica (vs simplemente no tiene dato)
   */
  notApplicable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'dash',
  size: 'sm',
  notApplicable: false
})

const { t } = useI18n()

/**
 * Texto a mostrar según la variante
 */
const displayText = computed(() => {
  if (props.text) return props.text
  if (props.notApplicable) return t('nadota.notApplicable', 'N/A')
  return t('nadota.noValue', 'Sin valor')
})

/**
 * Clases de tamaño
 */
const sizeClasses = computed(() => {
  const sizes = {
    xs: 'text-[10px]',
    sm: 'text-xs',
    md: 'text-sm'
  }
  return sizes[props.size]
})

/**
 * Clases del icono según tamaño
 */
const iconSizeClasses = computed(() => {
  const sizes = {
    xs: 'h-3 w-3',
    sm: 'h-3.5 w-3.5',
    md: 'h-4 w-4'
  }
  return sizes[props.size]
})

/**
 * Icono a mostrar
 */
const IconComponent = computed(() => {
  if (props.notApplicable) return CircleSlash
  return props.variant === 'icon' ? FileQuestion : Minus
})
</script>

<template>
  <!-- Variante dash (default) - Solo guión -->
  <span
    v-if="variant === 'dash'"
    class="text-muted-foreground/40 select-none"
    :class="sizeClasses"
    aria-label="Sin valor"
  >
    —
  </span>

  <!-- Variante text - Texto descriptivo -->
  <span
    v-else-if="variant === 'text'"
    class="text-muted-foreground/50 italic select-none"
    :class="sizeClasses"
  >
    {{ displayText }}
  </span>

  <!-- Variante icon - Icono con tooltip implícito -->
  <span
    v-else-if="variant === 'icon'"
    class="inline-flex items-center gap-1 text-muted-foreground/40"
    :class="sizeClasses"
    :title="displayText"
  >
    <component :is="IconComponent" :class="iconSizeClasses" />
  </span>

  <!-- Variante subtle - Muy sutil -->
  <span
    v-else-if="variant === 'subtle'"
    class="text-muted-foreground/25 select-none"
    :class="sizeClasses"
  >
    ·
  </span>
</template>
