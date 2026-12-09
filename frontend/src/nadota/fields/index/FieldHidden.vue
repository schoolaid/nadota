<script setup lang="ts">
import type { BaseFieldProps } from '../../interfaces/FieldProps'

const props = defineProps<BaseFieldProps>()
</script>

<template>
  <!-- Campo oculto no renderiza nada en el index -->
  <div></div>
</template>
