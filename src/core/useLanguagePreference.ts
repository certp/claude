import { useTranslation } from 'react-i18next';

import type { DisplayLanguage } from '../catalog/types';
import { useStorageNotice } from '../ui/StorageNotice';
import { i18n } from './i18n';
import { LANGUAGE_KEY, normalizeLanguage } from './language';
import { LS } from './storage';

export function useLanguagePreference() {
  const { i18n: instance } = useTranslation('practice', { i18n });
  const report = useStorageNotice();
  const language = normalizeLanguage(instance.resolvedLanguage ?? instance.language);

  function setLanguage(next: DisplayLanguage) {
    if (!LS.set(LANGUAGE_KEY, next)) report('Không thể lưu cài đặt ngôn ngữ.');
  }

  return [language, setLanguage] as const;
}
