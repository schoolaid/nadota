<script setup lang="ts">
/**
 * Componente para mostrar valores vacíos en campos de index (tablas)
 * Versión más compacta que la de show, optimizada para tablas
 */
interface Props {
  /**
   * Variante visual
   * - dash: Guión sutil (default)
   * - dot: Punto sutil
   * - text: Texto "—"
   */
  variant?: 'dash' | 'dot' | 'text'
}

withDefaults(defineProps<Props>(), {
  variant: 'dash'
})
</script>

<template>
  <span
    class="text-muted-foreground/40 select-none text-xs"
    aria-label="Sin valor"
  >
    <template v-if="variant === 'dash'">—</template>
    <template v-else-if="variant === 'dot'">·</template>
    <template v-else>—</template>
  </span>
</template>
