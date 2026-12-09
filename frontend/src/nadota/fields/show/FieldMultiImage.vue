<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { ZoomIn } from 'lucide-vue-next'
import { Dialog, DialogContent, DialogTrigger } from '@/modules/nadota/ui/dialog'
import EmptyValue from './EmptyValue.vue'
import { multiImageItems } from '../../utils/multiImageItems'

const props = defineProps<BaseFieldProps>()

const { t } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

const images = computed(() => multiImageItems(value.value, t(props.field.label)))
</script>

<template>
  <div class="min-w-0">
    <div v-if="images.length" class="flex flex-wrap gap-2">
      <Dialog v-for="(image, index) in images" :key="`${image.url}-${index}`">
        <DialogTrigger as-child>
          <button
            type="button"
            class="group relative h-20 w-20 cursor-pointer overflow-hidden rounded-md border border-border/30 bg-secondary/20"
            :aria-label="image.alt"
          >
            <img :src="image.url" :alt="image.alt" class="h-full w-full object-cover" loading="lazy" />
            <span
              class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100"
            >
              <ZoomIn class="h-5 w-5 text-white" />
            </span>
          </button>
        </DialogTrigger>
        <DialogContent class="max-w-3xl overflow-hidden border-border/30 p-0">
          <img :src="image.url" :alt="image.alt" class="h-auto w-full" />
        </DialogContent>
      </Dialog>
    </div>
    <EmptyValue v-else />
  </div>
</template>
