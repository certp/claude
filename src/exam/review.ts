import type {
  Question,
  QuestionBank,
  Answers,
  ReviewFilter,
  ReviewStatus,
  QuestionGrades,
} from '../catalog/types';
import { same, L } from '../core/utils.ts';

function examReviewStatus(q: Question, selected: string[], correct?: boolean): ReviewStatus {
  return !selected.length
    ? 'unanswered'
    : (correct ?? same(selected, q.a))
      ? 'correct'
      : 'incorrect';
}

function examReviewIds(
  bank: QuestionBank,
  ids: string[],
  answers: Answers,
  filter: ReviewFilter,
  grades?: QuestionGrades,
) {
  return ids.filter((id) => {
    const selected = Array.isArray(answers?.[id]) ? answers[id] : [];
    const status = examReviewStatus(bank.byId[id], selected, grades?.[id]);

    return filter === 'all' || (filter === 'missed' ? status !== 'correct' : status === filter);
  });
}

function answerLetters(q: Question, selected: string[]) {
  return (
    q.o
      .map((option, i) => (selected.includes(option.k) ? L(i) : null))
      .filter(Boolean)
      .join(', ') || 'Không chọn'
  );
}

export { examReviewStatus, examReviewIds, answerLetters };
