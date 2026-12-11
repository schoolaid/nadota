<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { Toggle } from '@/modules/nadota/ui/components/toggle'
import { Separator } from '@/modules/nadota/ui/components/separator'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link,
  Image,
  Undo,
  Redo,
} from 'lucide-vue-next'
import { editorFeatures, type EditorFeatures, type Level } from './editorFeatures'

interface Props {
  editor: Editor
  disabled?: boolean
  /** Botones a mostrar; sin esto, la barra completa. */
  features?: EditorFeatures
}

const props = defineProps<Props>()

const show = computed(() => props.features ?? editorFeatures())
const HEADING_ICONS = { 1: Heading1, 2: Heading2, 3: Heading3, 4: Heading4, 5: Heading5, 6: Heading6 } as const

const emit = defineEmits<{
  'open-link-dialog': []
  'open-image-dialog': []
}>()

// Reka-ui Toggle uses modelValue (not pressed) for controlled mode.
// We subscribe to editor transactions to keep the toolbar state in sync.
// RAF batching ensures at most one re-render per animation frame.
const updateCount = ref(0)
let rafId: number | null = null

const handleTransaction = () => {
  if (rafId !== null) cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    updateCount.value++
    rafId = null
  })
}

onMounted(() => { props.editor.on('transaction', handleTransaction) })
onUnmounted(() => {
  props.editor.off('transaction', handleTransaction)
  if (rafId !== null) cancelAnimationFrame(rafId)
})

// Expose so the parent can pause/resume transaction tracking while dialogs are open
const pauseTracking = () => {
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null }
  props.editor.off('transaction', handleTransaction)
}
const resumeTracking = () => {
  props.editor.on('transaction', handleTransaction)
  updateCount.value++ // sync state once after dialog closes
}
defineExpose({ pauseTracking, resumeTracking })

