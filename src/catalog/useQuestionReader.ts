import { useEffect, useState } from 'react';

import { same } from '../core/utils.ts';
import type { Answers, Question, QuestionBank, QuestionGrades } from './types';

type ReadState<T> = { bank: QuestionBank; key: string; value?: T; error?: Error };

export function useQuestionReader(bank: QuestionBank, id: string | undefined, reveal: boolean) {
  const key = JSON.stringify([id, reveal]);
  const [state, setState] = useState<ReadState<Question>>();
  useEffect(() => {
    if (!bank.reader || !id) return;
    let active = true;
    void bank.reader.get(id, reveal).then(
      (value) => {
        if (active) setState({ bank, key, value });
      },
      (error: Error) => {
        if (active) setState({ bank, key, error });
      },
    );

    return () => {
      active = false;
    };
  }, [bank, id, reveal, key]);
  if (!id) return null;
  if (!bank.reader) return bank.byId[id];
  if (state?.bank !== bank || state.key !== key) return null;
  if (state.error) throw state.error;

  return state.value ?? null;
}

export function useQuestionGrades(bank: QuestionBank, answers: Answers): QuestionGrades | null {
  const key = JSON.stringify(answers);
  const [state, setState] = useState<ReadState<QuestionGrades>>();
  useEffect(() => {
    if (!bank.reader || key === '{}') return;
    let active = true;
    void bank.reader.grade(JSON.parse(key) as Answers).then(
      (value) => {
        if (active) setState({ bank, key, value });
      },
      (error: Error) => {
        if (active) setState({ bank, key, error });
      },
    );

    return () => {
      active = false;
    };
  }, [bank, key]);
  if (!bank.reader)
    return Object.fromEntries(
      Object.entries(answers).map(([id, selected]) => [id, same(selected, bank.byId[id].a)]),
    );
  if (key === '{}') return {};
  if (state?.bank !== bank || state.key !== key) return null;
  if (state.error) throw state.error;

  return state.value ?? null;
}
