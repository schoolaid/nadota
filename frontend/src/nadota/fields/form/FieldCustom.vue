<script setup lang="ts">
import { ref, watch, shallowRef, computed, type Component } from 'vue'
import { resolveCustomComponent } from '@/modules/nadota/registry/customComponents'
import { customComponentProps } from '../customComponentProps'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'
import type { FieldConfig } from '../../types/FieldConfig'
import { Loader2 } from 'lucide-vue-next'

interface Props {
  field: FieldConfig
  modelValue?: unknown
  disabled?: boolean
  placeholder?: string
  resourceName?: string
  resourceId?: string | number
  formValues?: Record<string, unknown>
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: unknown]
  blur: []
  focus: []
}>()

const { t } = useI18n()

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.field.value ?? null
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

/**
 * Componente personalizado cargado dinámicamente
 */
const customComponent = shallowRef<Component | null>(null)
const isLoading = ref(false)
const loadError = ref<string | null>(null)

/**
 * Normaliza la ruta del componente
 * Convierte alias @/ a /src/
 */
function normalizePath(path: string): string {
  // Convertir alias @/ a /src/
  if (path.startsWith('@/')) {
    return path.replace('@/', '/src/')
  }
  // Si no empieza con /, agregar /src/
  if (!path.startsWith('/')) {
    return `/src/${path}`
  }
  return path
}

/**
 * Obtiene la ruta del componente desde props
 */
function getComponentPath(): string | null {
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined

  // Prioridad 1: isCustomField + componentPath (nueva API)
  if (componentProps?.isCustomField && componentProps?.componentPath) {
    return normalizePath(componentProps.componentPath as string)
  }

  // Prioridad 2: props.componentPath (legacy)
  if (componentProps?.componentPath) {
    return normalizePath(componentProps.componentPath as string)
  }

  // Prioridad 3: field.component (si es una ruta)
  if (props.field.component && (props.field.component.startsWith('/') || props.field.component.startsWith('@/'))) {
    return normalizePath(props.field.component)
  }

  return null
}

/**
 * Cargar componente cuando cambia el field
 */
// Token de generación: si el path cambia de nuevo mientras un loader() previo
// sigue en vuelo, esa carga vieja puede resolver DESPUÉS de la nueva y pisar
// customComponent con el componente equivocado (mismo bug ya visto en
// ResourceIndexWrapper/ResourceShowWrapper). Solo se aplica el resultado si
// el token sigue siendo el más reciente al momento de resolver.
let loadToken = 0

watch(
  () => [props.field.componentProps, props.field.component],
  async () => {
    const token = ++loadToken
    const componentPath = getComponentPath()

    if (!componentPath) {
      customComponent.value = null
      loadError.value = null
      isLoading.value = false
      return
    }

    isLoading.value = true
    loadError.value = null

    try {
      // Normalizar la ruta (agregar .vue si no tiene extensión)
      let normalizedPath = componentPath
      if (!normalizedPath.endsWith('.vue')) {
        normalizedPath = `${normalizedPath}.vue`
      }

      // Buscar en el mapa de piezas custom de la app (createNadota({ components }))
      const loader = await resolveCustomComponent(normalizedPath, 'field')

      if (loader) {
        const module = await loader() as { default: Component }
        if (token !== loadToken) return
        customComponent.value = module.default
      } else {
        if (token !== loadToken) return
        console.error(`[FieldCustom] Component not found: ${normalizedPath}`)
        loadError.value = `Component not found: ${normalizedPath}`
        customComponent.value = null
      }
    } catch (error) {
      if (token !== loadToken) return
      console.error(`[FieldCustom] Failed to load component: ${componentPath}`, error)
      loadError.value = `Failed to load: ${componentPath}`
      customComponent.value = null
    } finally {
      if (token === loadToken) {
        isLoading.value = false
      }
    }
  },
  { immediate: true }
)

/**
 * Props para pasar al componente custom
 */
function getCustomComponentProps(): Record<string, unknown> {
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined

  return {
    modelValue: value.value,
    field: props.field,
    disabled: isDisabled.value,
    placeholder: props.placeholder,
    resourceName: props.resourceName,
    resourceId: props.resourceId,
    formValues: props.formValues,
    // Las props del field menos lo del motor (position, data/componentData…): ver customComponentProps
    ...customComponentProps(componentProps),
  }
}

/**
 * Handler para actualizar el valor
 * Filtra valores que vienen de componentes internos (event bubbling)
 */
function handleUpdate(newValue: unknown) {
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined

  // Si es un campo de relación (tiene relationName), esperamos array u objeto
  // Ignorar strings, números, y Files que vienen de inputs internos
  if (componentProps?.relationName) {
    // Para campos tipo "guests", "internals" esperamos arrays
    if (typeof newValue === 'string' || typeof newValue === 'number') {
      return
    }
    if (newValue instanceof File || newValue instanceof Blob) {
      return
    }
  }

  value.value = newValue
}
</script>

<template>
  <div class="w-full">
    <!-- Loading state -->
    <div v-if="isLoading" class="flex items-center gap-2 text-muted-foreground text-sm py-2">
      <Loader2 class="h-4 w-4 animate-spin" />
      <span>{{ t('nadota.loadingComponent') }}</span>
    </div>

    <!-- Error state: la ruta va a la consola, no a la pantalla del usuario -->
    <div v-else-if="loadError" class="text-destructive text-sm py-2 px-3 bg-destructive/10 rounded-md">
      {{ t('nadota.fieldFailedToLoad') }}
    </div>

    <!-- Custom component -->
    <component
      v-else-if="customComponent"
      :is="customComponent"
      v-bind="getCustomComponentProps()"
      @update:model-value="handleUpdate"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />

    <!-- No component configured - fallback -->
    <div v-else class="p-3 border border-dashed rounded-md text-sm text-muted-foreground">
      <p>{{ t('nadota.nadotaCustomField') }}: {{ field.key }}</p>
      <p v-if="field.componentProps?.customComponent">
        {{ t('nadota.nadotaComponent') }}: {{ field.componentProps.customComponent }}
      </p>
      <slot :value="value" :field="field" :disabled="isDisabled" />
    </div>
  </div>
</template>
