<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Download, ExternalLink, ImageOff, File, FileText, ImageIcon } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/modules/nadota/ui/popover'

const props = defineProps<BaseFieldProps>()
const { t } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

// Check if this should be displayed as an image
const isImage = computed(() => {
  return props.field.props?.isImage === true || value.value?.isImage === true
})

// Check if file exists
const hasFile = computed(() => {
  if (!value.value) return false
  return value.value.path || value.value.url || typeof value.value === 'string'
})

// Get file path
const filePath = computed(() => {
  if (!hasFile.value) return null
  if (typeof value.value === 'string') return value.value
  return value.value.path
})

// Get file/image URL
const fileUrl = computed(() => {
  if (value.value?.url) {
    return value.value.url
  }
  if (value.value?.downloadUrl) {
    return value.value.downloadUrl
  }

  if (typeof value.value === 'string') {
    return value.value
  }

  if (!filePath.value) return null

  if (filePath.value.startsWith('http')) {
    return filePath.value
  }

  return `/storage/${filePath.value}`
})

// Get thumbnail URL for images
const thumbnailUrl = computed(() => {
  if (!isImage.value || !hasFile.value) return null

  const thumbnails = value.value?.thumbnails
  if (thumbnails && thumbnails.small) {
    return thumbnails.small.url || `/storage/${thumbnails.small.path}`
  }

  if (value.value?.url) {
    return value.value.url
  }

  return fileUrl.value
})

// Get file name from path
const fileName = computed(() => {
  if (value.value?.name) {
    const name = value.value.name
    const cleanName = name.split('?')[0]
    return cleanName
  }

  if (!filePath.value) return 'nadotaFile'
  const path = typeof filePath.value === 'string' ? filePath.value : ''
  const parts = path.split('/')
  const fullName = parts[parts.length - 1]
  return fullName.split('?')[0] || 'nadotaFile'
})

// Get alt text for images
// La etiqueta llega como clave: traducida para el alt (antes un lector de pantalla leía la clave)
const altText = computed(() => {
  return value.value?.alt || t(props.field.label)
})

// Image loading state
const imageError = ref(false)

// Get file extension
const fileExtension = computed(() => {
  if (!fileName.value) return null
  const parts = fileName.value.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : null
})

// Get appropriate icon
const FileIconComponent = computed(() => {
  if (isImage.value) {
    return ImageIcon
  }

  const ext = fileExtension.value
  const documentExtensions = ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt']

  if (ext && documentExtensions.includes(ext)) {
    return FileText
  }

  return File
})

const formattedSize = computed(() => {
  const size = value.value?.size
  if (!size) return null

  const bytes = size
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
})

/**
 * Descarga el archivo
 */
function downloadFile() {
  if (!fileUrl.value) return

  const link = document.createElement('a')
  link.href = fileUrl.value
  link.download = fileName.value || 'download'
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
</script>

<template>
  <div class="min-w-0 w-full">
    <!-- Display as image with preview and download -->
    <div v-if="hasFile && isImage && !imageError" class="flex items-center gap-2">
      <Popover>
        <PopoverTrigger>
          <div class="relative h-16 w-16 rounded-md border border-border/30 bg-secondary/20 overflow-hidden shrink-0 cursor-pointer group">
            <img
              :src="thumbnailUrl"
              :alt="altText"
              @error="imageError = true"
              class="h-full w-full object-cover"
              loading="lazy"
            />
            <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <ExternalLink class="h-4 w-4 text-white" />
            </div>
          </div>
        </PopoverTrigger>
        <PopoverContent class="w-auto p-0 border-border/30" align="start">
          <img
            :src="fileUrl"
            :alt="altText"
            class="max-w-md max-h-96 rounded-md"
          />
        </PopoverContent>
      </Popover>
      <div class="flex flex-col gap-0.5 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          as="a"
          :href="fileUrl"
          target="_blank"
          class="h-7 w-7 p-0 hover:bg-primary/10 hover:text-primary"
        >
          <ExternalLink class="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          class="h-7 w-7 p-0 hover:bg-primary/10 hover:text-primary"
          @click="downloadFile"
        >
          <Download class="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>

    <!-- Image failed to load - show as regular file -->
    <div v-else-if="hasFile && isImage && imageError" class="flex items-center gap-3 p-3 bg-secondary/20 border border-border/30 rounded-md overflow-hidden">
      <div class="h-16 w-16 rounded-md border border-border/30 bg-secondary/20 flex items-center justify-center shrink-0">
        <ImageOff class="h-6 w-6 text-muted-foreground/50" />
      </div>
      <div class="flex-1 min-w-0 overflow-hidden">
        <p class="font-medium text-foreground truncate text-sm" :title="fileName?.startsWith('nadota') ? $t(fileName) : fileName">{{ fileName?.startsWith('nadota') ? $t(fileName) : fileName }}</p>
        <p class="text-xs text-muted-foreground/70">{{ $t('nadota.imageUnavailable') }}</p>
      </div>
      <div class="flex items-center gap-0.5 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          as="a"
          :href="fileUrl"
          target="_blank"
          class="h-7 w-7 p-0 hover:bg-primary/10 hover:text-primary"
        >
          <ExternalLink class="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          class="h-7 w-7 p-0 hover:bg-primary/10 hover:text-primary"
          @click="downloadFile"
        >
          <Download class="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>

    <!-- Display as regular file (non-image) -->
    <div v-else-if="hasFile" class="flex items-center gap-3 p-3 bg-secondary/20 border border-border/30 rounded-md overflow-hidden">
      <div class="shrink-0">
        <component :is="FileIconComponent" class="h-7 w-7 text-muted-foreground" />
      </div>
      <div class="flex-1 min-w-0 overflow-hidden">
        <p class="font-medium text-foreground truncate text-sm" :title="fileName?.startsWith('nadota') ? $t(fileName) : fileName">{{ fileName?.startsWith('nadota') ? $t(fileName) : fileName }}</p>
        <p v-if="formattedSize" class="text-xs text-muted-foreground/70">
          {{ formattedSize }}
        </p>
        <p v-else-if="fileExtension" class="text-xs text-muted-foreground/70">
          {{ fileExtension.toUpperCase() }}
        </p>
      </div>
      <div class="flex items-center gap-0.5 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          as="a"
          :href="fileUrl"
          target="_blank"
          class="h-7 w-7 p-0 hover:bg-primary/10 hover:text-primary"
        >
          <ExternalLink class="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          class="h-7 w-7 p-0 hover:bg-primary/10 hover:text-primary"
          @click="downloadFile"
        >
          <Download class="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>

    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
