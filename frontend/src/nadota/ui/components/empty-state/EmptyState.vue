<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { computed, onMounted, onUpdated, ref } from 'vue'
import { cn } from '@/modules/nadota/utils/cn'
import { toneClasses } from '@/modules/nadota/ui/components/custom/tone'

const props = withDefaults(
  defineProps<{
    icon?: Component
    title?: string
    description?: string
    padding?: 'sm' | 'md' | 'lg'
    /** Sin él lo decide el ícono: azul, o gris si avisa de un error, de que no hubo resultados o de falta de permiso. */
    tone?: 'neutral' | 'brand' | 'success'
    class?: HTMLAttributes['class']
  }>(),
  { padding: 'md' },
)

const tileClasses = {
  neutral: 'bg-muted text-muted-foreground',
  brand: toneClasses.primary.tile,
  success: toneClasses.success.tile,
}

// Por la clase del dibujo y no por el componente: cada panel puede traer su propia copia de lucide.
const GRAY_ICONS = ['triangle-alert', 'circle-alert', 'search-x', 'shield-off', 'shield-alert', 'lock']

const tile = ref<HTMLElement | null>(null)
const isGrayIcon = ref(false)

const readIcon = () => {
  const classes = tile.value?.querySelector('svg')?.classList
  isGrayIcon.value = GRAY_ICONS.some(name => classes?.contains(`lucide-${name}`))
}

onMounted(readIcon)
onUpdated(readIcon)

const shownTone = computed(() => props.tone ?? (isGrayIcon.value ? 'neutral' : 'brand'))

const paddingClass = computed(() => {
  if (props.padding === 'sm') return 'p-6'
  if (props.padding === 'lg') return 'p-12'
  return 'p-8'
})
</script>

<template>
  <div :class="cn('flex items-center justify-center', paddingClass, props.class)">
    <div class="flex flex-col items-center text-center">
      <div
        v-if="icon"
        ref="tile"
        :data-tone="shownTone"
        class="mb-3 flex h-11 w-11 items-center justify-center rounded-full"
        :class="tileClasses[shownTone]"
      >
        <component :is="icon" class="h-5 w-5" :class="{ 'brand-duo': shownTone === 'brand' }" />
      </div>
      <p v-if="title || $slots.title" class="text-sm font-medium text-foreground">
        <slot name="title">{{ title }}</slot>
      </p>
      <p v-if="description || $slots.description" class="mt-1 max-w-sm text-xs text-muted-foreground">
        <slot name="description">{{ description }}</slot>
      </p>
      <div v-if="$slots.default" class="mt-3">
        <slot />
      </div>
    </div>
  </div>
</template>
