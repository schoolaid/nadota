<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/modules/nadota/utils/cn"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
    data-slot="card"
    :class="
      cn(
        'bg-card shadow-sm text-card-foreground flex flex-col gap-0 rounded-lg',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
