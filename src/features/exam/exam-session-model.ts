import { requireGrade } from '#/catalog/question-reader.ts';
import { examCount } from '#/catalog/selectors.ts';
import type {
  DisplayLanguage,
  ExamIntroSession,
  ExamResultSession,
  ExamRunSession,
  ExamSession,
  QuestionBank,
  QuestionGrades,
} from '#/catalog/types.ts';
import { optionOrders } from '#/core/question-session.ts';

import { examSelection, retryExamIds, scopedExamIds } from './sampling.ts';

// Exam phase guards live with the transitions, rather than in React handlers.
export class ExamSessionModel {
  constructor(private readonly state: ExamSession) {}

  withDomains(domains: string[]): ExamSession | null {
    if (this.state.phase !== 'intro') return null;
    const { topic: _legacy, ...settings } = this.state;

    return { ...settings, domains };
  }

  withSize(size: string): ExamSession | null {
    return this.state.phase === 'intro' ? { ...this.state, size } : null;
  }

  clearAnswer(id: string): ExamSession | null {
    if (this.state.phase !== 'run') return null;
    const { [id]: _answer, ...ans } = this.state.ans;

    return { ...this.state, ans };
  }

  toggleFlag(id: string): ExamSession | null {
    if (this.state.phase !== 'run') return null;
    const flags = this.state.flagged ?? [];

    return {
      ...this.state,
      flagged: flags.includes(id) ? flags.filter((flag) => flag !== id) : [...flags, id],
    };
  }

  start(bank: QuestionBank, language?: DisplayLanguage): ExamRunSession | null {
    const scope = examSelection(bank, this.state.domains, this.state.topic);
    const size = this.state.size || 'OFFICIAL';
    const count = examCount(size, scope.total, bank.cert);
    if (!count) return null;
    const ids = scopedExamIds(bank.cert, count, scope);

    return {
      domains: scope.domains,
      size,
      phase: 'run',
      ...(language ? { language } : {}),
      ids,
      ans: {},
      idx: 0,
      start: Date.now(),
      optionOrders: optionOrders(ids, bank),
    };
  }

  retry(bank: QuestionBank, language?: DisplayLanguage): ExamRunSession | null {
    const s = this.state;
    if (s.phase !== 'result' || !s.wrong?.length) return null;
    const ids = retryExamIds(bank, s.wrong);

    return {
      domains: s.domains,
      size: s.size || '10',
      phase: 'run',
      ...(language ? { language } : {}),
      ids,
      ans: {},
      idx: 0,
      start: Date.now(),
      practice: true,
      optionOrders: optionOrders(ids, bank),
    };
  }

  retake(): ExamIntroSession {
    return { phase: 'intro', domains: this.state.domains, size: this.state.size || 'OFFICIAL' };
  }

  submit(grades: QuestionGrades, submittedAt: number): ExamResultSession | null {
    const s = this.state;
    if (s.phase !== 'run') return null;
    const wrong = s.ids.filter((id) => !requireGrade(grades, id));

    return {
      ...s,
      phase: 'result',
      end: Math.max(s.start, submittedAt),
      correct: s.ids.length - wrong.length,
      wrong,
    };
  }
}
