/**
 * Tipos de campos disponibles en Nadota
 * Independiente de cualquier API específica
 */
export enum FieldType {
  // Text inputs
  TEXT = 'text',
  TEXTAREA = 'textarea',
  EMAIL = 'email',
  URL = 'url',
  PASSWORD = 'password',

  // Numeric
  NUMBER = 'number',
  CURRENCY = 'currency',
  /** Número leído como porcentaje (0–100, sin conversión): `Percentage` del paquete PHP. */
  PERCENTAGE = 'percentage',

  // Date/Time
  DATE = 'date',
  TIME = 'time',
  DATETIME = 'datetime',

  // Boolean
  BOOLEAN = 'boolean',
  CHECKBOX = 'checkbox',
  EXISTS = 'exists',

  // Selection
  SELECT = 'select',
  RADIO = 'radio',
  SELECT_MULTIPLE = 'selectMultiple',
  CHECKBOX_LIST = 'checkboxList',
  /**
   * Campo solo de formulario, nunca persistido. Sus opciones vienen de un Resource y su valor sirve
   * para acotar (`scopedBy()`) las opciones de otros campos.
   */
  LOOKUP = 'lookup',

  // Relations
  BELONGS_TO = 'belongsTo',
  BELONGS_TO_MANY = 'belongsToMany',
  HAS_ONE = 'hasOne',
  HAS_MANY = 'hasMany',
  MORPH_TO = 'morphTo',
  MORPH_TO_MANY = 'morphToMany',
  MORPHED_BY_MANY = 'morphedByMany',
  MORPH_MANY = 'morphMany',
  HAS_MANY_THROUGH = 'hasManyThrough',

  // Files
  FILE = 'file',
  IMAGE = 'image',
  /** Varias imágenes en un solo campo (`MultiImage` del paquete PHP). */
  MULTI_IMAGE = 'multiImage',
  SIGNATURE = 'signature',

  // Complex
  JSON = 'json',
  CODE = 'code',
  ARRAY = 'array',
  KEY_VALUE = 'key-value',
  STATUS = 'status',

  // Rich content
  HTML = 'html',
  RICH_TEXT = 'richText',

  // UI
  COLOR = 'color',

  // Special
  HIDDEN = 'hidden',
  CUSTOM = 'custom',
  CUSTOM_COMPONENT = 'customComponent',
  DYNAMIC = 'dynamic',
}

/**
 * Modo de renderizado del field
 * Determina en qué contexto se está mostrando el campo
 */
export enum FieldMode {
  /**
   * Modo tabla/lista - Para mostrar en vistas index
   * Renderizado compacto y optimizado para tablas
   */
  INDEX = 'index',

  /**
   * Modo detalle - Para mostrar en vistas show
   * Renderizado completo con labels y formato elaborado
   */
  SHOW = 'show',

  /**
   * Modo formulario - Para inputs en create/edit
   * Renderizado como campo de formulario editable
   */
  FORM = 'form',

  /**
   * Modo filtro - Para campos de filtrado
   * Renderizado optimizado para filtros
   */
  FILTER = 'filter',
}
