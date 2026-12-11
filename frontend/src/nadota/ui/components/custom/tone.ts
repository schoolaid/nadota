/**
 * Tonos semánticos del panel y sus clases. Fuente única para Badge, StatusBadge, IconTile,
 * EmptyState, Amount y StatTile: si un tono cambia, cambia aquí.
 * - soft: chip/fondo tintado al 10 % + texto en tinta.
 * - ink:  solo el color de texto/ícono (≥ 4.5:1 sobre card).
 * - inkLg: tinta de cifras grandes (≥ 24px, ≥ 3:1): más viva que `ink`.
 * - fill: relleno sólido + su foreground.
 * - dot:  punto/indicador gráfico.
 * - tile: cuadro del IconTile (tinte + tinta).
 */
export const TONES = ['primary', 'success', 'warning', 'danger', 'info', 'cta', 'neutral'] as const
export type Tone = (typeof TONES)[number]

export interface ToneClasses {
  soft: string
  ink: string
  inkLg: string
  fill: string
  dot: string
  tile: string
}

// Literales completos (no construidos con template strings) para que el escáner de Tailwind los vea.
export const toneClasses: Record<Tone, ToneClasses> = {
  primary: { soft: 'bg-primary/10 text-primary-ink', ink: 'text-primary-ink', inkLg: 'text-primary-ink-lg', fill: 'bg-primary text-primary-foreground', dot: 'bg-primary', tile: 'bg-primary/10 text-primary-ink' },
  success: { soft: 'bg-success/10 text-success-ink', ink: 'text-success-ink', inkLg: 'text-success-ink-lg', fill: 'bg-success text-success-foreground', dot: 'bg-success', tile: 'bg-success/10 text-success-ink' },
  warning: { soft: 'bg-warning/10 text-warning-ink', ink: 'text-warning-ink', inkLg: 'text-warning-ink-lg', fill: 'bg-warning text-warning-foreground', dot: 'bg-warning', tile: 'bg-warning/10 text-warning-ink' },
  danger: { soft: 'bg-destructive/10 text-destructive-ink', ink: 'text-destructive-ink', inkLg: 'text-destructive-ink-lg', fill: 'bg-destructive text-destructive-foreground', dot: 'bg-destructive', tile: 'bg-destructive/10 text-destructive-ink' },
  info: { soft: 'bg-info/10 text-info-ink', ink: 'text-info-ink', inkLg: 'text-info-ink-lg', fill: 'bg-info text-info-foreground', dot: 'bg-info', tile: 'bg-info/10 text-info-ink' },
  cta: { soft: 'bg-cta/10 text-cta-ink', ink: 'text-cta-ink', inkLg: 'text-cta-ink-lg', fill: 'bg-cta text-cta-foreground', dot: 'bg-cta', tile: 'bg-cta/10 text-cta-ink' },
  neutral: { soft: 'bg-muted text-muted-foreground', ink: 'text-muted-foreground', inkLg: 'text-muted-foreground', fill: 'bg-foreground text-background', dot: 'bg-muted-foreground', tile: 'bg-muted text-muted-foreground' },
}

const ALIASES: Record<string, Tone> = {
  default: 'primary', blue: 'primary',
  positive: 'success', green: 'success',
  orange: 'warning', amber: 'warning',
  destructive: 'danger', red: 'danger', error: 'danger',
  purple: 'info', violet: 'info',
  gray: 'neutral', secondary: 'neutral', outline: 'neutral', muted: 'neutral',
}

/** Normaliza un nombre de tono de cualquier dialecto del repo (o del backend) a `Tone`. */
export function toneOf(value: string | null | undefined): Tone {
  if (!value) return 'neutral'
  if ((TONES as readonly string[]).includes(value)) return value as Tone
  return ALIASES[value] ?? 'neutral'
}
