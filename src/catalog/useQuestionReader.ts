import { useEffect, useState } from 'react';

import { hasSolution } from './question-reader';
import type { QuestionPresentation } from './question-surface';
import { describeWorkerQuestion } from './question-worker-client';
import type {
  DisplayLanguage,
  Answers,
  QuestionGrades,
  ReadableQuestionBank,
  StudyLanguage,
} from './types';

type ReadState<T> = { bank: ReadableQuestionBank; key: string; value?: T; error?: Error };

type QuestionReadState = ReadState<QuestionPresentation> & { scope: string };

function withoutExplanation(question: QuestionPresentation): QuestionPresentation {
  return { ...question, hasExplanation: false, tipInfo: undefined, missingExplanation: undefined };
}

async function readProtectedDisplay(
  bank: ReadableQuestionBank,
  id: string,
  reveal: boolean,
  language: StudyLanguage,
  explanationLanguage: DisplayLanguage | undefined,
  signal: AbortSignal,
): Promise<QuestionPresentation> {
  const primaryLanguage = language === 'bilingual' ? 'en' : language;
  const primary = await describeWorkerQuestion(
    bank.cert,
    id,
    reveal,
    primaryLanguage,
    explanationLanguage,
    signal,
  );
  signal.throwIfAborted();
  if (
    primary.kind !== 'protected' ||
    primary.id !== id ||
    primary.language !== primaryLanguage ||
    hasSolution(primary) !== reveal
  ) {
    throw new Error('Invalid question response');
  }
  if (language !== 'bilingual') return primary;
  const secondary = await describeWorkerQuestion(bank.cert, id, false, 'vi', undefined, signal);
  signal.throwIfAborted();
  const keys = new Set(secondary.o.map(({ k }) => k));
  if (
    secondary.kind !== 'protected' ||
    secondary.id !== id ||
    secondary.language !== 'vi' ||
    hasSolution(secondary) ||
    secondary.m !== primary.m ||
    secondary.o.length !== primary.o.length ||
    keys.size !== primary.o.length ||
    primary.o.some(({ k }) => !keys.has(k))
  ) {
    throw new Error('Invalid question translation');
  }

  return { ...primary, bilingual: true };
}

export function useQuestionReader(
  bank: ReadableQuestionBank,
  id: string | undefined,
  reveal: boolean,
  language: StudyLanguage = 'en',
  explanationLanguage?: DisplayLanguage,
) {
  const [attempt, setAttempt] = useState(0);
  const solutionLanguage = reveal ? explanationLanguage : undefined;
  const scope = JSON.stringify([id, language]);
  const key = JSON.stringify([scope, reveal, solutionLanguage, attempt]);
  const [state, setState] = useState<QuestionReadState>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void readProtectedDisplay(bank, id, reveal, language, solutionLanguage, controller.signal).then(
      (value) => {
        if (controller.signal.aborted) return;
        setState({ bank, key, scope, value });
      },
      (error: Error) => {
        if (controller.signal.aborted) return;
        setState((previous) => ({
          bank,
          key,
          scope,
          error,
          value:
            reveal && previous?.bank === bank && previous.scope === scope && previous.value
              ? withoutExplanation(previous.value)
              : undefined,
        }));
      },
    );

    return () => controller.abort();
  }, [bank, id, reveal, language, solutionLanguage, key, scope]);
  const current = id && state?.bank === bank && state.key === key ? state : undefined;
  // Keep the same question and its mounted surfaces while revealing the answer or
  // changing the solution locale. Never reuse a revealed view for a hidden request.
  // Never render an old explanation or tip while the requested locale is loading.
  const previous =
    !current && reveal && id && state?.bank === bank && state.scope === scope && state.value
      ? withoutExplanation(state.value)
      : undefined;

  return {
    question: current?.value ?? previous ?? null,
    error: current?.error,
    solutionLoading: previous !== undefined,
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
