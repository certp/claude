import { useEffect, useState } from 'react';

import { hasSolution } from './question-reader';
import type {
  DisplayLanguage,
  Answers,
  QuestionGrades,
  QuestionView,
  ReadableQuestionBank,
} from './types';

type ReadState<T> = { bank: ReadableQuestionBank; key: string; value?: T; error?: Error };

export function useQuestionReader(
  bank: ReadableQuestionBank,
  id: string | undefined,
  reveal: boolean,
  language: DisplayLanguage = 'en',
  explanationLanguage?: DisplayLanguage,
) {
  const [attempt, setAttempt] = useState(0);
  const solutionLanguage = reveal ? explanationLanguage : undefined;
  const key = JSON.stringify([id, reveal, language, solutionLanguage, attempt]);
  const [state, setState] = useState<ReadState<QuestionView>>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void bank.reader.get(id, reveal, controller.signal, language, solutionLanguage).then(
      (value) => {
        if (controller.signal.aborted) return;
        if (value.id !== id || hasSolution(value) !== reveal) {
          setState({ bank, key, error: new Error('Invalid question response') });
          return;
        }
        setState({ bank, key, value });
      },
      (error: Error) => {
        if (!controller.signal.aborted) setState({ bank, key, error });
      },
    );

    return () => controller.abort();
  }, [bank, id, reveal, language, solutionLanguage, key]);
  const current = id && state?.bank === bank && state.key === key ? state : undefined;

  return {
    question: current?.value ?? null,
    error: current?.error,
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
