import type {
  QuestionBank,
  ExamSession,
  ExamRunSession,
  ExamResultSession,
  Answers,
} from '../catalog/types';
import {
  contentLanguageKey,
  contentLocales,
  examLanguage,
  scopedStudyLanguage,
  QUESTION_LANGUAGE_KEY,
} from '../core/language';
import { optionOrders } from '../core/question-session.ts';
import { KEY, LS } from '../core/storage.ts';
import { recoverMemorySession } from '../memory/session-journal.ts';
import { normalizeExamDomains } from './sampling.ts';

function loadExam(bank: QuestionBank): ExamSession {
  const c = bank.cert;
  const s = recoverMemorySession(KEY(c, 'exam'), LS.get<ExamSession>(KEY(c, 'exam')));
  if (s) s.domains = normalizeExamDomains(bank, s.domains, s.topic);
  if (s && s.phase === 'intro') return s;
  if (
    s &&
    (s.phase === 'run' || s.phase === 'result') &&
    Array.isArray(s.ids) &&
    s.ids.length &&
    s.ids.every((id) => Object.prototype.hasOwnProperty.call(bank.byId, id))
  ) {
    if (!s.language || !contentLocales(c).includes(s.language))
      s.language = examLanguage(
        scopedStudyLanguage(LS.get(contentLanguageKey(QUESTION_LANGUAGE_KEY, c)), c),
      );
    if (s.flagged !== undefined) {
      s.flagged = Array.isArray(s.flagged)
        ? [...new Set(s.flagged.filter((id) => s.ids.includes(id)))]
        : [];
    }
    s.idx = Math.max(0, Math.min(s.idx || 0, s.ids.length - 1));
    if (s.optionOrders)
      for (const id of s.ids) {
        const order = s.optionOrders[id],
          n = bank.byId[id].o.length;
        if (
          !Array.isArray(order) ||
          order.length !== n ||
          new Set(order).size !== n ||
          !order.every((i) => Number.isInteger(i) && i >= 0 && i < n)
        )
          s.optionOrders[id] = optionOrders([id], bank)[id];
      }
    return s;
  }
  return { phase: 'intro' };
}

const exSel = (session: { ans?: Answers }, id: string) => session.ans?.[id] || [];

const exAnswered = (session: ExamRunSession | ExamResultSession) =>
  session.ids.filter((id) => exSel(session, id).length > 0).length;

export function examProgress(bank: QuestionBank, session: ExamRunSession) {
  const items = session.ids.map((id) => {
    const count = exSel(session, id).length;
    const required = bank.byId[id].m;

    return {
      id,
      m: required,
      cls: count === required ? 'done' : count ? 'partial' : '',
      flagged: (session.flagged ?? []).includes(id),
    };
  });
  const answered = items.filter((item) => item.cls === 'done').length;
  const partial = items.filter((item) => item.cls === 'partial').length;

  return { items, answered, partial, left: items.length - answered };
}

export { loadExam, exSel, exAnswered };
