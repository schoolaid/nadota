<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/modules/nadota/ui/button'
import { Pause, Play, RefreshCw } from 'lucide-vue-next'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/modules/nadota/ui/tooltip'
import { useI18n } from 'vue-i18n'

interface Props {
  /**
   * Si el polling está pausado
   */
  isPaused: boolean

  /**
   * Segundos restantes hasta el próximo poll
   */
  secondsRemaining: number

  /**
   * Intervalo total en segundos
   */
  totalSeconds: number

  /**
   * Si está ejecutando un fetch
   */
  isFetching?: boolean
}

interface Emits {
  (e: 'toggle'): void
  (e: 'poll-now'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const { t } = useI18n()

/**
 * Porcentaje de progreso para el círculo
 */
const progressPercent = computed(() => {
  return ((props.totalSeconds - props.secondsRemaining) / props.totalSeconds) * 100
})

/**
 * Stroke dasharray y dashoffset para el círculo SVG
 */
const circleRadius = 10
const circumference = 2 * Math.PI * circleRadius

const strokeDashoffset = computed(() => {
  return circumference - (progressPercent.value / 100) * circumference
})

/**
 * Formatear segundos a mm:ss si es mayor a 60
 */
const formattedTime = computed(() => {
  const seconds = props.secondsRemaining
  if (seconds >= 60) {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }
  return `${seconds}s`
})
</script>

<template>
  <div class="flex items-center gap-1.5">
    <TooltipProvider>
      <!-- Timer con círculo de progreso -->
      <Tooltip>
        <TooltipTrigger as-child>
          <div
            class="relative flex items-center justify-center h-7 min-w-[52px] px-2 rounded-md border transition-colors"
            :class="[
              isPaused
                ? 'bg-muted/50 border-border/30 text-muted-foreground'
                : 'bg-primary/5 border-primary/20 text-primary'
            ]"
          >
            <!-- Círculo de progreso -->
            <svg
              v-if="!isPaused"
              class="absolute left-1.5 h-4 w-4"
              viewBox="0 0 24 24"
            >
              <!-- Background circle -->
              <circle
                cx="12"
                cy="12"
                :r="circleRadius"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                class="opacity-20"
              />
              <!-- Progress circle -->
              <circle
                cx="12"
                cy="12"
                :r="circleRadius"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                :stroke-dasharray="circumference"
                :stroke-dashoffset="strokeDashoffset"
                class="transition-all duration-1000 ease-linear"
                style="transform: rotate(-90deg); transform-origin: center"
              />
            </svg>

            <!-- Icono de pausa cuando está pausado -->
            <Pause
              v-if="isPaused"
              class="h-3 w-3 mr-1 text-muted-foreground"
            />

            <!-- Timer text -->
            <span
              class="text-xs font-medium tabular-nums"
              :class="isPaused ? '' : 'ml-4'"
            >
              {{ formattedTime }}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p v-if="isPaused">{{ t('nadota.pollingPaused') }}</p>
          <p v-else>{{ t('nadota.pollingActive') }} {{ formattedTime }}</p>
        </TooltipContent>
      </Tooltip>

      <!-- Botón de pausa/reanudar -->
      <Tooltip>
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="sm"
            class="h-7 w-7 p-0"
            :class="isPaused ? 'text-muted-foreground hover:text-primary' : 'text-primary hover:text-primary'"
            @click="emit('toggle')"
          >
            <Play v-if="isPaused" class="h-3.5 w-3.5" />
            <Pause v-else class="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p v-if="isPaused">{{ t('nadota.resumePolling') }}</p>
          <p v-else>{{ t('nadota.pausePolling') }}</p>
        </TooltipContent>
      </Tooltip>

      <!-- Botón de refresh manual -->
      <Tooltip>
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="sm"
            class="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
            :disabled="isFetching"
            @click="emit('poll-now')"
          >
            <RefreshCw
              class="h-3.5 w-3.5"
              :class="{ 'animate-spin': isFetching }"
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p>{{ t('nadota.refreshNow') }}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  </div>
</template>
