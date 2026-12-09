<script setup lang="ts">
import type { SwitchRootEmits, SwitchRootProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { computed } from "vue"
import { reactiveOmit } from "@vueuse/core"
import {
  SwitchRoot,
  SwitchThumb,
  useForwardPropsEmits,
} from "reka-ui"
import { useI18n } from "vue-i18n"
import { cn } from "@/modules/nadota/utils/cn"
import { switchLabels } from "./labels"

const props = withDefaults(
  defineProps<SwitchRootProps & { class?: HTMLAttributes["class"]; size?: "default" | "sm" }>(),
  { size: "default" },
)

const emits = defineEmits<SwitchRootEmits>()

const delegatedProps = reactiveOmit(props, "class", "size")

const forwarded = useForwardPropsEmits(delegatedProps, emits)

const { locale } = useI18n({ useScope: "global" })
const labels = computed(() => switchLabels(locale.value))
</script>

<template>
  <SwitchRoot
    v-slot="slotProps"
    data-slot="switch"
    :data-size="size"
    v-bind="forwarded"
    :class="cn(
      'group/switch peer relative inline-flex shrink-0 items-center rounded-md p-[3px] outline-none transition-colors data-[state=checked]:bg-primary data-[state=unchecked]:bg-muted data-[state=unchecked]:shadow-[inset_0_0_0_1px_var(--control-border)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
      size === 'sm' ? 'h-5 w-9' : 'h-6 w-11',
      props.class,
    )"
  >
    <template v-if="size === 'default'">
      <span
        aria-hidden="true"
        class="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 font-mono text-[8.5px] font-semibold tracking-[0.04em] text-faint select-none group-data-[state=checked]/switch:hidden"
      >{{ labels.off }}</span>
      <span
        aria-hidden="true"
        class="pointer-events-none absolute top-1/2 left-[7px] hidden -translate-y-1/2 font-mono text-[8.5px] font-semibold tracking-[0.04em] text-primary-foreground/85 select-none group-data-[state=checked]/switch:inline"
      >{{ labels.on }}</span>
    </template>
    <SwitchThumb
      data-slot="switch-thumb"
      :class="cn(
        'pointer-events-none relative block rounded-[3px] bg-background shadow-[0_1px_2px_rgb(11_18_32/0.25)] transition-transform data-[state=unchecked]:translate-x-0 dark:data-[state=unchecked]:bg-muted-foreground',
        size === 'sm' ? 'size-3.5 data-[state=checked]:translate-x-4' : 'size-[18px] data-[state=checked]:translate-x-5',
      )"
    >
      <slot name="thumb" v-bind="slotProps" />
    </SwitchThumb>
  </SwitchRoot>
</template>
