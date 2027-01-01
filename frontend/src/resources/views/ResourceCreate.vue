<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Card as CardApp } from '@/modules/nadota/ui/card'
import LoaderShow from '@/modules/resources/views/components/loaders/LoaderShow.vue'
import FormLoadFailedNotice from '@/modules/resources/views/components/FormLoadFailedNotice.vue'
import { Button } from '@/modules/nadota/ui/button'
import { Loader2 } from 'lucide-vue-next'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { CreateView } from '@/modules/nadota/views/CreateView'
import { useResourceCreate } from '@/modules/resources/composables/useResourceCreate'
import { useCreateContext } from '@/modules/nadota/composables/useCreateContext'
import { resourceSaveErrorMessage } from '@/modules/resources/utils/resourceErrorMessage'
import { notifyNadotaSaved, reportServerError, resolveErrorHandling, serverErrorText } from '@/modules/nadota/runtime'

const props = defineProps<{
  resourceName?: string
}>()

const router = useRouter()
const { t } = useI18n()
const toast = useNotify()

// Parse query params for prefill, lock, returnUrl
const { parsedContext, hasCreateContext, navigateBack } = useCreateContext()

// Usar el nuevo composable integrado
const { resourceName, createConfig, repository, isFetching, loadFailed, fetchError, refetch } = useResourceCreate({
  resourceName: computed(() => props.resourceName || ''),
  hideFooter: true,
})

// Ref al CreateView para llamar submit externamente
const createViewRef = ref<InstanceType<typeof CreateView>>()

// Estado de submitting desde CreateView
const isSubmitting = computed(() => createViewRef.value?.isSubmitting ?? false)

const handleCreate = () => {
  createViewRef.value?.submit()
}

const goBack = () => (hasCreateContext.value ? navigateBack() : router.back())

// Handlers de eventos del CreateView
const handleSuccess = (data: { id?: number | string }) => {
  toast.success(t('resources.resourceCreatedSuccessfully'))
  notifyNadotaSaved(data, { resourceName: resourceName.value, operation: 'create' })
  setTimeout(() => {
    // Si hay returnUrl desde createContext, usar esa
    if (hasCreateContext.value && parsedContext.value.returnUrl) {
      navigateBack()
    } else if (data?.id) {
      // Si tiene id, redirigir al detalle
      void router.push({
        name: 'resources.show',
        params: { resourceName: resourceName.value, resourceId: String(data.id) },
      })
    } else {
      // Si no tiene id, volver al listado
      void router.push({ name: 'resources', params: { resourceName: resourceName.value } })
    }
  }, 500)
}

const handleError = (error: unknown) => {
  // Un 5xx que la app reporta (schoolaid: Sentry) muestra su referencia en vez del texto del servidor.
  const report = reportServerError(error, 'save')
  const handling = resolveErrorHandling(error, 'create')
  if (!handling.handled) {
    const message = report ? serverErrorText(report) : resourceSaveErrorMessage(error, t('resources.errorCreatingResource'))
    toast.error(message, handling.toast)
  }
  console.error(error)
}
</script>

<template>
  <FormLoadFailedNotice v-if="loadFailed" :error="fetchError" @retry="refetch()" @back="goBack" />
  <LoaderShow v-else-if="isFetching || !createConfig || !repository" :loading="true" />
  <div v-else class="flex flex-col items-center">
    <div class="w-full max-w-[720px]">
      <CardApp class="pt-1">
        <div class="px-4 py-4">
          <CreateView
            ref="createViewRef"
            :config="createConfig"
            :repository="repository"
            :loading="isFetching"
            :prefill="parsedContext.prefill"
            :locked-fields="parsedContext.lock"
            :resource-name="resourceName"
            @success="handleSuccess"
            @error="handleError"
          />
        </div>
      </CardApp>
      <!-- Acciones fijas al pie: el formulario puede medir varias pantallas y antes había que bajar
           hasta el final para guardar. -->
      <div class="sticky bottom-0 z-10 mt-4 flex items-center justify-end gap-2 py-3 bg-canvas/90 backdrop-blur-sm">
        <Button
          variant="outline"
          size="sm"
          class="h-8 px-4 text-xs font-medium"
          @click="goBack"
        >
          {{ $t('resources.return') }}
        </Button>
        <Button size="sm" class="h-8 px-4 text-xs font-medium shadow-none" :disabled="isSubmitting" @click="handleCreate">
          <Loader2 v-if="isSubmitting" class="h-3.5 w-3.5 animate-spin" />
          <span v-else>{{ $t('nadota.common.create') }}</span>
        </Button>
      </div>
    </div>
  </div>
</template>
