import { BY_ID } from '../catalog/question-bank.js';
import { same, L } from '../core/utils.js';
import { ic } from '../ui/icons.js';
import { appState } from '../core/app-state.js';
import { displayedQuestion } from '../core/question-session.js';
import { exSel } from './exam-session.js';
import { questionHTML, answerTipHTML } from '../ui/question-card.js';

/* BEGIN EXAM REVIEW */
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
function examReviewHTML(c, n, correct, un, reviewedIds, activeReviewId, memoryTagFor=()=> ''){
  if (!appState.reviewFilter) return '';
  const reviewPosition = reviewedIds.indexOf(activeReviewId);
  let reviewCard = '';
  if (activeReviewId) {
    const question = displayedQuestion(BY_ID[c.id][activeReviewId], appState.exam);
    const selected = exSel(activeReviewId);
    const status = examReviewStatus(question, selected);
    const questionNumber = appState.exam.ids.indexOf(activeReviewId) + 1;
    reviewCard = `
      <div class="rv" data-status="${status}">
        <section class="panel qcard">
          ${questionHTML(question, questionNumber, {selected, mode:'review', showResult:true, status, memoryTag:memoryTagFor(activeReviewId)})}
          <div class="hint review-answer"><b>Bạn chọn:</b> ${answerLetters(question, selected)}
            · <b class="answer-right">Đáp án đúng:</b> ${answerLetters(question, question.a)}</div>
          ${question.e||question.tip?`<div class="feedback review-explain">${question.e?`<div class="why rich"><b>Giải thích:</b> ${question.e}</div>`:''}${answerTipHTML(question)}</div>`:''}
        </section>
        <div class="review-pager">
          <button class="btn" id="btn-review-prev" ${reviewPosition===0?'disabled':''}>${ic('arrowL')}Câu trước</button>
          <span>${reviewPosition+1}/${reviewedIds.length} trong bộ lọc</span>
          <button class="btn" id="btn-review-next" ${reviewPosition===reviewedIds.length-1?'disabled':''}>Câu tiếp ${ic('arrowR')}</button>
        </div>
      </div>`;
  }
  const filters = [
    ['all', `Tất cả (${n})`],
    ['correct', `Đúng (${correct})`],
    ['incorrect', `Sai (${n-correct-un})`],
    ['unanswered', `Bỏ trống (${un})`],
    ['missed', `Chưa đúng (${n-correct})`]
  ];
  return `
    <section class="review" id="exam-review" aria-labelledby="review-heading">
      <h3 id="review-heading">Xem lại câu trả lời</h3>
      <div class="review-filters" role="group" aria-label="Lọc câu hỏi theo kết quả">
        ${filters.map(([filter,label]) => `<button type="button" class="review-filter" data-review-filter="${filter}"
          aria-pressed="${appState.reviewFilter===filter}">${label}</button>`).join('')}
      </div>
      ${reviewCard || '<p class="panel review-empty">Không có câu hỏi trong bộ lọc này.</p>'}
    </section>`;
}
/* END EXAM REVIEW */

export { examReviewStatus, examReviewIds, answerLetters, examReviewHTML };
