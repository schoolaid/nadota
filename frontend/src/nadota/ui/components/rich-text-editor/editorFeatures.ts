/** Niveles de título de tiptap (`@tiptap/extension-heading` no es dependencia directa). */
export type Level = 1 | 2 | 3 | 4 | 5 | 6

/** Lo que el editor ofrece (extensiones y botones de la barra). */
export interface EditorFeatures {
  /** `true` cuando vino una lista de etiquetas: StarterKit se configura a mano. */
  restricted: boolean
  headingLevels: Level[]
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  bulletList: boolean
  orderedList: boolean
  blockquote: boolean
  code: boolean
  horizontalRule: boolean
  link: boolean
  image: boolean
  /** La alineación se guarda como `style`, que una lista de etiquetas no deja pasar. */
  align: boolean
}

const FULL: EditorFeatures = {
  restricted: false,
  headingLevels: [1, 2, 3],
  bold: true,
  italic: true,
  underline: true,
  strike: true,
  bulletList: true,
  orderedList: true,
  blockquote: true,
  code: true,
  horizontalRule: true,
  link: true,
  image: true,
  align: true,
}

const HEADING_LEVELS: Level[] = [1, 2, 3, 4, 5, 6]

/**
 * Qué ofrecer según las etiquetas que el backend conserva. `null`/`undefined` = el editor completo
 * de siempre. Con lista, solo lo que sobrevive al limpiado: un botón cuyo resultado el backend
 * borra al guardar confunde (se ve en el editor y desaparece en la tienda).
 */
export function editorFeatures(allowedTags?: readonly string[] | null): EditorFeatures {
  if (!allowedTags) return { ...FULL, headingLevels: [...FULL.headingLevels] }

  const tags = new Set(allowedTags.map((tag) => tag.toLowerCase()))
  const has = (...names: string[]) => names.some((name) => tags.has(name))

  return {
    restricted: true,
    headingLevels: HEADING_LEVELS.filter((level) => tags.has(`h${level}`)),
    bold: has('strong', 'b'),
    italic: has('em', 'i'),
    underline: has('u'),
    strike: has('s', 'strike', 'del'),
    bulletList: tags.has('ul') && tags.has('li'),
    orderedList: tags.has('ol') && tags.has('li'),
    blockquote: has('blockquote'),
    code: has('code'),
    horizontalRule: has('hr'),
    link: has('a'),
    image: has('img'),
    align: false,
  }
}
