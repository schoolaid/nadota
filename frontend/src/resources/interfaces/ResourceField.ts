import { FieldComponentEnum } from '@/modules/resources/interfaces/FieldComponentEnum.ts'
import type { FieldDependencies } from '@/modules/nadota/types/FieldDependencies'
import type { AnyCreateContext, AttachmentConfig, RelationUrls } from '@/modules/nadota/types/RelationTypes'

type FieldValue = string | number | boolean | object | null | {
  key: string | number;
  label: string | number;
  resource: string;
} | {
  type: string;
  typeLabel: string;
  key: string | number;
  label: string;
  resource: string;
  optionsUrl: string;
} | {
  data: Array<{
    key: string | number;
    fields: ResourceField[];
    permissions?: {
      view: boolean;
      update: boolean;
      delete: boolean;
      forceDelete: boolean;
      restore: boolean;
    };
  }>;
  meta?: {
    total: number;
    hasMore: boolean;
    resource: string;
    fields: Array<{
      key: string;
      name: string;
      sortable: boolean;
    }>;
  };
}

export interface ResourceField {
  key: string;
  label: string;
  name: string;
  type: string;
  disabled: boolean;
  readonly?: boolean;
  id: string;
  component: FieldComponentEnum;
  options?: Array<{ value: any; label: string }>;
  attribute: string;
  relationAttribute: string;
  relationAttributeKey: string;
  placeholder: string;
  required: boolean;
  sortable: boolean;
  searchable: boolean;
  filterable: boolean;
  showOnIndex: boolean;
  showOnDetail: boolean;
  showOnCreation: boolean;
  showOnUpdate: boolean;
  props?: {
    morphIdAttribute?: string;
    morphTypeAttribute?: string;
    data?: never;
    componentPath?: string;
    componentProps?: Record<string, never>;
    componentData?: never;
    options?: Array<{ value: any; label: string }>;
    multiple?: boolean;
    clearable?: boolean;
    [key: string]: unknown;
    lazy?: boolean;
    rounded?: boolean;
    square?: boolean;
    previewSize?: string;
    alt?: string;
    // Relation-specific props
    createContext?: AnyCreateContext;
    attachment?: AttachmentConfig;
    urls?: RelationUrls;
    canCreate?: boolean;
    relationType?: string;
    resource?: string;
  };
  relationType: string;
  rules: string[];
  /** Valor inicial del alta (`->default(...)` del backend); el alta no trae `value`. */
  default?: unknown;
  value: {
    key?: string | number;
    label?: string | number | undefined;
    resource?: string;
    type?: string;
    typeLabel?: string;
    optionsUrl?: string;
    thumbnails?: string;
    vtt?: string;
    url?: string;
    alt?: string;
    name?: string;
    size?: number;
    path?: string;
    downloadUrl?: string;
    isImage?: boolean;
    isVideo?: boolean;
    isAudio?: boolean;
    isDocument?: boolean;
    showPreview?: boolean;
    dimensions? : { width: number; height: number };
    duration?: number;
  };
  apiUrl?: string | null;
  resource?: string | null;
  description?: string | null;
  helpText?: string | null;
  alert?: {
    text: string;
    type: 'info' | 'warning' | 'error' | 'success';
  } | null;
  optionsUrl?: string | null;
  pivotFields?: ResourceField[];
  dependencies?: FieldDependencies;
}