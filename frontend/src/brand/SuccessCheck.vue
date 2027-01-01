<script setup lang="ts">
import './success-check.css'

/**
 * El check de los momentos importantes (un pago aprobado, una orden creada). Ocupa el lugar del ícono
 * en una ventana de éxito que ya existe: es un adorno, lo que pasó lo dice el título.
 */
</script>

<template>
  <svg class="brand-success" viewBox="0 0 150 92" width="150" height="92" fill="none" aria-hidden="true">
    <circle data-shape="dot" cx="34" cy="28" r="10" fill="var(--brand-coral, #F66750)" />
    <path data-shape="drop" d="M106 20c7-7 20-4 22 5 2 8-4 15-12 15-9 0-17-13-10-20z" fill="var(--brand-yellow, #F3BE18)" />
    <path data-shape="left" d="M16 66h22" stroke="var(--brand-blue, #537FF7)" stroke-width="8" stroke-linecap="round" />
    <path data-shape="right" d="M112 64h22" stroke="#7F4FF0" stroke-width="8" stroke-linecap="round" />
    <g class="brand-success__disc">
      <circle cx="75" cy="46" r="31" fill="var(--card)" />
      <circle cx="75" cy="46" r="31" fill="var(--success)" fill-opacity="0.16" />
    </g>
    <circle
      class="brand-success__ring"
      cx="75"
      cy="46"
      r="31"
      pathLength="1"
      stroke="var(--success)"
      stroke-width="3.5"
      transform="rotate(-90 75 46)"
    />
    <path
      class="brand-success__tick"
      d="M62 47l9 9 17-18"
      pathLength="1"
      stroke="var(--success-ink)"
      stroke-width="5.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