const editorState = computed(() => {
  void updateCount.value // reactive dependency
  const headings = {} as Record<Level, boolean>
  for (const level of show.value.headingLevels) headings[level] = props.editor.isActive('heading', { level })
  return {
    headings,
    isBold: props.editor.isActive('bold'),
    isItalic: props.editor.isActive('italic'),
    isUnderline: props.editor.isActive('underline'),
    isStrike: props.editor.isActive('strike'),
    isBulletList: props.editor.isActive('bulletList'),
    isOrderedList: props.editor.isActive('orderedList'),
    isAlignLeft: props.editor.isActive({ textAlign: 'left' }),
    isAlignCenter: props.editor.isActive({ textAlign: 'center' }),
    isAlignRight: props.editor.isActive({ textAlign: 'right' }),
    isBlockquote: props.editor.isActive('blockquote'),
    isCode: props.editor.isActive('code'),
    isLink: props.editor.isActive('link'),
    canUndo: props.editor.can().undo(),
    canRedo: props.editor.can().redo(),
  }
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-0.5 border-b border-input p-1">
    <!-- Undo/Redo. Cada grupo de abajo trae su separador delante: así no queda uno suelto cuando
         la lista de etiquetas apaga un grupo entero. -->
    <Toggle
      size="sm"
      :model-value="false"
      :disabled="disabled || !editorState.canUndo"
      @click="editor.chain().focus().undo().run()"
    >
      <Undo class="h-4 w-4" />
    </Toggle>
    <Toggle
      size="sm"
      :model-value="false"
      :disabled="disabled || !editorState.canRedo"
      @click="editor.chain().focus().redo().run()"
    >
      <Redo class="h-4 w-4" />
    </Toggle>

    <!-- Headings -->
    <template v-if="show.headingLevels.length > 0">
      <Separator orientation="vertical" class="mx-1 h-6" />
      <Toggle
        v-for="level in show.headingLevels"
        :key="level"
        size="sm"
        :model-value="editorState.headings[level]"
        :disabled="disabled"
        @click="editor.chain().focus().toggleHeading({ level }).run()"
      >
        <component :is="HEADING_ICONS[level]" class="h-4 w-4" />
      </Toggle>
    </template>

    <!-- Text formatting -->
    <template v-if="show.bold || show.italic || show.underline || show.strike">
      <Separator orientation="vertical" class="mx-1 h-6" />
      <Toggle
        v-if="show.bold"
        size="sm"
        :model-value="editorState.isBold"
        :disabled="disabled"
        @click="editor.chain().focus().toggleBold().run()"
      >
        <Bold class="h-4 w-4" />
      </Toggle>
      <Toggle
        v-if="show.italic"
        size="sm"
        :model-value="editorState.isItalic"
        :disabled="disabled"
        @click="editor.chain().focus().toggleItalic().run()"
      >
        <Italic class="h-4 w-4" />
      </Toggle>
      <Toggle
        v-if="show.underline"
        size="sm"
        :model-value="editorState.isUnderline"
        :disabled="disabled"
        @click="editor.chain().focus().toggleUnderline().run()"
      >
        <Underline class="h-4 w-4" />
      </Toggle>
      <Toggle
        v-if="show.strike"
        size="sm"
        :model-value="editorState.isStrike"
        :disabled="disabled"
        @click="editor.chain().focus().toggleStrike().run()"
      >
        <Strikethrough class="h-4 w-4" />
      </Toggle>
    </template>

    <!-- Lists -->
    <template v-if="show.bulletList || show.orderedList">
      <Separator orientation="vertical" class="mx-1 h-6" />
      <Toggle
        v-if="show.bulletList"
        size="sm"
        :model-value="editorState.isBulletList"
        :disabled="disabled"
        @click="editor.chain().focus().toggleBulletList().run()"
      >
        <List class="h-4 w-4" />
      </Toggle>
      <Toggle
        v-if="show.orderedList"
        size="sm"
        :model-value="editorState.isOrderedList"
        :disabled="disabled"
        @click="editor.chain().focus().toggleOrderedList().run()"
      >
        <ListOrdered class="h-4 w-4" />
      </Toggle>
    </template>

    <!-- Alignment -->
    <template v-if="show.align">
      <Separator orientation="vertical" class="mx-1 h-6" />
      <Toggle
        size="sm"
        :model-value="editorState.isAlignLeft"
        :disabled="disabled"
        @click="editor.chain().focus().setTextAlign('left').run()"
      >
        <AlignLeft class="h-4 w-4" />
      </Toggle>
      <Toggle
        size="sm"
        :model-value="editorState.isAlignCenter"
        :disabled="disabled"
        @click="editor.chain().focus().setTextAlign('center').run()"
      >
        <AlignCenter class="h-4 w-4" />
      </Toggle>
      <Toggle
        size="sm"
        :model-value="editorState.isAlignRight"
        :disabled="disabled"
        @click="editor.chain().focus().setTextAlign('right').run()"
      >
        <AlignRight class="h-4 w-4" />
      </Toggle>
    </template>

    <!-- Quote & Code -->
    <template v-if="show.blockquote || show.code">
      <Separator orientation="vertical" class="mx-1 h-6" />
      <Toggle
        v-if="show.blockquote"
        size="sm"
        :model-value="editorState.isBlockquote"
        :disabled="disabled"
        @click="editor.chain().focus().toggleBlockquote().run()"
      >
        <Quote class="h-4 w-4" />
      </Toggle>
      <Toggle
        v-if="show.code"
        size="sm"
        :model-value="editorState.isCode"
        :disabled="disabled"
        @click="editor.chain().focus().toggleCode().run()"
      >
        <Code class="h-4 w-4" />
      </Toggle>
    </template>

    <!-- Link & Image -->
    <template v-if="show.link || show.image">
      <Separator orientation="vertical" class="mx-1 h-6" />
      <Toggle
        v-if="show.link"
        size="sm"
        :model-value="editorState.isLink"
        :disabled="disabled"
        @click="emit('open-link-dialog')"
      >
        <Link class="h-4 w-4" />
      </Toggle>
      <Toggle
        v-if="show.image"
        size="sm"
        :model-value="false"
        :disabled="disabled"
        @click="emit('open-image-dialog')"
      >
        <Image class="h-4 w-4" />
      </Toggle>
    </template>
  </div>
</template>
