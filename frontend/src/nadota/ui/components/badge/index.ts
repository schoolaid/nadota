import type { VariantProps } from "class-variance-authority"
import { cva } from "class-variance-authority"
import { toneClasses } from "@/modules/nadota/ui/components/custom/tone"

export { default as Badge } from "./Badge.vue"

// Chip tintado: fondo al 10 % + tinta, sin borde, 11 px; el mismo patrón que los botones de color.
// El usuario descartó los estados en relleno sólido (2026-10-12). Los nombres viejos
// (default/secondary/destructive) quedan como alias para no tocar a los consumidores.
export const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-md border border-transparent px-2 py-0.5 text-[11px] font-medium leading-4 w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
  {
    variants: {
      variant: {
        primary: toneClasses.primary.soft,
        success: toneClasses.success.soft,
        warning: toneClasses.warning.soft,
        danger: toneClasses.danger.soft,
        info: toneClasses.info.soft,
        cta: toneClasses.cta.soft,
        neutral: toneClasses.neutral.soft,
        outline: "border-border text-foreground [a&]:hover:bg-accent",
        default: toneClasses.primary.soft,
        secondary: toneClasses.neutral.soft,
        destructive: toneClasses.danger.soft,
      },
    },
    defaultVariants: {
      variant: "primary",
    },
  },
)
export type BadgeVariants = VariantProps<typeof badgeVariants>
