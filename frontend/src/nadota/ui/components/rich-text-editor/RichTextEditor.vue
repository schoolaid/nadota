<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import ImageResize from 'tiptap-extension-resize-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import RichTextEditorToolbar from './RichTextEditorToolbar.vue'
import RichTextEditorDialogs from './RichTextEditorDialogs.vue'
import { editorFeatures } from './editorFeatures'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { uploadImage, validateImage } from './imageUpload'

interface Props {
  modelValue?: string
  placeholder?: string
  disabled?: boolean
  minHeight?: string
  imageUploadFolder?: string
  imageUploadContext?: string
  /**
   * Etiquetas que el backend conserva al guardar (p. ej. `RichTextHtml::ALLOWED_TAGS` o el
   * `allowedTags()` del campo RichText de Nadota). Con ellas el editor solo ofrece lo que va a
   * sobrevivir: sin imágenes, alineación ni código si la lista no los trae. Sin lista, el editor
   * completo de siempre.
   */
  allowedTags?: string[] | null
  /** Id del elemento que nombra al editor (`aria-labelledby` del contenteditable). */
  labelledBy?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  disabled: false,
  minHeight: '200px',
  imageUploadFolder: 'notes',
  allowedTags: null,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const { t } = useI18n()

const toast = useNotify()

// Marca las actualizaciones que se originan en el propio editor. El padre
// (vee-validate) re-emite modelValue en cada pulsación (componente controlado);
// sin esta guarda el watch de abajo llamaría a setContent sobre ese eco,
// reconstruyendo todo el documento → resetea el cursor y borra las imágenes.
let isInternalUpdate = false

// Handles image paste/drop: uploads the file using the same service as the dialog
const handleImageFile = (file: File, insertFn: (url: string) => void) => {
  const validation = validateImage(file)
  if (!validation.valid) {
    toast.error(validation.error || t('nadotaUi.invalidFile'))
    return
  }

  toast.promise(
    uploadImage(file, { folder: props.imageUploadFolder, context: props.imageUploadContext }).then((response) => {
      if (!response.success || !response.data?.url) {
        throw new Error(response.message || t('nadotaUi.errorUploadingImage'))
      }
      insertFn(response.data.url)
      return response
    }),
    {
      loading: t('nadotaUi.uploadingImage'),
      success: t('nadotaUi.imageUploadedSuccessfully'),
      error: (err: any) => err?.response?.data?.message || err?.message || t('nadotaUi.errorUploadingImage'),
    },
  )
}

// Las extensiones se arman una sola vez: cambiar `allowedTags` después de montar no las rehace.
const features = editorFeatures(props.allowedTags)

const editor = useEditor({
  content: props.modelValue,
  editable: !props.disabled,
  extensions: [
    StarterKit.configure(
      features.restricted
        ? {
            heading: features.headingLevels.length > 0 ? { levels: features.headingLevels } : false,
            bold: features.bold ? undefined : false,
            italic: features.italic ? undefined : false,
            strike: features.strike ? undefined : false,
            code: features.code ? undefined : false,
            codeBlock: features.code ? undefined : false,
            blockquote: features.blockquote ? undefined : false,
            bulletList: features.bulletList ? undefined : false,
            orderedList: features.orderedList ? undefined : false,
            horizontalRule: features.horizontalRule ? undefined : false,
            // Los de StarterKit van apagados: Link y Underline se agregan abajo, solo si la lista los trae.
            link: false,
            underline: false,
          }
        : { heading: { levels: features.headingLevels } },
    ),
    ...(features.image ? [ImageResize.configure({ allowBase64: true })] : []),
    ...(features.link
      ? [
          Link.configure({
            openOnClick: false,
            HTMLAttributes: {
              class: 'text-primary underline',
            },
          }),
        ]
      : []),
    Placeholder.configure({
      placeholder: props.placeholder || t('nadotaUi.richTextEditorPlaceholder'),
    }),
    ...(features.underline ? [Underline] : []),
    ...(features.align
      ? [
          TextAlign.configure({
            types: ['heading', 'paragraph'],
          }),
        ]
      : []),
  ],
  onUpdate: ({ editor }) => {
    isInternalUpdate = true
    emit('update:modelValue', editor.getHTML())
  },
  editorProps: {
    // El contenteditable no se puede asociar con `<label for>`: se nombra con aria-labelledby
    attributes: {
      role: 'textbox',
      'aria-multiline': 'true',
      ...(props.labelledBy ? { 'aria-labelledby': props.labelledBy } : {}),
    },
    handlePaste(view, event) {
      if (!features.image) return false
      const items = Array.from(event.clipboardData?.items ?? [])
      const imageItem = items.find((item) => item.type.startsWith('image/'))
      if (!imageItem) return false

      event.preventDefault()
      const file = imageItem.getAsFile()
      if (!file) return false

      handleImageFile(file, (url) => {
        editor.value?.chain().focus().setImage({ src: url }).run()
      })
      return true
    },

    handleDrop(view, event, _slice, moved) {
      if (moved) return false // already handled internally (dragging existing node)
      if (!features.image) return false

      const items = Array.from(event.dataTransfer?.items ?? [])
      const imageItem = items.find((item) => item.type.startsWith('image/'))
      if (!imageItem) return false

      event.preventDefault()
      const file = imageItem.getAsFile()
      if (!file) return false

      const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })

      handleImageFile(file, (url) => {
        if (coords) {
          editor.value?.chain().focus().setTextSelection(coords.pos).setImage({ src: url }).run()
        } else {
          editor.value?.chain().focus().setImage({ src: url }).run()
        }
      })
      return true
    },
  },
})

