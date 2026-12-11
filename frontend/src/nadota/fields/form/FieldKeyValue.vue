<script setup lang="ts">
import { ref, computed, watch, useAttrs } from 'vue'
import { useVModel } from '@vueuse/core'
import { Input } from '@/modules/nadota/ui/input'
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import { Label } from '@/modules/nadota/ui/label'
import { Button } from '@/modules/nadota/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/modules/nadota/ui/select'
import type { FieldConfig } from '../../types/FieldConfig'

// KeyValue-3: el campo es un grupo de filas; la etiqueta del form lo nombra por `aria-labelledby`
// (FormLabel lleva `id="<id del control>-label"`), porque `<label for>` no asocia un div.
const attrs = useAttrs()
const labelledBy = computed(() => (typeof attrs.id === 'string' ? `${attrs.id}-label` : undefined))

interface KeyValueSchema {
  label?: string
  type?: 'input' | 'text' | 'select' | 'boolean' | 'number' | 'date' | 'datetime' | 'time'
  options?: string[]
  default?: unknown
  readonly?: boolean
}

interface KeyValueProps {
  schema?: Record<string, KeyValueSchema> | unknown[]
  labels?: Record<string, string> | unknown[]
  inputTypes?: Record<string, string> | unknown[]
  keyOptions?: Record<string, string[]> | unknown[]
  groups?: Record<string, string[]> | unknown[]
  hiddenKeys?: string[]
  readonlyKeys?: string[]
  showLabels?: boolean
  allowNewKeys?: boolean
  defaults?: Record<string, unknown> | unknown[]
  asTable?: boolean
}

interface Props {
  field: FieldConfig
  modelValue?: Record<string, unknown> | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({}),
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: Record<string, unknown>]
  blur: []
  focus: []
}>()

// PHP serializes empty objects as [] — normalize to {}
function normalizeToObject<T>(val: unknown): Record<string, T> {
  if (!val || Array.isArray(val)) return {}
  return val as Record<string, T>
}

const getInitialValue = (): Record<string, unknown> => {
  if (props.modelValue && typeof props.modelValue === 'object' && Object.keys(props.modelValue).length > 0) {
    return props.modelValue
  }
  if (props.field.value && typeof props.field.value === 'object' && !Array.isArray(props.field.value)) {
    return { ...(props.field.value as Record<string, unknown>) }
  }
  return {}
}

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: getInitialValue()
})

watch(
  () => props.field.value,
  (newValue) => {
    if (newValue && typeof newValue === 'object' && !Array.isArray(newValue)) {
      if (!modelValue.value || Object.keys(modelValue.value).length === 0) {
        modelValue.value = { ...newValue as Record<string, unknown> }
      }
    }
  },
  { immediate: true }
)

const componentProps = computed<KeyValueProps>(() => {
  return (props.field.componentProps || {}) as KeyValueProps
})

const schema = computed(() => normalizeToObject<KeyValueSchema>(componentProps.value.schema))
const labels = computed(() => normalizeToObject<string>(componentProps.value.labels))
const inputTypes = computed(() => normalizeToObject<string>(componentProps.value.inputTypes))
const keyOptions = computed(() => normalizeToObject<string[]>(componentProps.value.keyOptions))
const defaults = computed(() => normalizeToObject<unknown>(componentProps.value.defaults))
const groups = computed(() => normalizeToObject<string[]>(componentProps.value.groups))

const allKeys = computed(() => {
  const schemaKeys = Object.keys(schema.value)
  const valueKeys = Object.keys(modelValue.value || {})
  const keys = new Set([...schemaKeys, ...valueKeys])
  const hidden = componentProps.value.hiddenKeys || []
  return Array.from(keys).filter(key => !hidden.includes(key))
})

const groupedKeys = computed(() => {
  if (!groups.value || Object.keys(groups.value).length === 0) {
    return { _ungrouped: allKeys.value }
  }

  const result: Record<string, string[]> = {}
  const usedKeys = new Set<string>()

  for (const [groupName, keys] of Object.entries(groups.value)) {
    const filteredKeys = keys.filter(key => allKeys.value.includes(key) && !usedKeys.has(key))
    if (filteredKeys.length > 0) {
      result[groupName] = filteredKeys
      filteredKeys.forEach(k => usedKeys.add(k))
    }
  }

  const ungroupedKeys = allKeys.value.filter(key => !usedKeys.has(key))
  if (ungroupedKeys.length > 0) {
    result._ungrouped = ungroupedKeys
  }

  return result
})

function getLabel(key: string): string {
  if (schema.value[key]?.label) return schema.value[key].label!
  if (labels.value[key]) return labels.value[key]
  return key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
}

function getType(key: string): string {
  if (schema.value[key]?.type) return schema.value[key].type!
  if (inputTypes.value[key]) return inputTypes.value[key]
  const val = modelValue.value?.[key]
  if (typeof val === 'boolean') return 'boolean'
  if (typeof val === 'number') return 'number'
  return 'input'
}

