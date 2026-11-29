import { BY_ID } from '../catalog/question-bank.js';
import { same, L } from '../core/utils.js';

function examReviewStatus(q, selected){
  return !selected.length ? 'unanswered' : same(selected, q.a) ? 'correct' : 'incorrect';
}
function examReviewIds(cert, ids, answers, filter){
  return ids.filter(id => {
    const selected = Array.isArray(answers?.[id]) ? answers[id] : [];
    const status = examReviewStatus(BY_ID[cert][id], selected);
    return filter==='all' || (filter==='missed' ? status!=='correct' : status===filter);
  });
}
function answerLetters(q, selected){
  return q.o.map((option,i) => selected.includes(option.k) ? L(i) : null).filter(Boolean).join(', ') || 'Không chọn';
}
export { examReviewStatus, examReviewIds, answerLetters };
