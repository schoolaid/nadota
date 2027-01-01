<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Card as CardApp } from '@/modules/nadota/ui/card'
import LoaderShow from '@/modules/resources/views/components/loaders/LoaderShow.vue'
import FormLoadFailedNotice from '@/modules/resources/views/components/FormLoadFailedNotice.vue'
import { Button } from '@/modules/nadota/ui/button'
import { Loader2 } from 'lucide-vue-next'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { CreateView } from '@/modules/nadota/views/CreateView'
import { useResourceEdit } from '@/modules/resources/composables/useResourceEdit'
import { nadotaUsePageTitle } from '@/modules/nadota/runtime'
import { recordTitleOrNull } from '@/modules/resources/utils/resourceTitles'
import { recordFallbackTitle } from '@/modules/resources/utils/recordFallbackTitle'
import { resourceSaveErrorMessage } from '@/modules/resources/utils/resourceErrorMessage'
import { notifyNadotaSaved, reportServerError, resolveErrorHandling, serverErrorText } from '@/modules/nadota/runtime'

const props = defineProps<{
  resourceName?: string
  resourceId: string | number
}>()

const router = useRouter()
const toast = useNotify()
const { t } = useI18n()

// Usar el composable de edición
const {
  resource,
  resourceName,
  resourceId,
  editConfig,
  repository,
  isFetching,
  loadFailed,
  fetchError,
  refetch
} = useResourceEdit({
  resourceName: computed(() => props.resourceName || ''),
  resourceId: computed(() => props.resourceId),
  hideFooter: true
})

// Nombre del registro en el breadcrumb («Servicios › Acreditación… › Editar»), igual que en la ficha
// El título del registro en el breadcrumb lo pone la app (`createNadota({ usePageTitle })`).
nadotaUsePageTitle()(
  () => recordTitleOrNull(resourceName.value, resource.value?.title) ?? recordFallbackTitle(resource.value),
)

// Ref al CreateView para llamar submit externamente
const editViewRef = ref<InstanceType<typeof CreateView>>()

// Estado de submitting desde CreateView
const isSubmitting = computed(() => editViewRef.value?.isSubmitting ?? false)

const handleUpdate = () => {
  editViewRef.value?.submit()
}

// Handlers de eventos del CreateView
const handleSuccess = (data: unknown) => {
  toast.success(t('resources.resourceUpdatedSuccessfully'))
  notifyNadotaSaved(data, { resourceName: resourceName.value, operation: 'update' })
  setTimeout(() => {
    // Redirigir al detalle
    void router.push({
      name: 'resources.show',
      params: {
        resourceName: resourceName.value,
        resourceId: String(resourceId.value)
      }
    })
  }, 500)
}

const handleError = (error: unknown) => {
  // Un 5xx que la app reporta (schoolaid: Sentry) muestra su referencia en vez del texto del servidor.
  const report = reportServerError(error, 'save')
  const handling = resolveErrorHandling(error, 'update')
  if (!handling.handled) {
    const message = report ? serverErrorText(report) : resourceSaveErrorMessage(error, t('resources.errorUpdatingResource'))
    toast.error(message, handling.toast)
  }
  console.error(error)
}
</script>

<template>
  <FormLoadFailedNotice v-if="loadFailed" :error="fetchError" @retry="refetch()" @back="router.back()" />
  <LoaderShow v-else-if="isFetching || !editConfig || !repository" :loading="true" />
  <div v-else class="flex flex-col items-center">
    <div class="w-full max-w-[720px]">
      <CardApp class="pt-1">
        <div class="px-4 py-4">
          <CreateView
            ref="editViewRef"
            :config="editConfig"
            :repository="repository"
            :loading="isFetching"
            :resource-name="resourceName"
            :resource-id="resourceId"
            @success="handleSuccess"
            @error="handleError"
          />
        </div>
      </CardApp>
      <!-- Lo que una vista propia del recurso pinta bajo el formulario (p. ej. los adjuntos de un boletín). -->
      <slot name="below-form" :resource="resource" :resource-id="resourceId" />
      <!-- Acciones fijas al pie: el formulario puede medir varias pantallas y antes había que bajar
           hasta el final para guardar. -->
      <div class="sticky bottom-0 z-10 mt-4 flex items-center justify-end gap-2 py-3 bg-canvas/90 backdrop-blur-sm">
        <Button variant="outline" size="sm" class="h-8 px-4 text-xs font-medium" @click="router.back()">
          {{ $t('resources.return') }}
        </Button>
        <Button size="sm" class="h-8 px-4 text-xs font-medium shadow-none" :disabled="isSubmitting" @click="handleUpdate">
          <Loader2 v-if="isSubmitting" class="h-3.5 w-3.5 animate-spin" />
          <span v-else>{{ $t('nadota.common.update') }}</span>
        </Button>
      </div>
    </div>
  </div>
</template>