// Watch for external content changes
watch(() => props.modelValue, (newValue) => {
  if (!editor.value) return

  // Ignorar el eco de nuestras propias ediciones: el padre devuelve el mismo
  // valor que acabamos de emitir. Reaplicarlo con setContent reconstruiría el
  // documento (cursor al inicio + nodos como imágenes perdidos).
  if (isInternalUpdate) {
    isInternalUpdate = false
    return
  }

  const incoming = newValue ?? ''
  if (incoming === editor.value.getHTML()) return

  // TipTap v3: setContent(content, { emitUpdate }). Pasar emitUpdate:false evita
  // un onUpdate reentrante. (En v2 la firma era setContent(content, emitUpdate).)
  editor.value.commands.setContent(incoming, { emitUpdate: false })
})

// Watch for disabled state changes
watch(() => props.disabled, (disabled) => {
  editor.value?.setEditable(!disabled)
})

onBeforeUnmount(() => {
  editor.value?.destroy()
})

// Refs to child components for cross-component communication
const toolbarRef = ref<InstanceType<typeof RichTextEditorToolbar> | null>(null)
const dialogsRef = ref<InstanceType<typeof RichTextEditorDialogs> | null>(null)

const handleOpenLinkDialog = () => {
  toolbarRef.value?.pauseTracking()
  dialogsRef.value?.openLinkDialog()
}

const handleOpenImageDialog = () => {
  toolbarRef.value?.pauseTracking()
  dialogsRef.value?.openImageDialog()
}

// Expose editor for parent component access
defineExpose({ editor })
</script>

<template>
  <div class="rich-text-editor rounded-md border border-input bg-background overflow-hidden">
    <!-- Toolbar — only buttons, no dialogs -->
    <RichTextEditorToolbar
      v-if="editor"
      ref="toolbarRef"
      :editor="editor"
      :disabled="disabled"
      :features="features"
      @open-link-dialog="handleOpenLinkDialog"
      @open-image-dialog="handleOpenImageDialog"
    />

    <!-- Editor Content -->
    <EditorContent
      :editor="editor"
      class="prose prose-sm max-w-none px-3 py-2 overflow-x-auto"
      :style="{ minHeight }"
    />

    <!-- Dialogs live here, isolated from toolbar re-renders -->
    <RichTextEditorDialogs
      v-if="editor"
      ref="dialogsRef"
      :editor="editor"
      :image-upload-folder="imageUploadFolder"
      :image-upload-context="imageUploadContext"
      @dialog-closed="toolbarRef?.resumeTracking()"
    />
  </div>
</template>

<style>
.rich-text-editor .ProseMirror {
  outline: none;
  min-height: v-bind(minHeight);
}

.rich-text-editor .ProseMirror p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  float: left;
  color: hsl(var(--muted-foreground));
  pointer-events: none;
  height: 0;
}

/* Image styles */
.rich-text-editor .ProseMirror img {
  max-width: 100%;
  height: auto;
  border-radius: 0.375rem;
  margin: 0.5rem 0;
  cursor: pointer;
  display: block;
}

.rich-text-editor .ProseMirror img.ProseMirror-selectednode {
  outline: 2px solid hsl(var(--primary));
  outline-offset: 2px;
}

/* Image resize wrapper - must be constrained */
.rich-text-editor .ProseMirror .image-resizer {
  display: inline-block;
  position: relative;
  max-width: 100%;
  line-height: 0;
}

.rich-text-editor .ProseMirror .image-resizer img {
  max-width: 100%;
  height: auto;
  display: block;
}

.rich-text-editor .ProseMirror .image-resizer .resize-trigger {
  position: absolute;
  right: -6px;
  bottom: -6px;
  width: 12px;
  height: 12px;
  background-color: hsl(var(--primary));
  border: 2px solid hsl(var(--background));
  border-radius: 2px;
  cursor: se-resize;
  opacity: 0;
  transition: opacity 0.2s;
  z-index: 10;
}

.rich-text-editor .ProseMirror .image-resizer:hover .resize-trigger,
.rich-text-editor .ProseMirror .image-resizer .resize-trigger.resizing {
  opacity: 1;
}

.rich-text-editor .ProseMirror ul {
  padding-left: 1.5rem;
  margin: 0.5rem 0;
  list-style-type: disc;
}

.rich-text-editor .ProseMirror ol {
  padding-left: 1.5rem;
  margin: 0.5rem 0;
  list-style-type: decimal;
}

.rich-text-editor .ProseMirror li {
  margin: 0.25rem 0;
}

.rich-text-editor .ProseMirror ul ul {
  list-style-type: circle;
}

.rich-text-editor .ProseMirror ul ul ul {
  list-style-type: square;
}

.rich-text-editor .ProseMirror h1 {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 1rem 0 0.5rem;
}

.rich-text-editor .ProseMirror h2 {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0.75rem 0 0.5rem;
}

.rich-text-editor .ProseMirror h3 {
  font-size: 1.125rem;
  font-weight: 600;
  margin: 0.5rem 0 0.25rem;
}

.rich-text-editor .ProseMirror h4 {
  font-size: 1rem;
  font-weight: 600;
  margin: 0.5rem 0 0.25rem;
}

.rich-text-editor .ProseMirror blockquote {
  border-left: 3px solid hsl(var(--border));
  padding-left: 1rem;
  margin: 0.5rem 0;
  color: hsl(var(--muted-foreground));
}

.rich-text-editor .ProseMirror code {
  background-color: hsl(var(--muted));
  padding: 0.125rem 0.25rem;
  border-radius: 0.25rem;
  font-size: 0.875rem;
}

.rich-text-editor .ProseMirror pre {
  background-color: hsl(var(--muted));
  padding: 0.75rem 1rem;
  border-radius: 0.375rem;
  overflow-x: auto;
}

.rich-text-editor .ProseMirror pre code {
  background: none;
  padding: 0;
}
</style>
