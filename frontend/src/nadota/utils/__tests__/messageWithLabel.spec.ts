import { describe, expect, it } from 'vitest'
import { errorsWithLabels, messageWithLabel } from '../messageWithLabel'

describe('messageWithLabel (G10: el 422 nombra el atributo, el form muestra la etiqueta)', () => {
  it('cambia el atributo por la etiqueta', () => {
    expect(messageWithLabel('El campo name no debe ser mayor que 120 caracteres.', 'name', 'Nombre')).toBe(
      'El campo Nombre no debe ser mayor que 120 caracteres.',
    )
  })

  it('Laravel escribe los guiones bajos como espacios', () => {
    expect(messageWithLabel('El campo max reservations per period debe ser un número.', 'max_reservations_per_period', 'Reservas por período')).toBe(
      'El campo Reservas por período debe ser un número.',
    )
  })

  it('una clave anidada (items.0.name) nombra su parte', () => {
    expect(messageWithLabel('El campo items.0.name es obligatorio.', 'items.0.name', 'Ítems')).toBe('El campo Ítems es obligatorio.')
  })

  it('solo palabras completas: no toca otra palabra que contenga el atributo', () => {
    expect(messageWithLabel('El campo username ya existe.', 'name', 'Nombre')).toBe('El campo username ya existe.')
  })

  it('sin etiqueta, o si el mensaje no nombra el atributo, lo deja igual', () => {
    expect(messageWithLabel('El campo name es obligatorio.', 'name', '')).toBe('El campo name es obligatorio.')
    expect(messageWithLabel('Valor inválido.', 'name', 'Nombre')).toBe('Valor inválido.')
  })
})

describe('errorsWithLabels (422 de una acción)', () => {
  it('cambia el atributo de cada mensaje por la etiqueta de su field', () => {
    const labels: Record<string, string> = { benefit_max_duration_days: 'Duración máxima (días)' }
    expect(
      errorsWithLabels(
        { benefit_max_duration_days: ['El campo benefit max duration days debe ser al menos 1.'], other: ['El campo other es obligatorio.'] },
        (attribute) => labels[attribute] ?? '',
      ),
    ).toEqual({
      benefit_max_duration_days: ['El campo Duración máxima (días) debe ser al menos 1.'],
      other: ['El campo other es obligatorio.'],
    })
  })
})
