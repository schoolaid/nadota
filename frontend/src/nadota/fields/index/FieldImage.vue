<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { ImageOff, Download, ZoomIn } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/modules/nadota/ui/popover'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

// Estado para errores de carga de imagen
const imageError = ref(false)

const imageData = computed(() => {
  if (!value.value) {
    return null
  }

  // Si es un objeto con url
  if (typeof value.value === 'object' && (value.value as any).url) {
    const thumbnails = (value.value as any).thumbnails
    return {
      url: (value.value as any).url,
      alt: (value.value as any).alt || props.field.label,
      name: (value.value as any).name || 'image',
      thumbnailUrl: thumbnails?.small ? (thumbnails.small.url || `/storage/${thumbnails.small.path}`) : (value.value as any).url
    }
  }

  // Si es una URL directa
  if (typeof value.value === 'string') {
    // Extraer nombre del archivo de la URL
    const urlParts = value.value.split('/')
    const fileName = urlParts[urlParts.length - 1].split('?')[0]
    return {
      url: value.value,
      alt: props.field.label,
      name: fileName || 'image',
      thumbnailUrl: value.value
    }
  }

  return null
})

/**
 * Descarga la imagen
 */
function downloadImage() {
  if (!imageData.value?.url) return

  const link = document.createElement('a')
  link.href = imageData.value.url
  link.download = imageData.value.name || 'image'
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
</script>

<template>
  <div class="w-full">
    <!-- Imagen con preview expandido y descarga -->
    <div v-if="imageData && !imageError" class="flex items-center gap-1.5">
      <Popover>
        <PopoverTrigger>
          <div class="relative h-8 w-8 rounded-sm border border-border/30 bg-secondary/20 overflow-hidden shrink-0 cursor-pointer group">
            <img
              :src="imageData.thumbnailUrl"
              :alt="imageData.alt"
              @error="imageError = true"
              class="h-full w-full object-cover"
              loading="lazy"
            />
            <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <ZoomIn class="h-3 w-3 text-white" />
            </div>
          </div>
        </PopoverTrigger>
        <PopoverContent class="w-auto p-0 border-border/30" align="start">
          <img
            :src="imageData.url"
            :alt="imageData.alt"
            class="max-w-sm rounded-md"
          />
        </PopoverContent>
      </Popover>
      <Button
        variant="ghost"
        size="icon"
        class="h-6 w-6 flex-shrink-0 text-primary hover:text-primary hover:bg-primary/10"
        :title="$t('nadota.common.download')"
        @click="downloadImage"
      >
        <Download class="h-3 w-3" />
      </Button>
    </div>

    <!-- Imagen falló al cargar -->
    <div v-else-if="imageData && imageError" class="flex items-center justify-center">
      <div class="h-8 w-8 rounded-sm border border-border/30 bg-secondary/20 flex items-center justify-center" :title="$t('nadota.imageUnavailable')">
        <ImageOff class="h-4 w-4 text-muted-foreground/50" />
      </div>
    </div>

    <!-- Sin imagen -->
    <span v-else class="text-muted-foreground/50">—</span>
  </div>
</template>
