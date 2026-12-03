import { useTranslation } from 'react-i18next';

import type { DisplayLanguage, StudyLanguage } from '../catalog/types';
import { useStorageNotice } from '../ui/StorageNotice';
import { useContentCert } from './ContentLanguageScope';
import { i18n } from './i18n';
import {
  EXPLANATION_LANGUAGE_KEY,
  QUESTION_LANGUAGE_KEY,
  UI_LANGUAGE_KEY,
  examLanguage,
  isExplanationPreference,
  normalizeUiLanguage,
  contentLanguageKey,
  contentLocales,
  scopedStudyLanguage,
  resolveExplanationLanguage,
  type ExplanationPreference,
} from './language';
import { LS } from './storage';
import { useStorageSnapshot } from './useStorageSnapshot';

const questionLanguageKeys = [QUESTION_LANGUAGE_KEY];
const explanationLanguageKeys = [EXPLANATION_LANGUAGE_KEY];
const syntheticQuestionLanguageKeys = [QUESTION_LANGUAGE_KEY + '.synthetic'];
const syntheticExplanationLanguageKeys = [EXPLANATION_LANGUAGE_KEY + '.synthetic'];

export function useUiLanguage() {
  const { i18n: instance } = useTranslation('practice', { i18n });
  const report = useStorageNotice();
  const language = normalizeUiLanguage(instance.resolvedLanguage ?? instance.language);

  function setLanguage(next: DisplayLanguage) {
    if (!LS.set(UI_LANGUAGE_KEY, next)) report('storage.language');
  }

  return [language, setLanguage] as const;
}

export function useStudyQuestionLanguage() {
  const cert = useContentCert();
  const key = contentLanguageKey(QUESTION_LANGUAGE_KEY, cert);
  const [stored] = useStorageSnapshot(
    key === QUESTION_LANGUAGE_KEY ? questionLanguageKeys : syntheticQuestionLanguageKeys,
  );
  const report = useStorageNotice();
  const language = scopedStudyLanguage(stored, cert);

  function setLanguage(next: StudyLanguage) {
    if (!LS.set(key, next)) report('storage.language');
  }

  return [language, setLanguage] as const;
}

export function useQuestionLanguage() {
  const [language, setLanguage] = useStudyQuestionLanguage();

  return [examLanguage(language), setLanguage] as const;
}

export function useExplanationLanguage() {
  const cert = useContentCert();
  const key = contentLanguageKey(EXPLANATION_LANGUAGE_KEY, cert);
  const [stored] = useStorageSnapshot(
    key === EXPLANATION_LANGUAGE_KEY ? explanationLanguageKeys : syntheticExplanationLanguageKeys,
  );
  const [uiLanguage] = useUiLanguage();
  const report = useStorageNotice();
  const preference =
    isExplanationPreference(stored) && (stored === 'auto' || contentLocales(cert).includes(stored))
      ? stored
      : 'auto';
  const language = resolveExplanationLanguage(preference, uiLanguage);

  function setPreference(next: ExplanationPreference) {
    if (!LS.set(key, next)) report('storage.language');
  }

  return [language, preference, setPreference] as const;
}
