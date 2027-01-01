import type { Component } from 'vue'
import { createDuoIcon } from './createDuoIcon'

/*
 * Los íconos de área en dos tonos. Los trazos son los de Lucide 0.577 (© Lucide Contributors, licencia ISC,
 * https://lucide.dev/license), copiados aquí para que el dibujo sea el mismo en cada panel aunque usen
 * otra versión. `moveIcon` busca las piezas por su posición: no cambies el orden.
 */

export const DuoLayoutDashboard = createDuoIcon('layout-dashboard', [
  ['rect', { width: '7', height: '9', x: '3', y: '3', rx: '1' }, 'tone'],
  ['rect', { width: '7', height: '5', x: '14', y: '3', rx: '1' }, 'tone'],
  ['rect', { width: '7', height: '9', x: '14', y: '12', rx: '1' }, 'tone'],
  ['rect', { width: '7', height: '5', x: '3', y: '16', rx: '1' }, 'tone'],
])

export const DuoUsers = createDuoIcon('users', [
  ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }, 'tone'],
  ['path', { d: 'M16 3.128a4 4 0 0 1 0 7.744' }],
  ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87' }],
  ['circle', { cx: '9', cy: '7', r: '4' }, 'tone'],
])

// La bolsa de Ventas es la de lucide (`shopping-bag`) y el producto que cae al moverse.
export const DuoBagIn = createDuoIcon('bag-in', [
  ['path', { d: 'M16 10a4 4 0 0 1-8 0' }],
  ['path', { d: 'M3.103 6.034h17.794' }],
  [
    'path',
    { d: 'M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z' },
    'tone',
  ],
  ['rect', { x: '9.4', y: '1', width: '5.2', height: '5.2', rx: '1.3', opacity: '0' }],
])

export const DuoTag = createDuoIcon('tag', [
  [
    'path',
    { d: 'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z' },
    'tone',
  ],
  ['circle', { cx: '7.5', cy: '7.5', r: '.5', fill: 'currentColor' }],
])

export const DuoCalendarClock = createDuoIcon('calendar-clock', [
  ['path', { d: 'M16 14v2.2l1.6 1' }],
  ['path', { d: 'M16 2v4' }],
  ['path', { d: 'M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5' }],
  ['path', { d: 'M3 10h5' }],
  ['path', { d: 'M8 2v4' }],
  ['circle', { cx: '16', cy: '16', r: '6' }, 'tone'],
])

