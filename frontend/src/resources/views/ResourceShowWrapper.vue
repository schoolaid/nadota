<script setup lang="ts">
import { computed, defineAsyncComponent, markRaw, ref, watch, type Component } from 'vue'
import { resolveCustomComponent } from '@/modules/nadota/registry/customComponents'
import { nadotaResourceView } from '@/modules/nadota/runtime'
import type { ComponentLoader } from '@/modules/nadota/runtime'
import { useRoute } from 'vue-router'
import { useResourceStore } from '@/modules/resources/stores/resource'
import { storeToRefs } from 'pinia'
import ResourceShow from './ResourceShow.vue'
import LoaderShow from './components/loaders/LoaderShow.vue'
import CustomViewFailedNotice from './components/CustomViewFailedNotice.vue'

const props = defineProps({
  resourceName: String,
  resourceId: [String, Number]
})

const route = useRoute()

// Check if we're on the show route (not a child like edit/delete)
const isShowRoute = computed(() => route.name === 'resources.show')

const { info } = storeToRefs(useResourceStore())
const customComponent = ref<Component | null>(null)
const componentLoadError = ref(false)
const isLoadingComponent = ref(false)

// Token de generación: invalida cargas async "en vuelo" cuando el recurso cambia.
// Sin esto, la carga del componente custom del recurso anterior (p.ej. order →
// OrderShow) puede resolver DESPUÉS de cambiar a otro recurso y pisar el estado ya
// corregido, mostrando el show de order sobre otro recurso.
let loadToken = 0

const loadCustomComponent = async () => {
  const token = ++loadToken
  const componentPath = info.value?.components?.show
  const fromBackend = !!componentPath && componentPath !== 'ResourceShow'
  // Sin override del backend, la vista propia que la app ponga para este recurso (`resourceViews`).
  const appView = fromBackend ? undefined : nadotaResourceView(props.resourceName, 'show')

  if (!fromBackend && !appView) {
    if (token === loadToken) {
      customComponent.value = null
      componentLoadError.value = false
      isLoadingComponent.value = false
    }
    return
  }

  isLoadingComponent.value = true
  componentLoadError.value = false

  try {
    const loader: ComponentLoader | null = appView ?? (await resolveCustomComponent(componentPath as string, 'resourceShow'))

    if (!loader) {
      throw new Error(`Component not found: ${componentPath}`)
    }

    const module = (await loader()) as { default?: Component }
    // Descartar si llegó una carga más reciente (cambio de recurso) mientras se resolvía.
    if (token !== loadToken) return
    customComponent.value = markRaw((module.default || module) as Component)
  } catch (error) {
    if (token !== loadToken) return
    console.error(`Failed to load custom show component: ${componentPath}`, error)
    componentLoadError.value = true
    customComponent.value = null
  } finally {
    if (token === loadToken) {
      isLoadingComponent.value = false
    }
  }
}

watch(
  // También el recurso: dos recursos con la vista genérica en `info` pueden tener vistas propias distintas.
  () => [info.value?.components?.show, props.resourceName] as const,
  (newVal, oldVal) => {
    // Reset state when switching between resources to avoid showing stale component
    if (oldVal !== undefined && (oldVal[0] !== newVal[0] || oldVal[1] !== newVal[1])) {
      customComponent.value = null
      componentLoadError.value = false
    }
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

  return ResourceShow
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
  <!-- Show view content -->
  <template v-if="isShowRoute">
    <LoaderShow v-if="isLoadingComponent" :loading="true" />
    <!-- Antes que `dynamicComponent`: ante el error este ya vale la vista genérica y el aviso no salía -->
    <template v-else-if="componentLoadError">
      <CustomViewFailedNotice />
      <ResourceShow :resource-name="resourceName" :resource-id="resourceId" />
    </template>
    <component
      v-else-if="dynamicComponent"
      :key="`show-${resourceName}-${resourceId}`"
      :is="dynamicComponent"
      :resource-name="resourceName"
      :resource-id="resourceId"
    />
  </template>

  <!-- Child routes (edit, delete, etc.) -->
  <RouterView v-else />
</template>