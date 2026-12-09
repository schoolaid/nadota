<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useNadota } from '@/modules/nadota/runtime'
import ResourceIndexWrapper from './ResourceIndexWrapper.vue'

const route = useRoute()
const routeName = computed(() => route.name)
const resourceName = computed(() => route.params.resourceName as string)
const showIndex = computed(() => routeName.value === 'resources')
// El envoltorio de las pantallas lo pasa la app (`createNadota({ layout })`; en marketaid, MainLayout).
const { layout } = useNadota()
</script>

<template>
  <component :is="layout" :center="!showIndex">
    <ResourceIndexWrapper
      v-if="showIndex"
      :resource-name="resourceName"
    />

    <!-- RouterView para show/create/edit -->
    <div class="mb-4">
      <RouterView />
    </div>
  </component>
</template>
