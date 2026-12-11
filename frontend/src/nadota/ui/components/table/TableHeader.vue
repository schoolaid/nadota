<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/modules/nadota/utils/cn"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <thead
    data-slot="table-header"
    :class="cn('[&_tr]:border-b [&_tr]:border-border bg-muted/50', props.class)"
  >
    <slot />
  </thead>
</template>
