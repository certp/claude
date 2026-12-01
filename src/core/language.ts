import type { DisplayLanguage } from '../catalog/types';

// Preserve the existing question-language preference and old backup files.
export const QUESTION_LANGUAGE_KEY = 'ccprac.v1.lang';

export const UI_LANGUAGE_KEY = 'ccprac.v1.uiLang';

export function isDisplayLanguage(value: unknown): value is DisplayLanguage {
  return value === 'en' || value === 'vi';
}

export function normalizeLanguage(value: unknown): DisplayLanguage {
  // Legacy bilingual mode displayed Vietnamese first.
  return value === 'en' ? 'en' : 'vi';
}
