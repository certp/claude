import { QUESTION_COUNTS, loadQuestionBank } from '../catalog/question-bank.js';
import { CERTS } from '../catalog/certificates.js';
import { LS, KEY } from '../core/storage.js';
import { $ } from '../core/utils.js';
import { ic } from '../ui/icons.js';
import { stopTimer } from '../core/timer.js';
import { go } from '../core/router.js';
import { showBankLoading, showBankError } from '../ui/bank-status.js';
import { memoryDataHTML, bindMemoryData } from '../backup/backup-panel.js';

async function startCourse(cert){
  const startingHash = location.hash;
  showBankLoading();
  try {
    await loadQuestionBank(cert);
  } catch (error) {
    if (location.hash === startingHash)
      showBankError(cert, error, () => startCourse(cert));
    return;
  }
  // Ignore an outdated click if the user navigated away during loading.
  if (location.hash !== startingHash) return;
  // The route restores its existing learning session; opening a course is not a reset.
  go(`#/${cert}/learn`);
}
function renderHome(){
  stopTimer();
  document.title = 'Claude Cert Practice';
  $('#app').innerHTML = `<div class="home">
    <span class="eyebrow">Practice • Offline</span>
    <h1>Luyện thi <span>Claude Certification</span></h1>
    <p class="lead">Chọn một chứng chỉ để bắt đầu. Học từng câu với giải thích chi tiết, hoặc chọn số câu để thi thử.</p>
    <div class="cards">${CERTS.map(c => {
      const n = QUESTION_COUNTS[c.id], ls = LS.get(KEY(c.id,'learn'));
      const done = ls && ls.checked ? Object.keys(ls.checked).length : 0;
      const pct = Math.round(done/n*100);
      return `<button class="cert-card" style="--accent:${c.accent}" data-cert="${c.id}">
        <div class="badge">${c.code}</div>
        <div><h2>${c.name}</h2></div><div class="sub">${c.sub}</div>
        <div class="desc">${c.desc}</div>
        <div><div class="bar"><i style="width:${pct}%"></i></div></div>
        <div class="meta"><span><b>${n}</b> câu hỏi${done?` • Đã học <b>${done}</b>`:''}</span><span class="go">${ls?.order?.length?'Tiếp tục':'Bắt đầu'} ${ic('arrowR')}</span></div>
      </button>`;}).join('')}</div>${memoryDataHTML()}</div>`;
  $('#app').querySelectorAll('[data-cert]').forEach(b => b.onclick = () => startCourse(b.dataset.cert));
  bindMemoryData(renderHome);
}

export { renderHome, startCourse };
