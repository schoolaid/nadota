<script setup lang="ts">
import SaidFace from './SaidFace.vue'
import { isOpening } from './opening'
import './loading-state.css'

/**
 * La espera de una pantalla entera: la carita y qué se está abriendo. No aparece si la carga dura
 * menos que `delay`; si la app se está abriendo sale de una vez, para que la carita no se corte.
 */
const props = withDefaults(defineProps<{ text: string; square?: boolean; delay?: number }>(), {
  square: true,
  delay: 300,
})

const wait = `${isOpening() ? 0 : props.delay}ms`
</script>

<template>
  <div
    class="brand-loading"
    :class="{ 'brand-loading--page': square }"
    :style="{ '--brand-wait': wait }"
    role="status"
  >
    <div v-if="square" class="brand-loading__square"><SaidFace /></div>
    <SaidFace v-else />
    <span class="brand-loading__text">{{ text }}</span>
  </div>
</template>
