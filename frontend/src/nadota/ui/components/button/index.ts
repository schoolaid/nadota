import type { VariantProps } from "class-variance-authority"
import { cva } from "class-variance-authority"

export { default as Button } from "./Button.vue"

// Lenguaje Evera: esquinas casi cuadradas (5px) y la acción principal rellena con sombra dura
// periwinkle que se "hunde" al presionar. Jerarquía: default (cobalto) e ink son las acciones
// que mueven el flujo; outline/tonal/ghost son secundarias; destructive/success/accent siguen
// tintados (fondo al 10 % + tinta) para que el color de estado no grite.
// `accent` (coral) ya no es el CTA: el rojo se lee como "peligro", el CTA va en cobalto.
// `outline` (la acción secundaria): borde suave y sombra leve, para que la sombra dura quede solo en la
// principal; al pasar el mouse el borde se oscurece, como los RadioTile. Va sobre bg-card, no
// bg-background: en oscuro el fondo de la página es más oscuro que la card y se veía hundido.
// Foco: borderless variants get a solid 2px ring (>=3:1); only the bordered
// outline variant keeps border-ring + the soft 3px ring.
const solidFocus =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
const borderedFocus = "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
const pressed =
  "shadow-offset-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:shadow-none"

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[5px] text-sm font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          `bg-primary text-primary-foreground hover:bg-primary/90 ${pressed} ${solidFocus}`,
        ink:
          `bg-ink text-ink-foreground hover:bg-ink/90 ${pressed} ${solidFocus}`,
        destructive:
          `bg-destructive/10 text-destructive-ink hover:bg-destructive/15 ${solidFocus}`,
        outline:
          `border border-border-strong bg-card shadow-xs hover:border-control-border hover:bg-muted/60 dark:border-border dark:bg-muted/40 dark:hover:border-control-border dark:hover:bg-muted ${borderedFocus}`,
        secondary:
          `bg-secondary text-secondary-foreground hover:bg-secondary/80 ${solidFocus}`,
        ghost:
          `hover:bg-accent hover:text-accent-foreground ${solidFocus}`,
        link: `text-primary-ink underline-offset-4 hover:underline ${solidFocus}`,
        // Disparador con cara de campo (fecha, hora, color, combobox): mismo borde, fondo y esquinas que
        // Input/SelectTrigger. `outline` es un botón de acción y no combina al lado de un input.
        field:
          `border border-input bg-background rounded-md font-normal active:translate-y-0 dark:border-border dark:hover:bg-muted/50 ${borderedFocus}`,
        tonal: `bg-primary/10 text-primary-ink hover:bg-primary/15 ${solidFocus}`,
        accent: `bg-cta/10 text-cta-ink hover:bg-cta/15 ${solidFocus}`,
        success: `bg-success/10 text-success-ink hover:bg-success/15 ${solidFocus}`,
      },
      size: {
        "default": "h-9 px-4 py-2 has-[>svg]:px-3",
        "xs": "h-7 gap-1 px-2.5 text-xs has-[>svg]:px-2",
        "sm": "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        "lg": "h-10 px-6 has-[>svg]:px-4",
        "icon": "size-9",
        "icon-xs": "size-7",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)
export type ButtonVariants = VariantProps<typeof buttonVariants>
