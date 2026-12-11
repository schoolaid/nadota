<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import EmptyValue from './EmptyValue.vue'
import { multiImageItems } from '../../utils/multiImageItems'

/** Celda de lista: la primera miniatura y cuántas más hay; el popover las muestra todas. */
const props = defineProps<BaseFieldProps>()

const { t } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

const images = computed(() => multiImageItems(value.value, t(props.field.label)))
const first = computed(() => images.value[0] ?? null)
const rest = computed(() => images.value.length - 1)
</script>

<template>
  <div class="w-full">
    <Popover v-if="first">
      <PopoverTrigger class="flex items-center gap-1.5" :aria-label="first.alt">
        <span class="relative h-8 w-8 shrink-0 overflow-hidden rounded-sm border border-border/30 bg-secondary/20">
          <img :src="first.url" :alt="first.alt" class="h-full w-full object-cover" loading="lazy" />
        </span>
        <span v-if="rest > 0" class="text-xs tabular-nums text-muted-foreground">+{{ rest }}</span>
      </PopoverTrigger>
      <PopoverContent class="w-auto max-w-sm border-border/30 p-2" align="start">
        <div class="flex flex-wrap gap-2">
          <img
            v-for="(image, index) in images"
            :key="`${image.url}-${index}`"
            :src="image.url"
            :alt="image.alt"
            class="h-24 w-24 rounded-md object-cover"
            loading="lazy"
          />
        </div>
      </PopoverContent>
    </Popover>
    <EmptyValue v-else />
  </div>
</template>
