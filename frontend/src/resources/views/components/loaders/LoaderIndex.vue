<script setup lang="ts">
import { Skeleton as SkeletonApp } from '@/modules/nadota/ui/skeleton'
interface LoaderShowProps {
  loading: boolean
}

defineProps<LoaderShowProps>()

</script>
<template>
  <div v-show="loading" class="flex items-center space-x-4 p-4 my-4">
    <div class="space-y-2 w-full">
      <SkeletonApp class="h-8" />
      <SkeletonApp class="h-8" />
      <SkeletonApp class="h-8" />
    </div>
  </div>
</template>

<style scoped></style>
