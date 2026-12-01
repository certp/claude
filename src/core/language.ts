import type { DisplayLanguage } from '../catalog/types';

export const LANGUAGE_KEY = 'ccprac.v1.lang';

export function isDisplayLanguage(value: unknown): value is DisplayLanguage {
  return value === 'en' || value === 'vi';
}

export function normalizeLanguage(value: unknown): DisplayLanguage {
  // Legacy bilingual mode displayed Vietnamese first.
  return value === 'vi' || value === 'both' ? 'vi' : 'en';
}
