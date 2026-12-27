<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Editor } from '@tiptap/vue-3'
import { Input } from '@/modules/nadota/ui/components/input'
import { Button } from '@/modules/nadota/ui/components/button'
import { Label } from '@/modules/nadota/ui/components/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/modules/nadota/ui/components/dialog'
import { Image, Loader2, Upload } from 'lucide-vue-next'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { showRefusal } from '@/modules/nadota/utils/noticeOptions'
import {
  uploadImage,
  uploadImageFromUrl,
  validateImage,
} from './imageUpload'

interface Props {
  editor: Editor
  imageUploadFolder?: string
  imageUploadContext?: string
}

const props = withDefaults(defineProps<Props>(), {
  imageUploadFolder: 'notes',
})

const emit = defineEmits<{ 'dialog-closed': [] }>()

const toast = useNotify()
const { t } = useI18n()

// Link dialog
const showLinkDialog = ref(false)
const linkUrl = ref('')

const openLinkDialog = () => {
  const previousUrl = props.editor.getAttributes('link').href
  linkUrl.value = previousUrl || ''
  showLinkDialog.value = true
}

const setLink = () => {
  if (linkUrl.value) {
    props.editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: linkUrl.value })
      .run()
  }
  showLinkDialog.value = false
  linkUrl.value = ''
  emit('dialog-closed')
}

// Image dialog
const showImageDialog = ref(false)
const imageUrl = ref('')
const imageFile = ref<File | null>(null)
const isUploading = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const isDraggingImage = ref(false)

const openImageDialog = () => {
  showImageDialog.value = true
}

const closeImageDialog = () => {
  showImageDialog.value = false
  imageUrl.value = ''
  imageFile.value = null
  if (fileInputRef.value) fileInputRef.value.value = ''
  emit('dialog-closed')
}

const handleFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    const validation = validateImage(file)
    if (!validation.valid) {
      toast.error(validation.error || t('nadotaUi.invalidFile'))
      return
    }
    imageFile.value = file
    imageUrl.value = ''
  }
}

const triggerFileInput = () => { fileInputRef.value?.click() }

const handleImageDragEnter = (event: DragEvent) => {
  event.preventDefault()
  event.stopPropagation()
  if (!isUploading.value) isDraggingImage.value = true
}

const handleImageDragOver = (event: DragEvent) => {
  event.preventDefault()
  event.stopPropagation()
  if (!isUploading.value) isDraggingImage.value = true
}

const handleImageDragLeave = (event: DragEvent) => {
  event.preventDefault()
  event.stopPropagation()
  isDraggingImage.value = false
}

const handleImageDrop = (event: DragEvent) => {
  event.preventDefault()
  event.stopPropagation()
  isDraggingImage.value = false
  if (isUploading.value) return
  const files = event.dataTransfer?.files
  if (!files?.length) return
  const file = files[0]
  const validation = validateImage(file)
  if (!validation.valid) {
    toast.error(validation.error || t('nadotaUi.invalidFile'))
    return
  }
  imageFile.value = file
  imageUrl.value = ''
}

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

const addImage = async () => {
  if (imageFile.value) {
    isUploading.value = true
    try {
      const response = await uploadImage(imageFile.value, { folder: props.imageUploadFolder, context: props.imageUploadContext })
      if (response.success && response.data.url) {
        props.editor.chain().focus().setImage({ src: response.data.url }).run()
        toast.success(t('nadotaUi.imageUploadedSuccessfully'))
      } else {
        showRefusal(response.message || t('nadotaUi.errorUploadingImage'))
      }
    } catch (error: any) {
      const message = error.response?.data?.message || t('nadotaUi.errorUploadingImage')
      showRefusal(message)
    } finally {
      isUploading.value = false
      closeImageDialog()
    }
    return
  }

  if (imageUrl.value) {
    isUploading.value = true
    try {
      const response = await uploadImageFromUrl(imageUrl.value, { context: props.imageUploadContext })
      if (response.success && response.data.url) {
        props.editor.chain().focus().setImage({ src: response.data.url }).run()
        toast.success(t('nadotaUi.imageUploadedSuccessfully'))
      } else {
        showRefusal(response.message || t('nadotaUi.errorUploadingImage'))
      }
    } catch (error: any) {
      const message = error.response?.data?.message || t('nadotaUi.errorUploadingImageFromUrl')
      showRefusal(message)
    } finally {
      isUploading.value = false
      closeImageDialog()
    }
  }
}

