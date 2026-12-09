import type { ResourceField } from './ResourceField';
import type { ResourcePermissions } from './ResourcePermissions';

export interface Resource {
  id: number;
  title: string;
  attributes: ResourceField[];
  permissions?: ResourcePermissions;
  deletedAt?: string | null;
  /**
   * URL para obtener el historial de cambios (action events)
   * @example "/nadota-api/family/resource/1509/action-events"
   */
  actionEventsUrl?: string | null;
  actions?: any[];
}