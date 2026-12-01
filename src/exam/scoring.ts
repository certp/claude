import { BLUEPRINTS } from '../catalog/certificates.ts';
import { requireGrade } from '../catalog/question-reader.ts';
import type { QuestionBank, Answers, ExamReport, QuestionGrades } from '../catalog/types';

const passMark = (n: number) => Math.ceil((n * 4) / 5);

/* BEGIN SCORING */
// App-specific training metrics. Never map raw accuracy to Anthropic's scaled score.
function scoreExam(
  bank: QuestionBank,
  ids: string[],
  answers: Answers,
  grades: QuestionGrades,
): ExamReport {
  const cert = bank.cert;
  const domains = BLUEPRINTS[cert].domains.map((d) => ({
    ...d,
    total: 0,
    correct: 0,
    unanswered: 0,
  }));
  const byDomain = new Map(domains.map((d) => [d.id, d]));
  let correct = 0,
    unanswered = 0,
    unclassified = 0;
  for (const id of ids) {
    const question = bank.byId[id];
    if (!question) throw new Error('Question missing from scoring bank: ' + id);
    const selected = Array.isArray(answers?.[id]) ? answers[id] : [];
    // Multiple-answer questions require the exact answer set (no partial credit).
    const right = requireGrade(grades, id);
    if (right) correct++;
    if (selected.length === 0) unanswered++;
    const domain = byDomain.get(question.topic);
    if (!domain) {
      unclassified++;
      continue;
    }
    domain.total++;
    if (right) domain.correct++;
    if (selected.length === 0) domain.unanswered++;
  }
  const total = ids.length;

  return {
    total,
    correct,
    incorrect: total - correct,
    unanswered,
    unclassified,
    accuracy: total ? (correct * 100) / total : 0,
    targetReached: total > 0 && correct >= passMark(total),
    domains: domains.map((d) => ({
      ...d,
      incorrect: d.total - d.correct,
      accuracy: d.total ? (d.correct * 100) / d.total : null,
    })),
  };
}

function weakestDomains(report: ExamReport, limit = 3) {
  return report.domains
    .filter((d) => d.total > 0 && d.accuracy !== null && d.accuracy < 80)
    .sort(
      (a, b) =>
        (a.accuracy ?? 0) - (b.accuracy ?? 0) || b.total - a.total || a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}

const displayScorePercent = (percentage: number) =>
  Number.isInteger(percentage) ? String(percentage) : percentage.toFixed(1);
/* END SCORING */

export { passMark, scoreExam, weakestDomains, displayScorePercent };
