<script setup lang="ts">
import { computed, useId } from 'vue'
import { faceSvg } from './face.mjs'
import './face.css'

/** La carita de SchoolAid. Es un adorno: lo que está pasando lo dice el texto de al lado. */
const props = withDefaults(defineProps<{ size?: number; moving?: boolean }>(), {
  size: 62,
  moving: true,
})

const maskId = `brand-face-${useId()}`
const svg = computed(() => faceSvg({ id: maskId, size: props.size, moving: props.moving }))
</script>

<template>
  <span class="brand-face-box" v-html="svg" />
</template>
