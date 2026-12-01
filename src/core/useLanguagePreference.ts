import { useTranslation } from 'react-i18next';

import type { DisplayLanguage } from '../catalog/types';
import { useStorageNotice } from '../ui/StorageNotice';
import { i18n } from './i18n';
import { QUESTION_LANGUAGE_KEY, UI_LANGUAGE_KEY, normalizeLanguage } from './language';
import { LS } from './storage';
import { useStorageSnapshot } from './useStorageSnapshot';

const questionLanguageKeys = [QUESTION_LANGUAGE_KEY];

export function useUiLanguage() {
  const { i18n: instance } = useTranslation('practice', { i18n });
  const report = useStorageNotice();
  const language = normalizeLanguage(instance.resolvedLanguage ?? instance.language);

  function setLanguage(next: DisplayLanguage) {
    if (!LS.set(UI_LANGUAGE_KEY, next)) report('storage.language');
  }

  return [language, setLanguage] as const;
}

export function useQuestionLanguage() {
  const [stored] = useStorageSnapshot(questionLanguageKeys);
  const report = useStorageNotice();
  const language = normalizeLanguage(stored);

  function setLanguage(next: DisplayLanguage) {
    if (!LS.set(QUESTION_LANGUAGE_KEY, next)) report('storage.language');
  }

  return [language, setLanguage] as const;
}
