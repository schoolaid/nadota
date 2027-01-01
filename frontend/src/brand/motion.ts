/** Qué se mueve: todo el ícono, una pieza por su posición (dibujos nuestros) o por su trazo (los de lucide). */
type Piece = 'all' | number | { d: string }

interface Step {
  pieces: Piece[]
  frames: Keyframe[]
  duration: number
  delay?: number
  easing?: string
  /** Desde dónde gira o crece: un punto del dibujo o un porcentaje del ícono. Sin él, el centro de la pieza. */
  origin?: [x: number, y: number] | string
}

const OUT = 'cubic-bezier(.2, .8, .2, 1)'
const SPRING = 'cubic-bezier(.34, 1.56, .64, 1)'
const SWAY = 'ease-in-out'

const path = (...values: string[]): Keyframe[] => values.map(transform => ({ transform }))
const appear = (from: string): Keyframe[] => [
  { transform: from, opacity: 0 },
  { transform: 'none', opacity: 1 },
]

/** Un trazo que se dibuja solo. Cuenta con `pathLength="1"`, que se pone al arrancar. */
const STROKE: Keyframe[] = [
  { strokeDasharray: '1 2', strokeDashoffset: 1, opacity: 0 },
  { strokeDasharray: '1 2', strokeDashoffset: 0.97, opacity: 1, offset: 0.03 },
  { strokeDasharray: '1 2', strokeDashoffset: 0, opacity: 1 },
]
const draw = (piece: number, duration: number, delay = 0): Step => ({
  pieces: [piece],
  frames: STROKE,
  duration,
  delay,
  easing: SWAY,
})

/** Lo que cae dentro de algo: aparece arriba, baja y se pierde adentro. */
const drop = (from: number, seen: number, seenAt: number, inside: number, gone: number): Keyframe[] => [
  { transform: `translateY(${from}px)`, opacity: 0 },
  { transform: `translateY(${seen}px)`, opacity: 1, offset: seenAt },
  { transform: `translateY(${inside}px)`, opacity: 1, offset: 0.8 },
  { transform: `translateY(${gone}px)`, opacity: 0 },
]

const HOP: Step[] = [
  { pieces: ['all'], frames: path('none', 'translateY(-2px)', 'none'), duration: 420, easing: SWAY },
]

