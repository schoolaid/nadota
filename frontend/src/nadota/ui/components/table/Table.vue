<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/modules/nadota/utils/cn"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  /**
   * Clases para el contenedor con scroll (no para el `<table>`).
   *
   * Sirve para acotarle el alto (`max-h-…`): **es la única forma de que un
   * `<TableHeader class="sticky top-0">` realmente pegue**. Este div ya trae `overflow-auto`,
   * así que es el scrollport del que depende el `position: sticky` del `thead`; envolver la
   * tabla en otro div con `max-h` + `overflow-auto` por fuera no funciona — ahí scrollea el
   * de afuera mientras el sticky sigue anclado a este, que nunca se mueve, y la cabecera se
   * va con el contenido.
   */
  containerClass?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
    data-slot="table-container"
    :class="cn('relative w-full overflow-auto', props.containerClass)"
  >
    <table data-slot="table" :class="cn('w-full caption-bottom text-sm', props.class)">
      <slot />
    </table>
  </div>
</template>
