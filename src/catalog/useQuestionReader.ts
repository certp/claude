import { useEffect, useState } from 'react';

import { TRANSLATION_LOCALES, type TranslationLocale } from '../core/language';
import { readQuestionDisplay } from './question-reader';
import type {
  DisplayLanguage,
  Answers,
  QuestionGrades,
  QuestionView,
  ReadableQuestionBank,
  StudyLanguage,
} from './types';

type ReadState<T> = { bank: ReadableQuestionBank; key: string; value?: T; error?: Error };

type QuestionReadState = ReadState<QuestionView> & {
  scope: string;
  display: string;
  solutionLanguage?: DisplayLanguage;
};

function withoutExplanation(question: QuestionView): QuestionView {
  const visible = { ...question };
  delete visible.e;
  delete visible.tip;
  delete visible.missingExplanation;

  return visible;
}

export function useQuestionReader(
  bank: ReadableQuestionBank,
  id: string | undefined,
  reveal: boolean,
  language: StudyLanguage = 'en',
  explanationLanguage?: DisplayLanguage,
  translationLocale: TranslationLocale = TRANSLATION_LOCALES[0],
) {
  const [attempt, setAttempt] = useState(0);
  const solutionLanguage = reveal ? explanationLanguage : undefined;
  const scope = JSON.stringify([id, reveal]);
  const display = JSON.stringify([language, language === 'bilingual' ? translationLocale : null]);
  const key = JSON.stringify([scope, display, solutionLanguage, attempt]);
  const [state, setState] = useState<QuestionReadState>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void readQuestionDisplay(
      bank.reader,
      id,
      reveal,
      controller.signal,
      language,
      solutionLanguage,
      translationLocale,
    ).then(
      (value) => {
        if (controller.signal.aborted) return;
        setState({ bank, key, scope, display, solutionLanguage, value });
      },
      (error: Error) => {
        if (controller.signal.aborted) return;
        setState((previous) =>
          previous?.bank === bank && previous.scope === scope && previous.value
            ? { ...previous, key, error }
            : { bank, key, scope, display, solutionLanguage, error },
        );
      },
    );

    return () => controller.abort();
  }, [bank, id, reveal, language, translationLocale, solutionLanguage, key, scope, display]);

  // Retain only the same question and reveal scope; never leak a revealed answer
  // into an unrevealed view or retain content from a different question/bank.
  const previous = id && state?.bank === bank && state.scope === scope ? state : undefined;
  const current = previous?.key === key ? previous : undefined;
  const value = previous?.value;
  const changingQuestion = !!value && previous?.display !== display;
  const changingSolution = !!value && reveal && previous?.solutionLanguage !== solutionLanguage;
  const translationError = changingQuestion ? current?.error : undefined;

  return {
    question: value && changingSolution ? withoutExplanation(value) : (value ?? null),
    error: !value || changingSolution ? current?.error : undefined,
    questionLoading: changingQuestion && !current,
    translationError,
    solutionLoading: changingSolution && !current,
    retry: () => setAttempt((value) => value + 1),
  };
}

export function useQuestionGrades(
  bank: ReadableQuestionBank,
  answers: Answers,
): QuestionGrades | null {
  const key = JSON.stringify(answers);
  const [state, setState] = useState<ReadState<QuestionGrades>>();
  useEffect(() => {
    const selected = JSON.parse(key) as Answers;
    if (bank.reader.cachedGrades(selected)) return;
    const controller = new AbortController();
    void bank.reader.grade(selected, controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setState({ bank, key, value });
      },
      (error: Error) => {
        if (!controller.signal.aborted) setState({ bank, key, error });
      },
    );

    return () => controller.abort();
  }, [bank, key]);
  const cached = bank.reader.cachedGrades(answers);
  if (cached) return cached;
  if (state?.bank !== bank || state.key !== key) return null;
  if (state.error) throw state.error;

  return state.value ?? null;
}