// Las dos últimas: el relleno de la cartera y la moneda que cae al moverse.
export const DuoWallet = createDuoIcon('wallet', [
  [
    'path',
    { d: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1' },
  ],
  ['path', { d: 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4' }],
  ['path', { d: 'M3 5a2 2 0 0 0 2 2h15a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2z' }, 'fill'],
  ['circle', { cx: '11', cy: '3', r: '2.4', opacity: '0' }],
])

export const DuoBookOpen = createDuoIcon('book-open', [
  ['path', { d: 'M12 7v14' }],
  [
    'path',
    { d: 'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z' },
    'tone',
  ],
])

export const DuoChartLine = createDuoIcon('chart-line', [
  ['path', { d: 'M3 3v16a2 2 0 0 0 2 2h16' }],
  ['path', { d: 'm19 9-5 5-4-4-3 3' }],
  ['path', { d: 'M7 13l3-3 4 4 5-5v8H7z' }, 'fill'],
])

export const DuoSettings = createDuoIcon('settings', [
  [
    'path',
    { d: 'M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915' },
    'tone',
  ],
  ['circle', { cx: '12', cy: '12', r: '3' }],
])

export const DuoBuilding2 = createDuoIcon('building-2', [
  ['path', { d: 'M10 12h4' }],
  ['path', { d: 'M10 8h4' }],
  ['path', { d: 'M14 21v-3a2 2 0 0 0-4 0v3' }],
  ['path', { d: 'M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2' }],
  ['path', { d: 'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16' }, 'tone'],
])

export const DuoStore = createDuoIcon('store', [
  ['path', { d: 'M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5' }],
  [
    'path',
    { d: 'M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244' },
    'tone',
  ],
  ['path', { d: 'M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05' }],
])

export const DuoLifeBuoy = createDuoIcon('life-buoy', [
  ['circle', { cx: '12', cy: '12', r: '10' }],
  ['path', { d: 'm4.93 4.93 4.24 4.24' }],
  ['path', { d: 'm14.83 9.17 4.24-4.24' }],
  ['path', { d: 'm14.83 14.83 4.24 4.24' }],
  ['path', { d: 'm9.17 14.83-4.24 4.24' }],
  ['circle', { cx: '12', cy: '12', r: '4' }],
  [
    'path',
    { d: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z', 'fill-rule': 'evenodd' },
    'fill',
  ],
])

export const DuoGift = createDuoIcon('gift', [
  ['path', { d: 'M12 7v14' }],
  ['path', { d: 'M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8' }, 'tone'],
  ['path', { d: 'M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5' }],
  ['rect', { x: '3', y: '7', width: '18', height: '4', rx: '1' }],
])

export const DuoBookOpenCheck = createDuoIcon('book-open-check', [
  ['path', { d: 'M12 21V7' }],
  ['path', { d: 'm16 12 2 2 4-4' }],
  [
    'path',
    { d: 'M22 6V4a1 1 0 0 0-1-1h-5a4 4 0 0 0-4 4 4 4 0 0 0-4-4H3a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6a1 1 0 0 0 1-1v-1.3' },
    'tone',
  ],
])

export const DuoGraduationCap = createDuoIcon('graduation-cap', [
  [
    'path',
    { d: 'M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z' },
    'tone',
  ],
  ['path', { d: 'M22 10v6' }],
  ['path', { d: 'M6 12.5V16a6 3 0 0 0 12 0v-3.5' }],
])

export const DuoBus = createDuoIcon('bus', [
  ['path', { d: 'M8 6v6' }],
  ['path', { d: 'M15 6v6' }],
  ['path', { d: 'M2 12h19.6' }],
  [
    'path',
    { d: 'M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3' },
    'tone',
  ],
  ['circle', { cx: '7', cy: '18', r: '2' }],
  ['path', { d: 'M9 18h5' }],
  ['circle', { cx: '16', cy: '18', r: '2' }],
])

export const DuoShieldCheck = createDuoIcon('shield-check', [
  [
    'path',
    { d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' },
    'tone',
  ],
  ['path', { d: 'm9 12 2 2 4-4' }],
])

export const DuoCalendarDays = createDuoIcon('calendar-days', [
  ['path', { d: 'M8 2v4' }],
  ['path', { d: 'M16 2v4' }],
  ['rect', { width: '18', height: '18', x: '3', y: '4', rx: '2' }, 'tone'],
  ['path', { d: 'M3 10h18' }],
  ['path', { d: 'M8 14h.01' }],
  ['path', { d: 'M12 14h.01' }],
  ['path', { d: 'M16 14h.01' }],
  ['path', { d: 'M8 18h.01' }],
  ['path', { d: 'M12 18h.01' }],
  ['path', { d: 'M16 18h.01' }],
])

export const DuoFileText = createDuoIcon('file-text', [
  [
    'path',
    { d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z' },
    'tone',
  ],
  ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5' }],
  ['path', { d: 'M10 9H8' }],
  ['path', { d: 'M16 13H8' }],
  ['path', { d: 'M16 17H8' }],
])

export const DuoMessageCircle = createDuoIcon('message-circle', [
  [
    'path',
    { d: 'M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719' },
    'tone',
  ],
])

const DRAWN = new Map<string, Component>([
  ['LayoutDashboard', DuoLayoutDashboard],
  ['Users', DuoUsers],
  ['ShoppingBag', DuoBagIn],
  ['Tag', DuoTag],
  ['CalendarClock', DuoCalendarClock],
  ['Wallet', DuoWallet],
  ['BookOpen', DuoBookOpen],
  ['ChartLine', DuoChartLine],
  ['Settings', DuoSettings],
  ['Building2', DuoBuilding2],
  ['Store', DuoStore],
  ['LifeBuoy', DuoLifeBuoy],
  ['Gift', DuoGift],
  ['BookOpenCheck', DuoBookOpenCheck],
  ['GraduationCap', DuoGraduationCap],
  ['Bus', DuoBus],
  ['ShieldCheck', DuoShieldCheck],
  ['CalendarDays', DuoCalendarDays],
  ['FileText', DuoFileText],
  ['MessageCircle', DuoMessageCircle],
])

/** El dibujo en dos tonos de un ícono, por el nombre de lucide que manda el API; `null` si no tiene. */
export const drawnIcon = (name: string | null | undefined): Component | null =>
  DRAWN.get(name ?? '') ?? null
