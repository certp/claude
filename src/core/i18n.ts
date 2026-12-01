import { createInstance } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import en from './locales/en.json';
import vi from './locales/vi.json';

import { LANGUAGE_KEY, normalizeLanguage } from './language';
import { LS } from './storage';
import { subscribeStorage } from './useStorageSnapshot';

export const i18n = createInstance();

const resources = { en: { practice: en }, vi: { practice: vi } };

void i18n.use(initReactI18next).init({
  resources,
  lng: normalizeLanguage(LS.get(LANGUAGE_KEY)),
  supportedLngs: ['en', 'vi'],
  fallbackLng: 'en',
  keySeparator: false,
  defaultNS: 'practice',
  initAsync: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export function useUiTranslation() {
  return useTranslation('practice', { i18n });
}

export function translate(key: string, options?: Record<string, unknown>) {
  return i18n.t(key, options);
}

export function synchronizeLanguage() {
  const language = normalizeLanguage(LS.get(LANGUAGE_KEY));
  if (i18n.language !== language) void i18n.changeLanguage(language);
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

if (typeof window !== 'undefined') {
  synchronizeLanguage();
  const unsubscribe = subscribeStorage(synchronizeLanguage);
  import.meta.hot?.dispose(unsubscribe);
}
