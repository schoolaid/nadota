<script setup lang="ts">
import { computed, defineAsyncComponent, markRaw, ref, watch } from 'vue'
import { resolveCustomComponent } from '@/modules/nadota/registry/customComponents'
import { useResourceStore } from '@/modules/resources/stores/resource'
import { storeToRefs } from 'pinia'
import ResourceCreate from './ResourceCreate.vue'
import LoaderShow from './components/loaders/LoaderShow.vue'
import CustomViewFailedNotice from './components/CustomViewFailedNotice.vue'

const props = defineProps<{
  resourceName?: string
}>()

const { info } = storeToRefs(useResourceStore())
const customComponent = ref<any>(null)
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
  const componentPath = info.value?.components?.create

  // Si no hay path o es el default, usar ResourceCreate
  if (!componentPath || componentPath === 'ResourceCreate' || !isCustomPath(componentPath)) {
    customComponent.value = null
    componentLoadError.value = false
    isLoadingComponent.value = false
    return
  }

  isLoadingComponent.value = true
  componentLoadError.value = false

  try {
    const loader = await resolveCustomComponent(componentPath, 'resourceCreate')

    if (!loader) {
      throw new Error(`Component not found: ${componentPath}`)
    }

    const module = await loader() as { default: any }
    if (token !== loadToken) return
    customComponent.value = markRaw(module.default || module)
  } catch (error) {
    if (token !== loadToken) return
    console.error(`[ResourceCreateWrapper] Failed to load custom create component: ${componentPath}`, error)
    componentLoadError.value = true
    customComponent.value = null
  } finally {
    if (token === loadToken) isLoadingComponent.value = false
  }
}

// Recargar cuando cambia el componente en info
watch(
  () => info.value?.components?.create,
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

  return ResourceCreate
})

const dynamicComponent = computed(() => {
  if (!currentComponent.value) {
    return null
  }

  if (customComponent.value) {
    return defineAsyncComponent(() => Promise.resolve(currentComponent.value))
  }

  return currentComponent.value
})
</script>

<template>
  <LoaderShow v-if="isLoadingComponent" :loading="true" />
  <!-- Antes que `dynamicComponent`: ante el error este ya vale la vista genérica y el aviso no salía -->
  <template v-else-if="componentLoadError">
    <CustomViewFailedNotice />
    <ResourceCreate :resource-name="resourceName" />
  </template>
  <component
    v-else-if="dynamicComponent"
    :is="dynamicComponent"
    :resource-name="resourceName"
  />
</template>