function getOptions(key: string): string[] {
  if (schema.value[key]?.options?.length) return schema.value[key].options!
  if (keyOptions.value[key]?.length) return keyOptions.value[key]
  return []
}

function isReadonly(key: string): boolean {
  if (props.disabled || props.field.disabled || props.field.readonly) return true
  if (schema.value[key]?.readonly) return true
  return componentProps.value.readonlyKeys?.includes(key) || false
}

function isSchemaKey(key: string): boolean {
  return key in schema.value
}

function getValue(key: string): unknown {
  return modelValue.value?.[key] ?? defaults.value[key] ?? ''
}

function updateValue(key: string, value: unknown) {
  modelValue.value = { ...modelValue.value, [key]: value }
}

function deleteKey(key: string) {
  const current = { ...modelValue.value }
  delete current[key]
  modelValue.value = current
}

function toggleBoolean(key: string, checked: boolean) {
  updateValue(key, checked)
}

// Add new key state
const newKeyName = ref('')
const newKeyValue = ref('')
const newKeyError = ref('')

function addKey() {
  const key = newKeyName.value.trim()
  if (!key) {
    newKeyError.value = 'Key name is required'
    return
  }
  if (key in (modelValue.value || {})) {
    newKeyError.value = 'Key already exists'
    return
  }
  updateValue(key, newKeyValue.value)
  newKeyName.value = ''
  newKeyValue.value = ''
  newKeyError.value = ''
}

const hasGroups = computed(() => Object.keys(groups.value).length > 0)

const isDisabled = computed(() => props.disabled || props.field.disabled || props.field.readonly)

// allowNewKeys:false solo restringe agregar keys fuera del schema (cuando hay schema).
// Con schema vacío no hay otra forma de usar el campo → siempre permitir si no está disabled.
const canAddKeys = computed(() => {
  if (isDisabled.value) return false
  if (componentProps.value.allowNewKeys === true) return true
  // allowNewKeys:false solo bloquea keys fuera del schema cuando hay schema definido.
  // Sin schema no hay otra forma de usar el campo.
  return Object.keys(schema.value).length === 0
})
</script>

