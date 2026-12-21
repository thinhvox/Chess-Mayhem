import type { TFunction as T } from 'i18next';
import type { ApiError } from '@chess/shared';
import { ApiFailure } from './api.js';

/** The translated message of any failure (REST, socket acknowledgement, network). */
export function errorText(t: T, err: unknown): string {
  if (err instanceof ApiFailure) return t(`errors.${err.code}`, err.params);
  const e = err as Partial<ApiError> | undefined;
  if (e && typeof e.code === 'string') return t(`errors.${e.code}`, { ...e.params });
  return t('errors.INTERNAL_ERROR');
}
