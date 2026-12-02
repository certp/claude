import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { DisplayLanguage, StudyLanguage } from '../catalog/types';
import { useStorageNotice } from '../ui/StorageNotice';
import { i18n } from './i18n';
import {
  EXPLANATION_LANGUAGE_KEY,
  QUESTION_LANGUAGE_KEY,
  UI_LANGUAGE_KEY,
  examLanguage,
  isExplanationPreference,
  normalizeLanguage,
  normalizeStudyLanguage,
  resolveExplanationLanguage,
  type ExplanationPreference,
} from './language';
import { LS } from './storage';
import { useStorageSnapshot } from './useStorageSnapshot';

const questionLanguageKeys = [QUESTION_LANGUAGE_KEY];
const explanationLanguageKeys = [EXPLANATION_LANGUAGE_KEY];

export function useUiLanguage() {
  const { i18n: instance } = useTranslation('practice', { i18n });
  const report = useStorageNotice();
  const language = normalizeLanguage(instance.resolvedLanguage ?? instance.language);

  function setLanguage(next: DisplayLanguage) {
    if (!LS.set(UI_LANGUAGE_KEY, next)) report('storage.language');
  }

  return [language, setLanguage] as const;
}

function useQuestionPreference() {
  const [stored] = useStorageSnapshot(questionLanguageKeys);
  const report = useStorageNotice();
  const language = normalizeStudyLanguage(stored);

  function setLanguage(next: StudyLanguage) {
    if (!LS.set(QUESTION_LANGUAGE_KEY, next)) report('storage.language');
  }

  return [language, setLanguage] as const;
}

export function useQuestionLanguage() {
  const [language, setLanguage] = useQuestionPreference();

  return [examLanguage(language), setLanguage] as const;
}

export function useStudyQuestionLanguage() {
  const [language, setPreferredLanguage] = useQuestionPreference();
  const [uiLanguage] = useUiLanguage();
  const [useUi, setUseUi] = useState(false);

  return {
    language,
    questionLanguage: useUi ? uiLanguage : language,
    targetQuestionLanguage: useUi ? language : uiLanguage,
    canSwitchQuestionLanguage: language !== uiLanguage,
    switchQuestionLanguage: () => setUseUi((value) => !value),
    setLanguage: (next: StudyLanguage) => {
      setPreferredLanguage(next);
      setUseUi(false);
    },
  };
}

export function useExplanationLanguage() {
  const [stored] = useStorageSnapshot(explanationLanguageKeys);
  const [uiLanguage] = useUiLanguage();
  const report = useStorageNotice();
  const preference = isExplanationPreference(stored) ? stored : 'auto';
  const language = resolveExplanationLanguage(preference, uiLanguage);

  function setPreference(next: ExplanationPreference) {
    if (!LS.set(EXPLANATION_LANGUAGE_KEY, next)) report('storage.language');
  }

  return [language, preference, setPreference] as const;
}
