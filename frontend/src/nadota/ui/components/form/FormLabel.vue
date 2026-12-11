<script lang="ts" setup>
import type { LabelProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { cn } from "@/modules/nadota/utils/cn"
import { Label } from '@/modules/nadota/ui/components/label'
import { useFormField } from "./useFormField"

const props = defineProps<LabelProps & { class?: HTMLAttributes["class"] }>()

// El `id` deja que un control que no es un input (un grupo de filas, un editor contenteditable) se
// nombre con `aria-labelledby="<id del control>-label"`: `for` solo asocia elementos etiquetables.
const { error, formItemId } = useFormField()
</script>

<template>
  <Label
    data-slot="form-label"
    :data-error="!!error"
    :class="cn(
      'data-[error=true]:text-destructive-ink',
      props.class,
    )"
    :id="`${formItemId}-label`"
    :for="formItemId"
  >
    <slot />
  </Label>
</template>