defineExpose({ openLinkDialog, openImageDialog })
</script>

<template>
  <!-- Link Dialog -->
  <Dialog v-model:open="showLinkDialog" @update:open="(val) => { if (!val) { linkUrl = ''; emit('dialog-closed') } }">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ $t('nadotaUi.insertLink') }}</DialogTitle>
      </DialogHeader>
      <div class="space-y-4">
        <Input
          v-model="linkUrl"
          :placeholder="$t('nadotaUi.exampleUrl')"
          @keydown.enter="setLink"
        />
      </div>
      <DialogFooter>
        <Button variant="outline" @click="showLinkDialog = false">{{ $t('nadotaUi.cancel') }}</Button>
        <Button @click="setLink">{{ $t('nadotaUi.insertAction') }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <!-- Image Dialog -->
  <Dialog v-model:open="showImageDialog" @update:open="(val) => !val && closeImageDialog()">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ $t('nadotaUi.insertImage') }}</DialogTitle>
      </DialogHeader>
      <div class="space-y-4">
        <!-- File Upload -->
        <div class="space-y-2">
          <Label>{{ $t('nadotaUi.uploadImage') }}</Label>
          <input
            ref="fileInputRef"
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
            class="hidden"
            @change="handleFileSelect"
          />
          <div
            @click="triggerFileInput"
            @dragenter="handleImageDragEnter"
            @dragover="handleImageDragOver"
            @dragleave="handleImageDragLeave"
            @drop="handleImageDrop"
            class="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors"
            :class="[
              isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-primary',
              isDraggingImage ? 'border-primary bg-primary/5' : 'border-input',
            ]"
          >
            <Upload class="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p class="text-sm text-muted-foreground">
              {{ isDraggingImage ? $t('nadotaUi.dropFilesHere') : $t('nadotaUi.clickToSelectFiles') }}
            </p>
            <p class="text-xs text-muted-foreground mt-1">JPG, PNG, GIF, WebP ({{ $t('nadotaUi.maxFileSize') }})</p>
          </div>

          <!-- Selected file preview -->
          <div v-if="imageFile" class="grid grid-cols-[auto_1fr_auto] items-center gap-3 p-3 bg-muted rounded-lg">
            <Image class="h-8 w-8 text-muted-foreground" />
            <div class="min-w-0">
              <p class="text-sm font-medium break-all line-clamp-1">{{ imageFile.name }}</p>
              <p class="text-xs text-muted-foreground">{{ formatFileSize(imageFile.size) }}</p>
            </div>
            <Button variant="ghost" size="sm" @click="imageFile = null">{{ $t('nadotaUi.removeAction') }}</Button>
          </div>
        </div>

        <!-- Divider -->
        <div class="relative">
          <div class="absolute inset-0 flex items-center"><span class="w-full border-t" /></div>
          <div class="relative flex justify-center text-xs uppercase">
            <span class="bg-background px-2 text-muted-foreground">{{ $t('nadotaUi.or') }}</span>
          </div>
        </div>

        <!-- URL Input -->
        <div class="space-y-2">
          <Label>{{ $t('nadotaUi.imageUrl') }}</Label>
          <Input
            v-model="imageUrl"
            :placeholder="$t('nadotaUi.exampleImageUrl')"
            :disabled="!!imageFile"
            @keydown.enter="addImage"
          />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" @click="closeImageDialog" :disabled="isUploading">{{ $t('nadotaUi.cancel') }}</Button>
        <Button @click="addImage" :disabled="isUploading || (!imageFile && !imageUrl)">
          <Loader2 v-if="isUploading" class="h-4 w-4 mr-2 animate-spin" />
          {{ isUploading ? $t('nadotaUi.uploading') : $t('nadotaUi.insertAction') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
