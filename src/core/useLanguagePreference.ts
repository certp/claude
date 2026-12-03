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
  readingMode,
  studyLanguage,
  toggleReadingMode,
  TRANSLATION_LOCALES,
  type ReadingMode,
  type TranslationLocale,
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
  const preferredMode = readingMode(language);
  const [override, setOverride] = useState<{
    preference: StudyLanguage;
    mode: ReadingMode;
    assisted: Exclude<ReadingMode, 'original'>;
  }>();
  const [translationLocale, setTranslationLocale] = useState<TranslationLocale>(
    TRANSLATION_LOCALES[0],
  );
  const active = override?.preference === language ? override : undefined;
  const mode = active?.mode ?? preferredMode;
  const assisted =
    active?.assisted ?? (preferredMode === 'translation' ? 'translation' : 'bilingual');

  function setMode(next: ReadingMode) {
    setOverride({
      preference: language,
      mode: next,
      assisted: next === 'original' ? assisted : next,
    });
  }

  return {
    language,
    mode,
    translationLocale,
    setTranslationLocale,
    setMode,
    questionLanguage: studyLanguage(mode, translationLocale),
    switchQuestionLanguage: () => setMode(toggleReadingMode(mode, assisted)),
    setLanguage: (next: StudyLanguage) => {
      setPreferredLanguage(next);
      setOverride(undefined);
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
