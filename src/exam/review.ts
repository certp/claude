import type {
  Question,
  QuestionBank,
  Answers,
  ReviewFilter,
  ReviewStatus,
  QuestionGrades,
} from '../catalog/types';
import { requireGrade } from '../catalog/question-reader';
import { L } from '../core/utils.ts';

function examReviewStatus(selected: string[], correct: boolean): ReviewStatus {
  return !selected.length ? 'unanswered' : correct ? 'correct' : 'incorrect';
}

function examReviewIds(
  ids: string[],
  answers: Answers,
  filter: ReviewFilter,
  grades: QuestionGrades,
) {
  return ids.filter((id) => {
    const selected = Array.isArray(answers?.[id]) ? answers[id] : [];
    const status = examReviewStatus(selected, requireGrade(grades, id));

    return filter === 'all' || (filter === 'missed' ? status !== 'correct' : status === filter);
  });
}

function answerLetters(q: QuestionContent, selected: string[]) {
  return (
    q.o
      .map((option, i) => (selected.includes(option.k) ? L(i) : null))
      .filter(Boolean)
      .join(', ') || 'Không chọn'
  );
}

export { examReviewStatus, examReviewIds, answerLetters };