<template>
  <div role="group" :aria-labelledby="labelledBy">
    <!-- Grouped layout -->
    <template v-if="hasGroups">
      <template v-for="(keys, groupName) in groupedKeys" :key="groupName">
        <div v-if="keys.length > 0" class="space-y-3">
          <h4
            v-if="groupName !== '_ungrouped'"
            class="text-sm font-medium text-foreground border-b pb-2"
          >
            {{ groupName }}
          </h4>
          <div class="grid gap-4 sm:grid-cols-2">
            <div v-for="key in keys" :key="key" class="space-y-1.5">
              <div class="flex items-center justify-between">
                <Label :for="`kv-${key}`" class="text-sm font-medium">
                  {{ getLabel(key) }}
                  <span v-if="isReadonly(key)" class="text-muted-foreground text-xs ml-1">(readonly)</span>
                </Label>
                <Button
                  v-if="!isReadonly(key) && (!isSchemaKey(key) || canAddKeys)"
                  variant="ghost"
                  size="sm"
                  class="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                  type="button"
                  @click="deleteKey(key)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M18 6 6 18M6 6l12 12"/>
                  </svg>
                </Button>
              </div>

              <div v-if="getType(key) === 'boolean'" class="flex items-center gap-2 h-10">
                <Checkbox
                  :id="`kv-${key}`"
                  :model-value="Boolean(getValue(key))"
                  :disabled="isReadonly(key)"
                  @update:model-value="(checked) => toggleBoolean(key, Boolean(checked))"
                />
                <span class="text-sm text-muted-foreground">{{ getValue(key) ? 'Sí' : 'No' }}</span>
              </div>

              <Select
                v-else-if="getType(key) === 'select' && getOptions(key).length > 0"
                :model-value="String(getValue(key))"
                :disabled="isReadonly(key)"
                @update:model-value="(val) => updateValue(key, val)"
              >
                <SelectTrigger :id="`kv-${key}`">
                  <SelectValue :placeholder="`Select ${getLabel(key)}`" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="option in getOptions(key)" :key="option" :value="option">
                    {{ option }}
                  </SelectItem>
                </SelectContent>
              </Select>

              <Input
                v-else-if="getType(key) === 'number'"
                :id="`kv-${key}`"
                type="number"
                :model-value="getValue(key) as number"
                :disabled="isReadonly(key)"
                @update:model-value="(val) => updateValue(key, val)"
                @blur="emit('blur')"
                @focus="emit('focus')"
              />

              <Input
                v-else-if="getType(key) === 'date'"
                :id="`kv-${key}`"
                type="date"
                :model-value="getValue(key) as string"
                :disabled="isReadonly(key)"
                @update:model-value="(val) => updateValue(key, val)"
                @blur="emit('blur')"
                @focus="emit('focus')"
              />

              <Input
                v-else-if="getType(key) === 'datetime' || getType(key) === 'datetime-local'"
                :id="`kv-${key}`"
                type="datetime-local"
                :model-value="getValue(key) as string"
                :disabled="isReadonly(key)"
                @update:model-value="(val) => updateValue(key, val)"
                @blur="emit('blur')"
                @focus="emit('focus')"
              />

              <Input
                v-else-if="getType(key) === 'time'"
                :id="`kv-${key}`"
                type="time"
                :model-value="getValue(key) as string"
                :disabled="isReadonly(key)"
                @update:model-value="(val) => updateValue(key, val)"
                @blur="emit('blur')"
                @focus="emit('focus')"
              />

              <Input
                v-else
                :id="`kv-${key}`"
                type="text"
                :model-value="String(getValue(key) ?? '')"
                :disabled="isReadonly(key)"
                @update:model-value="(val) => updateValue(key, val)"
                @blur="emit('blur')"
                @focus="emit('focus')"
              />
            </div>
          </div>
        </div>
      </template>
    </template>

    <!-- Flat layout -->
    <div v-else class="grid gap-4 sm:grid-cols-2">
      <div v-for="key in allKeys" :key="key" class="space-y-1.5">
        <div class="flex items-center justify-between">
          <Label :for="`kv-${key}`" class="text-sm font-medium">
            {{ getLabel(key) }}
            <span v-if="isReadonly(key)" class="text-muted-foreground text-xs ml-1">(readonly)</span>
          </Label>
          <Button
            v-if="!isReadonly(key) && (!isSchemaKey(key) || canAddKeys)"
            variant="ghost"
            size="sm"
            class="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
            type="button"
            @click="deleteKey(key)"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18M6 6l12 12"/>
            </svg>
          </Button>
        </div>

        <div v-if="getType(key) === 'boolean'" class="flex items-center gap-2 h-10">
          <Checkbox
            :id="`kv-${key}`"
            :model-value="Boolean(getValue(key))"
            :disabled="isReadonly(key)"
            @update:model-value="(checked) => toggleBoolean(key, Boolean(checked))"
          />
          <span class="text-sm text-muted-foreground">{{ getValue(key) ? 'Sí' : 'No' }}</span>
        </div>

        <Select
          v-else-if="getType(key) === 'select' && getOptions(key).length > 0"
          :model-value="String(getValue(key))"
          :disabled="isReadonly(key)"
          @update:model-value="(val) => updateValue(key, val)"
        >
          <SelectTrigger :id="`kv-${key}`">
            <SelectValue :placeholder="`Select ${getLabel(key)}`" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="option in getOptions(key)" :key="option" :value="option">
              {{ option }}
            </SelectItem>
          </SelectContent>
        </Select>

        <Input
          v-else-if="getType(key) === 'number'"
          :id="`kv-${key}`"
          type="number"
          :model-value="getValue(key) as number"
          :disabled="isReadonly(key)"
          @update:model-value="(val) => updateValue(key, val)"
          @blur="emit('blur')"
          @focus="emit('focus')"
        />

        <Input
          v-else-if="getType(key) === 'date'"
          :id="`kv-${key}`"
          type="date"
          :model-value="getValue(key) as string"
          :disabled="isReadonly(key)"
          @update:model-value="(val) => updateValue(key, val)"
          @blur="emit('blur')"
          @focus="emit('focus')"
        />

        <Input
          v-else-if="getType(key) === 'datetime' || getType(key) === 'datetime-local'"
          :id="`kv-${key}`"
          type="datetime-local"
          :model-value="getValue(key) as string"
          :disabled="isReadonly(key)"
          @update:model-value="(val) => updateValue(key, val)"
          @blur="emit('blur')"
          @focus="emit('focus')"
        />

        <Input
          v-else-if="getType(key) === 'time'"
          :id="`kv-${key}`"
          type="time"
          :model-value="getValue(key) as string"
          :disabled="isReadonly(key)"
          @update:model-value="(val) => updateValue(key, val)"
          @blur="emit('blur')"
          @focus="emit('focus')"
        />

        <Input
          v-else
          :id="`kv-${key}`"
          type="text"
          :model-value="String(getValue(key) ?? '')"
          :disabled="isReadonly(key)"
          @update:model-value="(val) => updateValue(key, val)"
          @blur="emit('blur')"
          @focus="emit('focus')"
        />
      </div>
    </div>

    <!-- Add new key row (allowNewKeys: true) -->
    <div v-if="canAddKeys && !isDisabled" class="border-t pt-4">
      <div class="flex gap-2 items-start">
        <div class="flex-1 space-y-1">
          <Input
            v-model="newKeyName"
            placeholder="Key"
            :class="newKeyError ? 'border-destructive' : ''"
            @keydown.enter.prevent="addKey"
          />
          <p v-if="newKeyError" class="text-xs text-destructive">{{ newKeyError }}</p>
        </div>
        <div class="flex-1">
          <Input
            v-model="newKeyValue"
            placeholder="Value"
            @keydown.enter.prevent="addKey"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="shrink-0"
          @click="addKey"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          Add
        </Button>
      </div>
    </div>
  </div>
</template>
