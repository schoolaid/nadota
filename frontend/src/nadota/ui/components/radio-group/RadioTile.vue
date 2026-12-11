<script setup lang="ts">
import type { RadioGroupItemProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { RadioGroupItem, useForwardProps } from "reka-ui"
import { cn } from "@/modules/nadota/utils/cn"

const props = defineProps<RadioGroupItemProps & { class?: HTMLAttributes["class"]; shortcut?: string }>()
const delegated = reactiveOmit(props, "class", "shortcut")
const forwarded = useForwardProps(delegated)
</script>

<template>
  <RadioGroupItem
    data-slot="radio-tile"
    v-bind="forwarded"
    :class="cn(
      'group/tile relative flex min-h-[84px] flex-col justify-between gap-2 rounded-lg border border-border-strong bg-background p-3 text-left text-muted-foreground outline-none transition-[border-color,box-shadow,color] hover:border-control-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[state=checked]:border-primary data-[state=checked]:text-primary-ink data-[state=checked]:shadow-[inset_0_0_0_1px_var(--primary),3px_3px_0_var(--brand-2)] disabled:cursor-not-allowed disabled:opacity-50',
      props.class,
    )"
  >
    <span
      v-if="shortcut"
      aria-hidden="true"
      class="absolute top-2 right-2 rounded-[3px] border border-border-strong px-1 font-mono text-[10px] text-faint group-data-[state=checked]/tile:border-primary group-data-[state=checked]/tile:bg-primary group-data-[state=checked]/tile:text-primary-foreground"
    >{{ shortcut }}</span>
    <span v-if="$slots.icon" class="[&_svg]:size-4"><slot name="icon" /></span>
    <span class="grid gap-0.5">
      <span class="text-[13px] font-semibold text-foreground"><slot /></span>
      <span v-if="$slots.description" class="font-mono text-[11px] text-faint"><slot name="description" /></span>
    </span>
  </RadioGroupItem>
</template>
