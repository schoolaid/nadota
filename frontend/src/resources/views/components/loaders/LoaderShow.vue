<script setup lang="ts">
import { Skeleton as SkeletonApp } from '@/modules/nadota/ui/skeleton'
import { Card as CardApp } from '@/modules/nadota/ui/card'
interface LoaderShowProps {
  loading: boolean
}

defineProps<LoaderShowProps>()

</script>
<template>
  <CardApp v-if="loading" class="flex items-center space-x-4 p-4">
    <div class="space-y-2 w-full">
      <div class="flex justify-end">
        <SkeletonApp class="h-8 w-28" />
      </div>
      <SkeletonApp class="h-8" />
      <SkeletonApp class="h-8" />
    </div>
  </CardApp>
</template>

<style scoped></style>
