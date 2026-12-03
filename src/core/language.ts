import type { DisplayLanguage, StudyLanguage } from '../catalog/types';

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

export function isStudyLanguage(value: unknown): value is StudyLanguage {
  return value === 'bilingual' || isDisplayLanguage(value);
}

export function normalizeStudyLanguage(value: unknown): StudyLanguage {
  return isStudyLanguage(value) ? value : normalizeLanguage(value);
}

export function examLanguage(value: StudyLanguage): DisplayLanguage {
  return value === 'bilingual' ? 'en' : value;
}

export const EXPLANATION_LANGUAGE_KEY = 'ccprac.v1.explanationLang';

export type ExplanationPreference = DisplayLanguage | 'auto';

export function isExplanationPreference(value: unknown): value is ExplanationPreference {
  return value === 'auto' || isDisplayLanguage(value);
}

export function resolveExplanationLanguage(
  value: unknown,
  uiLanguage: DisplayLanguage,
): DisplayLanguage {
  return isDisplayLanguage(value) ? value : uiLanguage;
}

// Reading mode is independent of the interface and the translation locale.
// The legacy persisted study preference remains the adapter for EN/VI.
export const ORIGINAL_LOCALE = 'en';

export type TranslationLocale = Exclude<DisplayLanguage, typeof ORIGINAL_LOCALE>;

export const TRANSLATION_LOCALES: readonly TranslationLocale[] = ['vi'];

export type ReadingMode = 'original' | 'bilingual' | 'translation';

export function readingMode(language: StudyLanguage): ReadingMode {
  if (language === 'bilingual') return 'bilingual';

  return language === ORIGINAL_LOCALE ? 'original' : 'translation';
}

export function studyLanguage(mode: ReadingMode, locale: TranslationLocale): StudyLanguage {
  return mode === 'original' ? ORIGINAL_LOCALE : mode === 'bilingual' ? 'bilingual' : locale;
}

export function toggleReadingMode(mode: ReadingMode, assisted: Exclude<ReadingMode, 'original'>) {
  return mode === 'original' ? assisted : 'original';
}
