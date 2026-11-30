import { KEY } from '../core/storage.js';
import { same } from '../core/utils.js';
import { optionOrders } from '../core/question-session.js';
import { examCount } from '../catalog/selectors.js';
import { examSelection, scopedExamIds, retryExamIds } from './sampling.js';
import { exSel } from './exam-session.js';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.js';
import { examMemoryEvents } from '../memory/history.js';

/** @returns {import('../catalog/types').ExamRunSession | null} */
export function startExam(bank, session) {
  const cert = bank.cert;
  const scope = examSelection(bank, session.domains, session.topic);
  const size = session.size || 'OFFICIAL';
  const count = examCount(size, scope.total, cert);
  if (!count) return null;
  const ids = scopedExamIds(cert, count, scope);
  return {
    domains: scope.domains,
    size,
    phase: 'run',
    ids,
    ans: {},
    idx: 0,
    start: Date.now(),
    optionOrders: optionOrders(ids, bank),
  };
}
/** @returns {import('../catalog/types').ExamRunSession | null} */
export function retryExam(bank, session, report) {
  const cert = bank.cert;
  if (!session.wrong?.length) return null;
  const clean = ensureMemorySession(KEY(cert, 'exam'), session, report);
  if (!clean) return null;
  const ids = retryExamIds(bank, clean.wrong);
  return {
    domains: clean.domains,
    size: clean.size || '10',
    phase: 'run',
    ids,
    ans: {},
    idx: 0,
    start: Date.now(),
    practice: true,
    optionOrders: optionOrders(ids, bank),
  };
}
/** @returns {import('../catalog/types').ExamIntroSession | null} */
export function retakeExam(cert, session, report) {
  const clean = ensureMemorySession(KEY(cert, 'exam'), session, report);
  if (!clean) return null;
  return { phase: 'intro', domains: clean.domains, size: clean.size || 'OFFICIAL' };
}
/** @returns {import('../catalog/types').ExamResultSession | null} */
export function submitExam(bank, session, report) {
  const cert = bank.cert;
  if (session.phase !== 'run') return null;
  const key = KEY(cert, 'exam'),
    clean = ensureMemorySession(key, session, report);
  if (!clean) return null;
  const wrong = clean.ids.filter((id) => !same(exSel(clean, id), bank.byId[id].a));
  const end = Date.now(),
    next = { ...clean, phase: 'result', end, correct: clean.ids.length - wrong.length, wrong };
  return saveMemoryTransition(
    key,
    next,
    examMemoryEvents(cert, clean.ids, clean.ans, bank.byId, end),
    report,
  );
}
