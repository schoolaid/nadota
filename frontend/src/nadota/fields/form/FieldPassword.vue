<script setup lang="ts">
import { computed, ref } from 'vue'
import { useVModel } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { Input } from '@/modules/nadota/ui/input'
import { Eye, EyeOff, Lock } from 'lucide-vue-next'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al <input>, no al div (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: string | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  blur: []
  focus: []
}>()

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.field.value as string ?? ''
})

const { t } = useI18n()

// El Input no acepta null: el valor vacío se pinta como ''
const inputValue = computed({
  get: () => value.value ?? '',
  set: (val: string | number) => { value.value = String(val) },
})

const showPassword = ref(false)

const placeholderText = computed(() => {
  return props.placeholder || props.field.placeholder || '••••••••'
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const inputType = computed(() => showPassword.value ? 'text' : 'password')

const togglePassword = () => {
  showPassword.value = !showPassword.value
}
</script>

<template>
  <div class="relative group" v-bind="rootAttrs">
    <Lock class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50 pointer-events-none transition-colors group-focus-within:text-primary/70" />
    <!-- new-password: el navegador no rellena la contraseña guardada del que está usando el panel (al
         editar un usuario, guardar le cambiaría la clave a la del admin) y ofrece generar una -->
    <Input
      v-bind="controlAttrs"
      v-model="inputValue"
      autocomplete="new-password"
      :type="inputType"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      :required="field.required"
      class="pl-9 pr-10"
      :class="field.className"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />
    <button
      type="button"
      class="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground/60 hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:pointer-events-none"
      :disabled="isDisabled"
      :aria-label="t('nadota.showPassword')"
      :aria-pressed="showPassword"
      @click="togglePassword"
    >
      <Eye v-if="!showPassword" class="h-4 w-4" />
      <EyeOff v-else class="h-4 w-4" />
    </button>
  </div>
</template>
