import { describe, expect, it } from 'vitest'
import { buttonVariants } from '..'

describe('buttonVariants', () => {
  it('base seminegrita con presión', () => {
    const c = buttonVariants()
    expect(c).toContain('font-semibold')
    expect(c).toContain('active:translate-y-px')
    expect(c).toContain('h-9')
  })
  it('tonal, accent y success existen', () => {
    expect(buttonVariants({ variant: 'tonal' })).toContain('bg-primary/10')
    expect(buttonVariants({ variant: 'accent' })).toContain('bg-cta')
    expect(buttonVariants({ variant: 'success' })).toContain('bg-success')
  })
  it('default e ink son la acción principal: rellenas, con sombra dura que se hunde', () => {
    const d = buttonVariants()
    expect(d).toContain('bg-primary text-primary-foreground')
    expect(d).toContain('shadow-offset-sm')
    expect(d).toContain('active:shadow-none')
    const i = buttonVariants({ variant: 'ink' })
    expect(i).toContain('bg-ink text-ink-foreground')
    expect(i).toContain('shadow-offset-sm')
  })
  it('los colores de estado siguen tintados, no sólidos', () => {
    expect(buttonVariants({ variant: 'destructive' })).toContain('bg-destructive/10 text-destructive-ink')
    expect(buttonVariants({ variant: 'accent' })).toContain('bg-cta/10 text-cta-ink')
    expect(buttonVariants({ variant: 'success' })).toContain('bg-success/10 text-success-ink')
    for (const variant of ['destructive', 'accent', 'success'] as const) {
      expect(buttonVariants({ variant })).not.toMatch(/text-(primary|destructive|cta|success)-foreground/)
      expect(buttonVariants({ variant })).not.toContain('shadow-offset')
    }
  })
  it('outline va sobre el color de la card (en oscuro, bg-background lo hundía)', () => {
    const c = buttonVariants({ variant: 'outline' })
    expect(c).toContain('bg-card')
    expect(c).not.toContain('bg-background')
  })
  it('outline es secundaria: borde suave y sin la sombra dura de la principal', () => {
    const c = buttonVariants({ variant: 'outline' })
    expect(c).toContain('border-border-strong')
    expect(c).toContain('hover:border-control-border')
    expect(c).not.toContain('shadow-offset')
  })
  it('field copia el campo de texto, no el botón de acción', () => {
    const c = buttonVariants({ variant: 'field' })
    for (const cls of ['border-input', 'bg-background', 'rounded-md', 'font-normal', 'dark:border-border'])
      expect(c).toContain(cls)
    expect(c).not.toContain('border-control-border')
  })
  it('xs mide h-7', () => {
    expect(buttonVariants({ size: 'xs' })).toContain('h-7')
    expect(buttonVariants({ size: 'icon-xs' })).toContain('size-7')
  })
  it('es casi cuadrado (5px) en todos los tamaños', () => {
    for (const size of ['default', 'xs', 'sm', 'lg', 'icon', 'icon-sm'] as const) {
      const c = buttonVariants({ size })
      expect(c).toContain('rounded-[5px]')
      expect(c).not.toContain('rounded-full')
    }
  })
})
