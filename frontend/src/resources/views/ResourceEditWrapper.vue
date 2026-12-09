<script setup lang="ts">
import { computed, defineAsyncComponent, markRaw, ref, watch, type Component } from 'vue'
import { resolveCustomComponent } from '@/modules/nadota/registry/customComponents'
import { nadotaResourceView } from '@/modules/nadota/runtime'
import type { ComponentLoader } from '@/modules/nadota/runtime'
import { useResourceStore } from '@/modules/resources/stores/resource'
import { storeToRefs } from 'pinia'
import ResourceEdit from './ResourceEdit.vue'
import LoaderShow from './components/loaders/LoaderShow.vue'
import CustomViewFailedNotice from './components/CustomViewFailedNotice.vue'

const props = defineProps<{
  resourceName?: string
  resourceId: string | number
}>()

const { info } = storeToRefs(useResourceStore())
const customComponent = ref<Component | null>(null)
const componentLoadError = ref(false)
const isLoadingComponent = ref(false)

/**
 * Verifica si es una ruta de componente custom (empieza con /)
 */
const isCustomPath = (path: string | undefined): boolean => {
  return !!path && path.startsWith('/')
}

// Token de generación, como en ResourceShowWrapper: si el recurso cambia mientras carga el
// componente custom del anterior, esa carga ya no pisa el estado.
let loadToken = 0

/**
 * Carga el componente custom dinámicamente
 */
const loadCustomComponent = async () => {
  const token = ++loadToken
  const componentPath = info.value?.components?.update
  const fromBackend = !!componentPath && componentPath !== 'ResourceUpdate' && isCustomPath(componentPath)
  // Sin override del backend, la vista propia que la app ponga para este recurso (`resourceViews`).
  const appView = fromBackend ? undefined : nadotaResourceView(props.resourceName, 'update')

  // Si no hay path o es el default (y la app no pone una propia), usar ResourceEdit
  if (!fromBackend && !appView) {
    customComponent.value = null
    componentLoadError.value = false
    isLoadingComponent.value = false
    return
  }

  isLoadingComponent.value = true
  componentLoadError.value = false

  try {
    const loader: ComponentLoader | null = appView ?? (await resolveCustomComponent(componentPath as string, 'resourceEdit'))

    if (!loader) {
      throw new Error(`Component not found: ${componentPath}`)
    }

    const module = (await loader()) as { default?: Component }
    if (token !== loadToken) return
    customComponent.value = markRaw((module.default || module) as Component)
  } catch (error) {
    if (token !== loadToken) return
    console.error(`[ResourceEditWrapper] Failed to load custom edit component: ${componentPath}`, error)
    componentLoadError.value = true
    customComponent.value = null
  } finally {
    if (token === loadToken) isLoadingComponent.value = false
  }
}

// Recargar cuando cambia el componente en info
watch(
  () => [info.value?.components?.update, props.resourceName] as const,
  () => {
    loadCustomComponent()
  },
  { immediate: true }
)

const currentComponent = computed(() => {
  if (isLoadingComponent.value) {
    return null
  }

  if (customComponent.value) {
    return customComponent.value
  }

  return ResourceEdit
})

const dynamicComponent = computed(() => {
  if (!currentComponent.value) {
    return null
  }

  const custom = customComponent.value
  if (custom) {
    return defineAsyncComponent(() => Promise.resolve(custom))
  }

  return currentComponent.value
})
</script>

<template>
  <LoaderShow v-if="isLoadingComponent" :loading="true" />
  <!-- Antes que `dynamicComponent`: ante el error este ya vale la vista genérica y el aviso no salía -->
  <template v-else-if="componentLoadError">
    <CustomViewFailedNotice />
    <ResourceEdit :resource-name="resourceName" :resource-id="resourceId" />
  </template>
  <component
    v-else-if="dynamicComponent"
    :is="dynamicComponent"
    :resource-name="resourceName"
    :resource-id="resourceId"
  />
</template>
