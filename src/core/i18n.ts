import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { LANGUAGE_KEY, normalizeLanguage } from './language';
import { LS } from './storage';
import { subscribeStorage } from './useStorageSnapshot';

export const i18n = createInstance();

const resources = {
  en: {
    practice: {
      language: 'Language',
      english: 'English',
      vietnamese: 'Tiếng Việt',
      missingExplanation: 'No explanation available in this language.',
    },
  },
  vi: {
    practice: {
      language: 'Ngôn ngữ',
      english: 'English',
      vietnamese: 'Tiếng Việt',
      missingExplanation: 'Chưa có lời giải bằng ngôn ngữ này.',
    },
  },
};

void i18n.use(initReactI18next).init({
  resources,
  lng: normalizeLanguage(LS.get(LANGUAGE_KEY)),
  supportedLngs: ['en', 'vi'],
  fallbackLng: 'en',
  defaultNS: 'practice',
  initAsync: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export function synchronizeLanguage() {
  const language = normalizeLanguage(LS.get(LANGUAGE_KEY));
  if (i18n.language !== language) void i18n.changeLanguage(language);
}

if (typeof window !== 'undefined') {
  const unsubscribe = subscribeStorage(synchronizeLanguage);
  import.meta.hot?.dispose(unsubscribe);
}
