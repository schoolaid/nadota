/**
 * G10: los mensajes de validación del backend nombran el atributo («El campo name es obligatorio»)
 * porque las etiquetas de nadota son llaves de i18n del front y el backend no tiene el texto. El form
 * cambia el atributo por la etiqueta traducida del field.
 *
 * Laravel escribe el atributo con los guiones bajos como espacios (`max_reservations_per_period` →
 * «max reservations per period»); una clave anidada (`items.0.name`) sale tal cual. Solo se cambian
 * palabras completas.
 */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function messageWithLabel(message: string, attribute: string, label: string): string {
  if (!label || !attribute) return message

  const names = [...new Set([attribute, attribute.replace(/_/g, ' ')])].sort((a, b) => b.length - a.length)
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_.])(?:${names.map(escape).join('|')})(?![\\p{L}\\p{N}_])`, 'gu')

  return message.replace(pattern, label)
}

/**
 * Los errores de un 422 (`{ atributo: [mensajes] }`) con la etiqueta de cada field en vez del
 * atributo. `labelFor` devuelve la etiqueta ya traducida del field de ese atributo (o vacío).
 */
export function errorsWithLabels(
  errors: Record<string, string[]>,
  labelFor: (attribute: string) => string,
): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(errors).map(([attribute, messages]) => {
      const field = attribute.includes('.') ? (attribute.split('.')[0] ?? attribute) : attribute
      const label = labelFor(field)
      return [attribute, messages.map((message) => messageWithLabel(message, attribute, label))]
    }),
  )
}
