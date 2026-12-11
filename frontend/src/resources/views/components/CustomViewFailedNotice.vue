<script setup lang="ts">
/**
 * Aviso de los Resource*Wrapper cuando la vista propia del recurso no cargó y se muestra la
 * genérica de nadota. Sin él el cambio pasaba inadvertido: tras un deploy, la edición de un horario
 * caía al formulario genérico sin que nada lo dijera.
 */
import { AlertTriangle, RotateCw } from 'lucide-vue-next'
import { Alert, AlertDescription } from '@/modules/nadota/ui/alert'
import { Button } from '@/modules/nadota/ui/button'

const reload = () => window.location.reload()
</script>

<template>
  <Alert variant="destructive" class="mb-4 flex items-center gap-3">
    <AlertTriangle class="size-4 shrink-0" />
    <AlertDescription class="flex-1">
      {{ $t('resources.failedToLoadCustomComponentUsingDefaultView') }}
    </AlertDescription>
    <Button variant="outline" size="sm" class="h-8 shrink-0" @click="reload">
      <RotateCw class="size-3.5" />
      {{ $t('resources.reloadPage') }}
    </Button>
  </Alert>
</template>
