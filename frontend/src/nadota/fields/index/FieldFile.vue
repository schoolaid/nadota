<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '@/modules/nadota'
import { Badge } from '@/modules/nadota/ui/badge'
import { Button } from '@/modules/nadota/ui/button'
import { FileText, File, ImageIcon, ImageOff, Download, ExternalLink } from 'lucide-vue-next'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/modules/nadota/ui/popover'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

// Check if this should be displayed as an image
const isImage = computed(() => {
  return props.field.props?.isImage === true || value.value?.isImage === true
})

// Check if file exists
const hasFile = computed(() => {
  return value.value && value.value.path
})

// Get file path
const filePath = computed(() => {
  if (!hasFile.value) return null
  return value.value.path
})

// Get file/image URL
const fileUrl = computed(() => {
  // First check if we have a direct URL or downloadUrl in the value
  if (value.value?.url) {
    return value.value.url
  }
  if (value.value?.downloadUrl) {
    return value.value.downloadUrl
  }

  if (!filePath.value) return null

  // Already an absolute URL (like S3 signed URL)
  if (filePath.value.startsWith('http')) {
    return filePath.value
  }

  // Otherwise construct URL from storage path
  return `/storage/${filePath.value}`
})

// Get thumbnail URL for images
const thumbnailUrl = computed(() => {
  if (!isImage.value || !hasFile.value) return null

  // Check for thumbnails
  const thumbnails = value.value?.thumbnails
  if (thumbnails && thumbnails.small) {
    return thumbnails.small.url || `/storage/${thumbnails.small.path}`
  }

  // Use the URL from value if available
  if (value.value?.url) {
    return value.value.url
  }

  return fileUrl.value
})

// Get file name from path
const fileName = computed(() => {
  // First check if we have a name in the value
  if (value.value?.name) {
    // Clean the name from query parameters if it's an S3 URL
    const name = value.value.name
    const cleanName = name.split('?')[0]
    return cleanName
  }

  if (!hasFile.value) return null
  const path = value.value.path
  const parts = path.split('/')
  const fullName = parts[parts.length - 1]
  // Clean from query parameters
  return fullName.split('?')[0]
})

// Get alt text for images
const altText = computed(() => {
  return value.value?.alt || props.field.label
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
const FileIcon = computed(() => {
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
  <div class="w-full">
    <!-- Display as image with preview and download -->
    <div v-if="hasFile && isImage && !imageError" class="flex items-center gap-1.5">
      <Popover>
        <PopoverTrigger>
          <div class="relative h-8 w-8 rounded-sm border border-border/30 bg-secondary/20 overflow-hidden shrink-0 cursor-pointer group">
            <img
              :src="thumbnailUrl"
              :alt="altText"
              @error="imageError = true"
              class="h-full w-full object-cover"
              loading="lazy"
            />
            <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <ExternalLink class="h-3 w-3 text-white" />
            </div>
          </div>
        </PopoverTrigger>
        <PopoverContent class="w-auto p-0 border-border/30" align="start">
          <img
            :src="fileUrl"
            :alt="altText"
            class="max-w-sm rounded-md"
          />
        </PopoverContent>
      </Popover>
      <Button
        variant="ghost"
        size="icon"
        class="h-6 w-6 flex-shrink-0 text-primary hover:text-primary hover:bg-primary/10"
        :title="$t('nadota.common.download')"
        @click="downloadFile"
      >
        <Download class="h-3 w-3" />
      </Button>
    </div>

    <!-- Image failed to load - show simple icon -->
    <div v-else-if="hasFile && isImage && imageError" class="flex items-center justify-center">
      <div class="h-8 w-8 rounded-sm border border-border/30 bg-secondary/20 flex items-center justify-center" :title="$t('nadota.imageUnavailable')">
        <ImageOff class="h-4 w-4 text-muted-foreground/50" />
      </div>
    </div>

    <!-- Display as regular file (non-image) -->
    <div v-else-if="hasFile && !isImage" class="flex items-center gap-1.5">
      <component :is="FileIcon" class="h-3.5 w-3.5 text-primary/60 flex-shrink-0" />
      <span class="text-sm truncate max-w-[120px] text-foreground" :title="fileName">
        {{ fileName }}
      </span>
      <Badge v-if="fileExtension" variant="outline" class="text-[10px] px-1 py-0 rounded-sm border-border/30 bg-secondary/30 flex-shrink-0">
        {{ fileExtension.toUpperCase() }}
      </Badge>
      <Button
        variant="ghost"
        size="icon"
        class="h-6 w-6 flex-shrink-0 text-primary hover:text-primary hover:bg-primary/10"
        :title="$t('nadota.common.download')"
        @click="downloadFile"
      >
        <Download class="h-3 w-3" />
      </Button>
    </div>

    <span v-else class="text-muted-foreground/50">—</span>
  </div>
</template>
