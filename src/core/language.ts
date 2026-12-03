import { PREVIEW_BANK, SYNTHETIC_CERT } from '../catalog/bank-profile';
import type { CertId, DisplayLanguage, StudyLanguage } from '../catalog/types';

// Preserve the existing question-language preference and old backup files.
export const QUESTION_LANGUAGE_KEY = 'ccprac.v1.lang';

export const UI_LANGUAGE_KEY = 'ccprac.v1.uiLang';

export type UiLanguage = 'en' | 'vi';

export const UI_LOCALES: readonly UiLanguage[] = ['en', 'vi'];

export function isUiLanguage(value: unknown): value is UiLanguage {
  return UI_LOCALES.some((locale) => locale === value);
}

export function normalizeUiLanguage(value: unknown): UiLanguage {
  return isUiLanguage(value) ? value : 'vi';
}

export function isDisplayLanguage(value: unknown): value is DisplayLanguage {
  return DISPLAY_LOCALES.some((locale) => locale === value);
}

export function normalizeLanguage(value: unknown): DisplayLanguage {
  // Legacy bilingual mode displayed Vietnamese first.
  return isDisplayLanguage(value) ? value : 'vi';
}

export function isStudyLanguage(value: unknown): value is StudyLanguage {
  return isDisplayLanguage(value) || bilingualLocale(value) !== undefined;
}

export function normalizeStudyLanguage(value: unknown): StudyLanguage {
  const locale = bilingualLocale(value);
  if (locale) return bilingualStudyLanguage(locale);

  return isDisplayLanguage(value) ? value : normalizeLanguage(value);
}

export function examLanguage(value: StudyLanguage): DisplayLanguage {
  return isDisplayLanguage(value) ? value : ORIGINAL_LOCALE;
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

// Register only locales with available content. Keep the legacy bilingual value
// for EN + VI; additional pairs have their own stable persisted identifier.
export const ORIGINAL_LOCALE = 'en';

declare const __SYNTHETIC_BANK__: boolean;

export const DISPLAY_LOCALES: readonly DisplayLanguage[] =
  (typeof __SYNTHETIC_BANK__ !== 'undefined' && __SYNTHETIC_BANK__) || PREVIEW_BANK
    ? ['en', 'vi', 'ja']
    : UI_LOCALES;

export type TranslationLocale = Exclude<DisplayLanguage, typeof ORIGINAL_LOCALE>;

export const TRANSLATION_LOCALES = DISPLAY_LOCALES.filter(
  (locale): locale is TranslationLocale => locale !== ORIGINAL_LOCALE,
);

export const LOCALE_LABELS: Record<DisplayLanguage, string> = {
  en: 'English',
  vi: 'Tiếng Việt',
  ja: '日本語',
};

export function bilingualStudyLanguage(locale: TranslationLocale): StudyLanguage {
  return locale === 'vi' ? 'bilingual' : `bilingual:${locale}`;
}

export function bilingualLocale(value: unknown): TranslationLocale | undefined {
  return TRANSLATION_LOCALES.find(
    (locale) => value === bilingualStudyLanguage(locale) || value === `bilingual:${locale}`,
  );
}

export function contentLocales(cert?: CertId): readonly DisplayLanguage[] {
  return PREVIEW_BANK && cert !== SYNTHETIC_CERT ? UI_LOCALES : DISPLAY_LOCALES;
}

export function contentLanguageKey(key: string, cert?: CertId) {
  return PREVIEW_BANK && cert === SYNTHETIC_CERT ? key + '.synthetic' : key;
}

export function scopedStudyLanguage(value: unknown, cert?: CertId): StudyLanguage {
  const language = normalizeStudyLanguage(value);
  const locale = bilingualLocale(language) ?? examLanguage(language);

  return contentLocales(cert).includes(locale) ? language : 'vi';
}
