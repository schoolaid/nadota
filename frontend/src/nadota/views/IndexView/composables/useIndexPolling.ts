import { ref, computed, watch, onUnmounted, type Ref } from 'vue'

export interface UseIndexPollingOptions {
  /**
   * Intervalo de polling en segundos
   */
  interval: number

  /**
   * Función a ejecutar en cada poll
   */
  onPoll: () => void | Promise<void>

  /**
   * Si el polling está habilitado inicialmente
   * @default true
   */
  enabled?: boolean
}

export interface UseIndexPollingReturn {
  /**
   * Si el polling está pausado
   */
  isPaused: Ref<boolean>

  /**
   * Segundos restantes hasta el próximo poll
   */
  secondsRemaining: Ref<number>

  /**
   * Porcentaje de progreso (0-100)
   */
  progress: Ref<number>

  /**
   * Intervalo total en segundos
   */
  totalSeconds: Ref<number>

  /**
   * Pausar el polling
   */
  pause: () => void

  /**
   * Reanudar el polling
   */
  resume: () => void

  /**
   * Alternar pausa/reanudar
   */
  toggle: () => void

  /**
   * Resetear el timer al valor inicial
   */
  reset: () => void

  /**
   * Forzar un poll inmediato
   */
  pollNow: () => void
}

/**
 * Composable para manejar polling automático con timer visual
 */
export function useIndexPolling(options: UseIndexPollingOptions): UseIndexPollingReturn {
  const { interval, onPoll, enabled = true } = options

  const isPaused = ref(!enabled)
  const secondsRemaining = ref(interval)
  const totalSeconds = ref(interval)

  let intervalId: ReturnType<typeof setInterval> | null = null

  const progress = computed(() => {
    return ((totalSeconds.value - secondsRemaining.value) / totalSeconds.value) * 100
  })

  /**
   * Ejecutar el poll
   */
  async function executePoll() {
    try {
      await onPoll()
    } catch (error) {
      console.error('[useIndexPolling] Error during poll:', error)
    }
  }

  /**
   * Iniciar el timer
   */
  function startTimer() {
    if (intervalId) {
      clearInterval(intervalId)
    }

    intervalId = setInterval(() => {
      if (isPaused.value) return

      secondsRemaining.value--

      if (secondsRemaining.value <= 0) {
        secondsRemaining.value = totalSeconds.value
        executePoll()
      }
    }, 1000)
  }

  /**
   * Detener el timer
   */
  function stopTimer() {
    if (intervalId) {
      clearInterval(intervalId)
      intervalId = null
    }
  }

  /**
   * Pausar el polling
   */
  function pause() {
    isPaused.value = true
  }

  /**
   * Reanudar el polling
   */
  function resume() {
    isPaused.value = false
  }

  /**
   * Alternar pausa/reanudar
   */
  function toggle() {
    isPaused.value = !isPaused.value
  }

  /**
   * Resetear el timer
   */
  function reset() {
    secondsRemaining.value = totalSeconds.value
  }

  /**
   * Forzar un poll inmediato
   */
  function pollNow() {
    executePoll()
    reset()
  }

  // Iniciar timer al montar
  if (enabled) {
    startTimer()
  }

  // Watch para iniciar/detener timer cuando cambia isPaused
  watch(isPaused, (paused) => {
    if (!paused && !intervalId) {
      startTimer()
    }
  })

  // Cleanup al desmontar
  onUnmounted(() => {
    stopTimer()
  })

  return {
    isPaused,
    secondsRemaining,
    progress,
    totalSeconds,
    pause,
    resume,
    toggle,
    reset,
    pollNow,
  }
}
