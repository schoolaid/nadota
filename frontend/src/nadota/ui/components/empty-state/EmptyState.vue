<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { cn } from '@/modules/nadota/utils/cn'
import { toneClasses } from '@/modules/nadota/ui/components/custom/tone'

const props = withDefaults(
  defineProps<{
    icon?: Component
    title?: string
    description?: string
    padding?: 'sm' | 'md' | 'lg'
    tone?: 'neutral' | 'success'
    class?: HTMLAttributes['class']
  }>(),
  { padding: 'md', tone: 'neutral' },
)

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
        class="mb-3 flex h-11 w-11 items-center justify-center rounded-full"
        :class="tone === 'success' ? toneClasses.success.tile : 'bg-muted text-muted-foreground'"
      >
        <component :is="icon" class="h-5 w-5" />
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
