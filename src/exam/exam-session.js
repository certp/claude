import { KEY, LS } from '../core/storage.js';
import { recoverMemorySession } from '../memory/session-journal.js';
import { normalizeExamDomains } from './sampling.js';
import { optionOrders } from '../core/question-session.js';

/** @returns {import('../catalog/types').ExamSession} */
function loadExam(bank) {
  const c = bank.cert;
  const s = recoverMemorySession(KEY(c, 'exam'), LS.get(KEY(c, 'exam')));
  if (s) s.domains = normalizeExamDomains(bank, s.domains, s.topic);
  if (s && s.phase === 'intro') return s;
  if (
    s &&
    ['run', 'result'].includes(s.phase) &&
    Array.isArray(s.ids) &&
    s.ids.length &&
    s.ids.every((id) => Object.prototype.hasOwnProperty.call(bank.byId, id))
  ) {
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
const exSel = (session, id) => session.ans?.[id] || [];
const exAnswered = (session) => session.ids.filter((id) => exSel(session, id).length > 0).length;

export { loadExam, exSel, exAnswered };
