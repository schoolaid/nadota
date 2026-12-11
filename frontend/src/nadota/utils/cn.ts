// Copia de nadota de `cn` (`src/lib/utils.ts` de la app): clases de Tailwind sin choques.
import type { ClassValue } from 'clsx'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
