import type { ReactNode } from 'react';

import type { DisplayQuestion, ReviewStatus } from '#/catalog/types.ts';

import { QuestionChoices } from './question/QuestionChoices.tsx';
import { QuestionHeader } from './question/QuestionHeader.tsx';
import { QuestionStem } from './question/QuestionStem.tsx';

export function QuestionCard({
  question: q,
  number,
  mode,
  selected = [],
  checked = false,
  showResult = false,
  status,
  memoryTag,
  headerAction,
  onSelect,
}: {
  question: DisplayQuestion;
  number: number;
  mode: 'learn' | 'exam' | 'review';
  selected?: string[];
  checked?: boolean;
  showResult?: boolean;
  status?: ReviewStatus;
  memoryTag?: ReactNode;
  headerAction?: ReactNode;
  onSelect?: (key: string) => void;
}) {
  return (
    <>
      <QuestionHeader
        question={q}
        number={number}
        mode={mode}
        status={status}
        memoryTag={memoryTag}
        headerAction={headerAction}
      />
      <QuestionStem question={q} />
      <QuestionChoices
        question={q}
        selected={selected}
        locked={checked || mode === 'review'}
        showResult={showResult}
        onSelect={onSelect}
      />
    </>
  );
}

export { AnswerTip } from './question/AnswerTip.tsx';

export { Explanation } from './question/Explanation.tsx';

export { Feedback } from './question/Feedback.tsx';
