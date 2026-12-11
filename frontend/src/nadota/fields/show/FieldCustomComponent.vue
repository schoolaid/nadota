<script setup lang="ts">
import { ref, watch, shallowRef, type Component } from 'vue'
import { resolveCustomComponent } from '@/modules/nadota/registry/customComponents'
import { customComponentProps } from '../customComponentProps'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Loader2 } from 'lucide-vue-next'

interface Props extends BaseFieldProps {
  parentResource?: string
  parentId?: string | number
}

const props = defineProps<Props>()
const { t } = useI18n()

const value = useFieldValue(
  () => props.field,
  () => props.item,
)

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
  if (
    props.field.component &&
    (props.field.component.startsWith('/') || props.field.component.startsWith('@/'))
  ) {
    return normalizePath(props.field.component)
  }

  return null
}

// Token de generación, como en el FieldCustom del form: si el field cambia mientras carga el
// componente anterior, esa carga ya no pisa el estado.
let loadToken = 0

/**
 * Cargar componente cuando cambia el field
 */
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

      if (token !== loadToken) return

      if (loader) {
        const module = (await loader()) as { default: Component }
        if (token !== loadToken) return
        customComponent.value = module.default
      } else {
        console.error(`[FieldCustomComponent] Component not found: ${normalizedPath}`)
        loadError.value = `Component not found: ${normalizedPath}`
        customComponent.value = null
      }
    } catch (error) {
      if (token !== loadToken) return
      console.error(`[FieldCustomComponent] Failed to load component: ${componentPath}`, error)
      loadError.value = `Failed to load: ${componentPath}`
      customComponent.value = null
    } finally {
      if (token === loadToken) isLoading.value = false
    }
  },
  { immediate: true },
)

/**
 * Props adicionales para pasar al componente custom
 */
function getCustomComponentProps(): Record<string, unknown> {
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined

  return {
    item: props.item,
    resource: props.item,
    value: value.value,
    field: props.field,
    parentResource: props.parentResource,
    parentId: props.parentId,
    // Las props del field menos lo del motor (position, data/componentData…): ver customComponentProps
    ...customComponentProps(componentProps),
  }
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
    <div
      v-else-if="loadError"
      class="text-destructive text-sm py-2 px-3 bg-destructive/10 rounded-md"
    >
      {{ t('nadota.fieldFailedToLoad') }}
    </div>

    <!-- Custom component -->
    <component
      v-else-if="customComponent"
      :is="customComponent"
      v-bind="getCustomComponentProps()"
    />

    <!-- No component configured -->
    <div v-else class="text-muted-foreground/50 text-xs">—</div>
  </div>
</template>
