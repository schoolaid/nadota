<script setup lang="ts">
import { computed, defineAsyncComponent, markRaw, ref, watch } from 'vue'
import { resolveCustomComponent } from '@/modules/nadota/registry/customComponents'
import { useResourceStore } from '@/modules/resources/stores/resource'
import { storeToRefs } from 'pinia'
import ResourceIndexContent from './ResourceIndexContent.vue'
import LoaderIndex from './components/loaders/LoaderIndex.vue'
import CustomViewFailedNotice from './components/CustomViewFailedNotice.vue'

const props = defineProps({
  resourceName: String,
})

const { info, isInfoFetching } = storeToRefs(useResourceStore())
const customComponent = ref<any>(null)
const componentLoadError = ref(false)
const isLoadingComponent = ref(false)

// Token de generación: invalida cargas async "en vuelo" cuando el recurso cambia.
// Sin esto, la carga del componente custom del recurso anterior (p.ej. order →
// OrdersHistoryContent) puede resolver DESPUÉS de cambiar a otro recurso (term) y
// pisar el estado ya corregido, mostrando el index de order sobre otro recurso.
let loadToken = 0

const loadCustomComponent = async () => {
  const token = ++loadToken
  const componentPath = info.value?.components?.index

  if (!componentPath || componentPath === 'ResourceIndex') {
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
    const loader = await resolveCustomComponent(componentPath, 'resourceIndex')

    if (!loader) {
      throw new Error(`Index component not found: ${componentPath}`)
    }

    const module = await loader() as { default: any }
    // Descartar si llegó una carga más reciente (cambio de recurso) mientras se resolvía.
    if (token !== loadToken) return
    customComponent.value = markRaw(module.default || module)
  } catch (error) {
    if (token !== loadToken) return
    console.error(`Failed to load custom index component: ${componentPath}`, error)
    componentLoadError.value = true
    customComponent.value = null
  } finally {
    if (token === loadToken) {
      isLoadingComponent.value = false
    }
  }
}

// Reset inmediato al cambiar el recurso para evitar mostrar el custom component
// del recurso anterior mientras el query de info refetchea (race condition).
watch(
  () => props.resourceName,
  (newVal, oldVal) => {
    if (oldVal !== undefined && newVal !== oldVal) {
      customComponent.value = null
      componentLoadError.value = false
    }
  }
)

watch(
  () => info.value?.components?.index,
  (newVal, oldVal) => {
    if (oldVal !== undefined && oldVal !== newVal) {
      customComponent.value = null
      componentLoadError.value = false
    }
    loadCustomComponent()
  },
  { immediate: true }
)

const dynamicComponent = computed(() => {
  if (isLoadingComponent.value) {
    return null
  }

  if (customComponent.value) {
    return defineAsyncComponent(() => Promise.resolve(customComponent.value))
  }

  return ResourceIndexContent
})
</script>

<template>
  <LoaderIndex v-if="isLoadingComponent || isInfoFetching" :loading="true" />
  <!-- Antes que `dynamicComponent`: ante el error este ya vale la vista genérica y el aviso no salía -->
  <template v-else-if="componentLoadError">
    <CustomViewFailedNotice />
    <ResourceIndexContent :resource-name="resourceName" />
  </template>
  <component
    v-else-if="dynamicComponent"
    :key="`index-${resourceName}`"
    :is="dynamicComponent"
    :resource-name="resourceName"
  />
</template>
