/**
 * Cómo leen sus datos los formularios de crear y editar:
 *
 * - **Nunca de una copia guardada** (`gcTime: 0`: la respuesta se olvida al cerrar). Con la de hace unos
 *   minutos, una carga que falla o que espera la señal dejaba el formulario con valores viejos, y guardarlo
 *   deshacía lo que otro había cambiado mientras.
 * - **Una sola vez por apertura** (`'static'`: ni al volver la señal o a la ventana, ni con un
 *   `invalidateQueries`). Recargar quita el formulario y con él lo que alguien estaba escribiendo. `refetch()`
 *   sí recarga: es lo que usa «Reintentar».
 * - **Aunque el navegador diga que no hay señal** (`networkMode: 'always'`): si no la hay, falla y se avisa;
 *   en pausa no diría nada.
 */
export const freshFormQuery = { staleTime: 'static', gcTime: 0, networkMode: 'always' } as const

let openings = 0

/** Va al final del `queryKey`: dos aperturas seguidas del mismo formulario no comparten respuesta. */
export const nextOpening = (): number => ++openings
