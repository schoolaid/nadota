<script setup lang="ts">
/**
 * Lo que se ve en vez del formulario de crear o editar cuando no llegaron sus datos. Sin formulario a
 * propósito: con valores viejos o vacíos, guardar pisaría lo que tiene el registro.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlertTriangle, RotateCw } from 'lucide-vue-next'
import { Alert, AlertDescription } from '@/modules/nadota/ui/alert'
import { Button } from '@/modules/nadota/ui/button'
import { resourceActionErrorMessage } from '@/modules/resources/utils/resourceErrorMessage'

const props = defineProps<{ error: unknown }>()
defineEmits<{ retry: []; back: [] }>()

const { t } = useI18n()
const message = computed(() => resourceActionErrorMessage(props.error, t('resources.formFailedToLoad')))
</script>

<template>
  <Alert variant="destructive" class="flex flex-col gap-3 sm:flex-row sm:items-center">
    <div class="flex min-w-0 flex-1 items-center gap-3">
      <AlertTriangle class="size-4 shrink-0" />
      <AlertDescription class="min-w-0">{{ message }}</AlertDescription>
    </div>
    <div class="flex shrink-0 justify-end gap-2">
      <Button variant="outline" size="sm" class="h-8" @click="$emit('back')">{{ $t('resources.return') }}</Button>
      <Button variant="outline" size="sm" class="h-8" @click="$emit('retry')">
        <RotateCw class="size-3.5" />
        {{ $t('nadota.common.retry') }}
      </Button>
    </div>
  </Alert>
</template>