/** Cada ícono por su nombre de lucide. Dura lo que tarda su gesto: se mueve una vez y queda como estaba. */
const MOVES = new Map<string, Step[]>([
  // Áreas
  [
    'layout-dashboard',
    [0, 1, 2, 3].map(i => ({
      pieces: [i],
      frames: appear('scale(.35)'),
      duration: 420,
      delay: i * 75,
      easing: SPRING,
    })),
  ],
  [
    'users',
    [
      { pieces: [1, 2], frames: appear('translateX(-5px)'), duration: 480, delay: 120 },
      { pieces: [3], frames: path('none', 'translateY(-1.6px)', 'none'), duration: 420, easing: SWAY },
    ],
  ],
  [
    'bag-in',
    [
      { pieces: [3], frames: drop(-9, -6, 0.25, 1, 4), duration: 560, easing: 'ease-in' },
      {
        pieces: ['all'],
        frames: path('none', 'translateY(1.6px) scaleY(.93)', 'none'),
        duration: 320,
        delay: 470,
        origin: '50% 92%',
      },
      draw(0, 360, 540),
    ],
  ],
  [
    'tag',
    [
      {
        pieces: ['all'],
        frames: path('none', 'rotate(-22deg)', 'rotate(14deg)', 'rotate(-7deg)', 'none'),
        duration: 900,
        easing: SWAY,
        origin: '31% 31%',
      },
    ],
  ],
  [
    'calendar-clock',
    [{ pieces: [0], frames: path('rotate(0)', 'rotate(360deg)'), duration: 900, easing: SWAY, origin: [16, 16] }],
  ],
  [
    'wallet',
    [
      { pieces: [3], frames: drop(-7, -4, 0.3, 5, 7), duration: 620, easing: 'ease-in' },
      {
        pieces: ['all'],
        frames: path('none', 'translateY(1.6px)', 'none'),
        duration: 320,
        delay: 520,
        easing: SWAY,
      },
    ],
  ],
  [
    'book-open',
    [
      { pieces: [1], frames: path('scaleX(.12)', 'scaleX(1)'), duration: 560, easing: SPRING, origin: [12, 12] },
      draw(0, 300),
    ],
  ],
  ['chart-line', [draw(1, 700)]],
  [
    'settings',
    [{ pieces: [0], frames: path('rotate(0)', 'rotate(120deg)'), duration: 850, easing: SWAY, origin: [12, 12] }],
  ],
  [
    'building-2',
    [0, 1].map(i => ({ pieces: [i], frames: [{ opacity: 0 }, { opacity: 1 }], duration: 260, delay: i * 150 })),
  ],
  ['store', [{ pieces: [1], frames: appear('translateY(-4px)'), duration: 480 }]],
  [
    'life-buoy',
    [{ pieces: ['all'], frames: path('rotate(0)', 'rotate(360deg)'), duration: 850, easing: SWAY }],
  ],
  [
    'gift',
    [{ pieces: [2, 3], frames: path('none', 'translateY(-3px)', 'none'), duration: 420, easing: SWAY }],
  ],
  ['book-open-check', [draw(1, 340)]],
  [
    'graduation-cap',
    [
      {
        pieces: [1],
        frames: path('rotate(0)', 'rotate(24deg)', 'rotate(-18deg)', 'rotate(10deg)', 'rotate(-4deg)', 'none'),
        duration: 950,
        easing: SWAY,
        origin: [22, 10],
      },
      { pieces: [0, 2], frames: path('none', 'translateY(-1.4px)', 'none'), duration: 420, easing: SWAY },
    ],
  ],
  [
    'bus',
    [
      { pieces: ['all'], frames: path('translateX(-9px)', 'translateX(1px)', 'none'), duration: 720 },
      {
        pieces: [0, 1, 2, 3, 5],
        frames: path(
          'none', 'translateY(-1.2px)', 'none', 'translateY(-.9px)', 'none', 'translateY(-.5px)', 'none',
        ),
        duration: 720,
        easing: SWAY,
      },
    ],
  ],
  [
    'shield-check',
    [{ pieces: ['all'], frames: path('scale(.88)', 'scale(1.06)', 'none'), duration: 420 }, draw(1, 340, 200)],
  ],
  [
    'calendar-days',
    [4, 5, 6, 7, 8, 9].map((piece, i) => ({
      pieces: [piece],
      frames: appear('scale(0)'),
      duration: 260,
      delay: 60 + i * 75,
      easing: SPRING,
    })),
  ],
  ['file-text', [draw(2, 260), draw(3, 260, 150), draw(4, 260, 300)]],
  [
    'message-circle',
    [{ pieces: ['all'], frames: path('scale(.6)', 'scale(1.08)', 'none'), duration: 420, origin: '12% 90%' }],
  ],

  // Acciones: el dibujo es el de la versión de lucide de cada panel
  [
    'download',
    [
      {
        pieces: [{ d: 'M12 15V3' }, { d: 'm7 10 5 5 5-5' }],
        frames: [
          { transform: 'translateY(-8px)', opacity: 0 },
          { transform: 'translateY(1.5px)', opacity: 1, offset: 0.7 },
          { transform: 'none', opacity: 1 },
        ],
        duration: 520,
      },
      {
        pieces: [{ d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
        frames: path('none', 'translateY(1.6px)', 'none'),
        duration: 260,
        delay: 330,
        easing: SWAY,
      },
    ],
  ],
  [
    'send',
    [
      {
        pieces: ['all'],
        frames: [
          { transform: 'none', opacity: 1 },
          { transform: 'translate(-3px, 3px)', opacity: 1, offset: 0.18 },
          { transform: 'translate(20px, -20px)', opacity: 0, offset: 0.5 },
          { transform: 'translate(-14px, 14px)', opacity: 0, offset: 0.52 },
          { transform: 'none', opacity: 1 },
        ],
        duration: 950,
        easing: SWAY,
      },
    ],
  ],
  [
    'trash-2',
    [
      {
        pieces: [{ d: 'M3 6h18' }, { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }],
        frames: path('none', 'translateY(-1.5px) rotate(-20deg)', 'translateY(-1.5px) rotate(-20deg)', 'none'),
        duration: 800,
        easing: SWAY,
        origin: [4, 6],
      },
    ],
  ],
  ['refresh-cw', [{ pieces: ['all'], frames: path('none', 'rotate(360deg)'), duration: 800, easing: SWAY }]],
])

const find = (svg: SVGElement, piece: Piece): SVGElement | null | undefined => {
  if (piece === 'all') return svg
  if (typeof piece === 'number') return svg.children[piece] as SVGElement | undefined
  return svg.querySelector<SVGElement>(`[d="${piece.d}"]`)
}

/** El movimiento de ese dibujo, o nada si no lo conocemos o si le falta una pieza. */
const moveOf = (svg: SVGElement): Step[] | undefined => {
  const name = [...svg.classList].map(c => c.replace(/^lucide-/, '')).find(c => MOVES.has(c))
  const steps = name && MOVES.get(name)
  return steps && steps.every(({ pieces }) => pieces.every(piece => find(svg, piece))) ? steps : undefined
}

const start = (el: SVGElement, { frames, duration, delay = 0, easing = OUT, origin }: Step): Animation => {
  const point = Array.isArray(origin)
  el.style.transformBox = point ? 'view-box' : 'fill-box'
  el.style.transformOrigin = point ? origin.map(n => `${n}px`).join(' ') : (origin ?? 'center')
  if (frames === STROKE) el.setAttribute('pathLength', '1')
  return el.animate(frames, { duration, delay, easing, fill: 'backwards' })
}

const running = new WeakMap<SVGElement, Animation[]>()

/**
 * Mueve un ícono una vez y devuelve lo que arrancó; vacío si no se movió. Con `hop`, un ícono sin
 * movimiento propio da un salto corto.
 */
export function moveIcon(svg: SVGElement, { hop = false }: { hop?: boolean } = {}): Animation[] {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return []
  const steps = moveOf(svg) ?? (hop ? HOP : [])
  if (!steps.length) return []
  running.get(svg)?.forEach(animation => animation.cancel())
  svg.style.overflow = 'visible'
  const started = steps.flatMap(step => step.pieces.map(piece => start(find(svg, piece)!, step)))
  running.set(svg, started)
  return started
}
