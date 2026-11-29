import { BY_ID } from '../catalog/question-bank.js';
import { BLUEPRINTS, certById } from '../catalog/certificates.js';
import { selectExamSize, examCount } from '../catalog/selectors.js';
import { KEY } from '../core/storage.js';
import { examMemoryEvents } from '../memory/history.js';
import { memoryTagHTML } from '../memory/memory-view.js';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.js';
import { $, same, fmtTime } from '../core/utils.js';
import { appState } from '../core/app-state.js';
import { startTimer, stopTimer } from '../core/timer.js';
import { optionOrders, displayedQuestion } from '../core/question-session.js';
import { exSel, exAnswered, saveExam } from './exam-session.js';
import { normalizeExamDomains, examSelection, examDomainQuotas, scopedExamIds, retryExamIds, examDomainPicker } from './sampling.js';
import { passMark, scoreExam, weakestDomains, displayScorePercent } from './scoring.js';
import { examReviewStatus, examReviewIds, examReviewHTML } from './review.js';
import { ic } from '../ui/icons.js';
import { topbar, bindTop, scrollToQuestion } from '../ui/shell.js';
import { questionHTML, mapHTML, toggleSel } from '../ui/question-card.js';
import { confirmBox } from '../ui/modal.js';

function renderExam(){
  stopTimer();
  const c = certById(appState.route.cert);
  if (appState.exam.phase === 'intro') return renderExamIntro(c);
  if (appState.exam.phase === 'result') return renderExamResult(c);
  const actions = `<span class="timer">${ic('clock')}<span id="timer">00:00</span></span>
    <button class="btn primary" id="btn-submit">${ic('send')}Nộp bài</button>`;
  $('#app').innerHTML = topbar(c, actions) + `<div class="layout" style="--accent:${c.accent}">
    <aside class="panel side">
      <h3>Danh sách câu hỏi <span id="side-count"></span></h3>
      <div id="map-slot"></div>
      <div class="legend"><span><i style="background:var(--ok)"></i>Đã chọn</span><span><i style="background:var(--gray)"></i>Chưa làm</span><span><i style="background:var(--warn);width:12px;height:12px;border-radius:99px"></i>Nhiều đáp án</span></div>
    </aside>
    <main class="main"><div class="main" id="main-slot"></div></main></div>`;
  bindTop();
  $('#btn-submit').onclick = submitExam;
  const tick = () => { const t = $('#timer'); if (t) t.textContent = fmtTime((Date.now()-appState.exam.start)/1000); };
  startTimer(tick);
  paintExam();
}
function paintExam(){
  const id = appState.exam.ids[appState.exam.idx], q = displayedQuestion(BY_ID[appState.route.cert][id], appState.exam), n = appState.exam.ids.length, sel = exSel(id);
  const items = appState.exam.ids.map(i => ({m: BY_ID[appState.route.cert][i].m, cls: exSel(i).length ? 'done' : ''}));
  $('#map-slot').innerHTML = mapHTML(items, appState.exam.idx);
  const ans = exAnswered();
  $('#side-count').textContent = `${ans}/${n}`;
  $('#main-slot').innerHTML = `
    <div class="stats"><span class="chip"><i style="background:var(--ok)"></i>Đã làm ${ans}</span>
      <span class="chip"><i style="background:var(--gray-ink)"></i>Chưa làm ${n-ans}</span></div>
    <div class="progress"><i style="width:${ans/n*100}%"></i></div>
    <section class="panel qcard">
      ${questionHTML(q, appState.exam.idx+1, {selected:sel, mode:'exam'})}
      ${q.m>1?`<div class="hint">Đã chọn ${sel.length}/${q.m}</div>`:''}
      <div class="qfoot">
        <button class="btn" id="btn-prev" ${appState.exam.idx===0?'disabled':''}>${ic('arrowL')}Câu trước</button>
        <button class="btn primary" id="btn-next" ${appState.exam.idx===n-1?'disabled':''}>Câu tiếp ${ic('arrowR')}</button>
      </div>
    </section>`;
  document.querySelectorAll('#main-slot [data-opt]').forEach(b => b.onclick = () => {
    appState.exam.ans[id] = toggleSel(q, exSel(id), b.dataset.opt); saveExam(); paintExam();
  });
  const set = (s, f) => { const e=$(s); if (e) e.onclick=f; };
  set('#btn-prev', () => examGo(appState.exam.idx-1)); set('#btn-next', () => examGo(appState.exam.idx+1));
  document.querySelectorAll('#map-slot [data-go]').forEach(b => b.onclick = () => examGo(+b.dataset.go));
}
function examGo(i){ if (i<0||i>=appState.exam.ids.length) return; appState.exam.idx=i; saveExam(); paintExam(); scrollToQuestion(); }
function startRetryExam(){
  if (!appState.exam.wrong || !appState.exam.wrong.length) return;
  const clean=ensureMemorySession(KEY(appState.route.cert,'exam'),appState.exam);
  if(!clean)return;
  appState.exam=clean;
  appState.exam = {domains:appState.exam.domains, size:appState.exam.size || '10', phase:'run', ids: retryExamIds(appState.route.cert,appState.exam.wrong), ans:{}, idx:0, start:Date.now(), practice:true};
  appState.exam.optionOrders = optionOrders(appState.exam.ids, appState.route.cert);
  appState.reviewFilter = appState.reviewId = null; saveExam(); renderExam(); window.scrollTo(0,0);
}
function startExam(){
  const scope = examSelection(appState.route.cert,appState.exam.domains,appState.exam.topic);
  const size = appState.exam.size || 'OFFICIAL';
  const count = examCount(size,scope.total,appState.route.cert);
  if(!count) return;
  const picked = scopedExamIds(appState.route.cert,count,scope);
  appState.exam = {domains:scope.domains, size, phase:'run', ids:picked, ans:{}, idx:0, start:Date.now()};
  appState.exam.optionOrders = optionOrders(appState.exam.ids, appState.route.cert);
  appState.reviewFilter = appState.reviewId = null; saveExam(); renderExam(); window.scrollTo(0,0);
}
async function submitExam(){
  if(appState.exam?.phase!=='run')return;
  const attempt=appState.exam,cert=appState.route.cert;
  const n = appState.exam.ids.length, ans = exAnswered(), left = n-ans;
  const ok = await confirmBox({title:'Nộp bài thi?',
    text: left ? `Bạn còn <b>${left}</b> câu chưa làm (Đã làm ${ans}/${n}). Các câu chưa làm sẽ bị tính là sai.<br>Bạn có chắc chắn muốn nộp bài?` : `Bạn đã trả lời đủ ${n}/${n} câu.<br>Bạn có chắc chắn muốn nộp bài?`,
    ok:'Nộp bài', cancel:'Làm tiếp'});
  if (!ok || appState.exam!==attempt || appState.route.cert!==cert || appState.route.mode!=='exam' || appState.exam.phase!=='run') return;
  const wrong = appState.exam.ids.filter(id => !same(exSel(id), BY_ID[cert][id].a));
  const key=KEY(cert,'exam'),clean=ensureMemorySession(key,appState.exam);
  if(!clean)return;
  const end=Date.now(), next={...clean,phase:'result',end,correct:n-wrong.length,wrong};
  const saved=saveMemoryTransition(key,next,examMemoryEvents(cert,appState.exam.ids,appState.exam.ans,BY_ID[cert],end));
  if(!saved)return;
  appState.exam=saved;
  appState.reviewFilter = appState.reviewId = null; renderExam(); window.scrollTo(0,0);
}
function renderExamIntro(c){
  const choice = appState.exam.size || 'OFFICIAL';
  const scope = examSelection(c.id,appState.exam.domains,appState.exam.topic);
  const {total,domains,all} = scope;
  const n = examCount(choice,total,c.id);
  const quota = examDomainQuotas(c.id,n,scope);
  const distribution = n ? `<details class="blueprint-distribution" ${all?'':'open'}><summary>Phân bổ ${n} câu theo domain</summary>
    <ul>${BLUEPRINTS[c.id].domains.filter(d=>domains.includes(d.id)).map(d=>`<li>D${d.id.slice(1)} · ${d.vi}: ${quota[d.id]} câu</li>`).join('')}</ul></details>` : '';
  $('#app').innerHTML = topbar(c, '') + `<div class="layout single" style="--accent:${c.accent}"><main class="main">
    <section class="panel hero">
      <div class="badge" style="background:${c.accent}">${c.code}</div>
      <h2>Thi thử ${c.name}</h2>
      ${examDomainPicker(c.id,scope)}
      ${selectExamSize(choice,c.id,all)}
      <p role="status">${!n
        ? 'Chọn ít nhất một domain có câu hỏi để bắt đầu thi.'
        : n===total
          ? `Dùng toàn bộ ${total} câu trong các domain đã chọn; tỷ lệ theo ngân hàng câu hỏi.`
          : domains.length===1
            ? `Thi riêng domain đã chọn: ${n}/${total} câu ngẫu nhiên.`
            : all
              ? `Chọn ngẫu nhiên ${n} câu theo trọng số của Anthropic (blueprint trước 07/12/2026).`
              : `Trộn ${n} câu từ ${domains.length} domain theo trọng số tương đối; mỗi domain có ít nhất một câu khi đủ số lượng. Đây là bài luyện tập tùy chỉnh.`}</p>
      ${distribution}
      <p class="sub">Mục tiêu 80% chỉ dùng để tự đánh giá khi luyện tập. Anthropic chấm theo scaled score và không công bố công thức quy đổi từ tỷ lệ đúng.</p>
      <p class="sub"><a href="${BLUEPRINTS[c.id].source}" target="_blank" rel="noopener noreferrer">Exam Guide chính thức (November 2026)</a></p>
      <div class="rules">
        <div class="rule" style="--accent:${c.accent}"><b>${n}</b><span>câu hỏi ngẫu nhiên</span></div>
        <div class="rule" style="--accent:${c.accent}"><b>≥ ${passMark(n)}</b><span>câu đúng theo mục tiêu luyện tập</span></div>
        <div class="rule" style="--accent:${c.accent}"><b>80%</b><span>Mục tiêu luyện tập (không phải điểm chuẩn Anthropic)</span></div>
      </div>
      <button class="btn primary lg" id="btn-start" ${n?'':'disabled'} style="background:${c.accent};border-color:${c.accent}">${ic('play')}Bắt đầu thi</button>
    </section></main></div>`;
  const setDomains = (ids, focus) => {
    appState.exam.domains = ids;
    delete appState.exam.topic;
    saveExam(); renderExamIntro(c);
    $(focus)?.focus();
  };
  document.querySelectorAll('[data-exam-domain]').forEach(input => {
    input.onchange = () => {
      const id = input.dataset.examDomain;
      setDomains(input.checked ? [...domains,id] : domains.filter(d=>d!==id), `[data-exam-domain="${id}"]`);
    };
  });
  $('#exam-select-all').onclick = () => setDomains(normalizeExamDomains(c.id), '#exam-select-all');
  $('#exam-clear-all').onclick = () => setDomains([], '#exam-clear-all');
  $('#question-count').onchange = e => {
    appState.exam.size = e.target.value;
    saveExam(); renderExamIntro(c);
  };
  bindTop(); $('#btn-start').onclick = startExam;
}
function renderExamResult(c){
  // Compute the report from the submitted answer set, including legacy saved exams.
  const report = scoreExam(c.id, appState.exam.ids, appState.exam.ans);
  const n = report.total, correct = report.correct, practice = !!appState.exam.practice;
  const passed = practice ? correct === n : report.targetReached;
  const wrongIds = appState.exam.ids.filter(id => !same(exSel(id), BY_ID[c.id][id].a));
  const un = report.unanswered;
  const reviewedIds = appState.reviewFilter ? examReviewIds(c.id, appState.exam.ids, appState.exam.ans, appState.reviewFilter) : [];
  const activeReviewId = reviewedIds.includes(appState.reviewId) ? appState.reviewId : reviewedIds[0];
  const reviewHTML = examReviewHTML(c, n, correct, un, reviewedIds, activeReviewId,id=>memoryTagHTML(c.id,id));
  const pct = report.accuracy / 100, R = 76, C = 2*Math.PI*R;
  const items = appState.exam.ids.map(id => {
    const status = examReviewStatus(BY_ID[c.id][id], exSel(id));
    return {m: BY_ID[c.id][id].m, cls: status==='unanswered' ? '' : status==='correct' ? 'done' : 'bad'};
  });
  const col = passed ? 'var(--ok)' : 'var(--bad)';
  const weak = weakestDomains(report);
  const domainCards = report.domains.filter(d => d.total > 0).map(d => `
    <div class="domain-score">
      <div class="domain-heading"><b>D${d.id.slice(1)} · ${d.vi}</b>
        <span class="domain-count">${d.correct}/${d.total} · ${displayScorePercent(d.accuracy)}%</span></div>
      <div class="domain-track" role="progressbar" aria-label="D${d.id.slice(1)}: ${d.vi}"
        aria-valuenow="${Math.round(d.accuracy)}" aria-valuemin="0" aria-valuemax="100">
        <div class="domain-fill" style="width:${d.accuracy}%"></div></div>
      <small>Trọng số blueprint: ${d.weight}% · Sai hoặc bỏ trống: ${d.incorrect}
        ${d.unanswered ? `(bỏ trống ${d.unanswered})` : ''}</small>
    </div>`).join('');
  const weakSection = weak.length
    ? `<ol>${weak.map(d => `<li><b>D${d.id.slice(1)} · ${d.vi}</b>:
      ${d.correct}/${d.total} câu đúng (${displayScorePercent(d.accuracy)}%)</li>`).join('')}</ol>`
    : '<p>Không có domain nào dưới mục tiêu luyện tập 80% trong các câu đã làm.</p>';
  const domainBreakdown = `
    <section class="panel domain-scoreboard" aria-labelledby="domain-score-heading">
      <div><h3 id="domain-score-heading">Kết quả theo từng domain</h3>
        <p class="sub">Thống kê theo các câu thực tế trong lượt thi này, không phải scaled score của Anthropic.
        Domain không có câu hỏi sẽ không được đánh giá.</p></div>
      <div class="domain-scores">${domainCards}</div>
      ${report.unclassified ? `<p class="sub">${report.unclassified} câu từ lượt thi đã lưu
        chưa được ánh xạ vào domain chính thức.</p>` : ''}
      <div class="domain-priorities"><h3>Ưu tiên ôn thêm</h3>
        ${weakSection}
        <p class="sub">Các domain được sắp xếp theo tỷ lệ đúng thấp nhất;
        kết quả ít câu chỉ mang tính tham khảo. Hãy luyện thêm trước khi đánh giá tiến bộ.</p></div>
    </section>`;
  $('#app').innerHTML = topbar(c, '') + `<div class="layout" style="--accent:${c.accent}">
    <aside class="panel side"><h3>Kết quả từng câu <span>${correct}/${n}</span></h3>
      <div id="map-slot">${mapHTML(items, -1)}</div>
      <div class="legend"><span><i style="background:var(--ok)"></i>Đúng</span><span><i style="background:var(--bad)"></i>Sai</span><span><i style="background:var(--gray)"></i>Bỏ trống</span><span><i style="background:var(--warn);width:12px;height:12px;border-radius:99px"></i>Nhiều đáp án</span></div></aside>
    <main class="main">
      <section class="panel result">
        <div class="ring"><svg width="176" height="176" viewBox="0 0 176 176">
          <circle cx="88" cy="88" r="${R}" fill="none" stroke="var(--gray)" stroke-width="14"/>
          <circle cx="88" cy="88" r="${R}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-pct)}"/></svg>
          <div class="c"><b>${correct}/${n}</b><span>${displayScorePercent(report.accuracy)}% đúng</span></div></div>
        <div>
          <div class="verdict ${passed?'pass':'fail'}">${practice
            ? (passed ? 'Đã làm đúng tất cả' : 'Tiếp tục ôn tập')
            : (passed ? 'Đạt mục tiêu luyện tập' : 'Chưa đạt mục tiêu luyện tập')}</div>
          <p class="sub">${practice
            ? `Lượt ôn lại câu sai: ${correct}/${n} câu đúng, không dùng để kết luận đạt hay trượt.`
            : passed
              ? `Bạn đạt mục tiêu của ứng dụng: ${correct}/${n} câu đúng (tối thiểu ${passMark(n)}/${n}).`
              : `Bạn đúng ${correct}/${n} câu, còn thiếu ${passMark(n)-correct} câu để đạt mục tiêu luyện tập ${passMark(n)}/${n}.`}</p>
          <p class="score-note"><b>Lưu ý:</b> Ngưỡng 80% là mục tiêu luyện tập riêng của ứng dụng,
            không phải chuẩn đạt kỳ thi Claude. Anthropic sử dụng điểm quy đổi (scaled score)
            và ngưỡng 720; không có công thức quy đổi từ % câu đúng sang điểm chính thức được công bố.
            Câu nhiều đáp án phải chọn đúng toàn bộ mới được tính đúng trong ứng dụng.</p>
          <div class="kpis"><div class="kpi"><b style="color:var(--ok)">${correct}</b><span>Câu Đúng</span></div>
            <div class="kpi"><b style="color:var(--bad)">${n-correct}</b><span>Câu sai${un?` (${un} bỏ trống)`:''}</span></div>
            <div class="kpi"><b>${fmtTime((appState.exam.end-appState.exam.start)/1000)}</b><span>Thời gian</span></div></div>
          <div class="actions">
            <button class="btn" id="btn-review-all">${ic('list')}<span>${appState.reviewFilter?'Ẩn xem lại':`Xem lại bài thi (${n})`}</span></button>
            <button class="btn" id="btn-wrong" ${wrongIds.length?'':'disabled'}>${ic('list')}<span>Xem câu chưa đúng (${wrongIds.length})</span></button>
            <button class="btn" id="btn-retrywrong" ${wrongIds.length?'':'disabled'}>${ic('reset')}<span>Làm lại câu sai</span></button>
            <button class="btn primary" id="btn-retake" style="background:${c.accent};border-color:${c.accent}">${ic('reset')}Thi lại</button></div>
        </div>
      </section>
      ${domainBreakdown}
      ${reviewHTML}
    </main></div>`;
  bindTop();
  const openReview = (filter, id) => {
    appState.reviewFilter = filter;
    const ids = examReviewIds(c.id, appState.exam.ids, appState.exam.ans, filter);
    appState.reviewId = id && ids.includes(id) ? id : (ids[0] || null);
    renderExamResult(c);
    $('#exam-review')?.scrollIntoView({behavior:'smooth', block:'start'});
  };
  $('#btn-review-all').onclick = () => {
    if (appState.reviewFilter) {
      appState.reviewFilter = appState.reviewId = null;
      renderExamResult(c);
    } else openReview('all');
  };
  $('#btn-wrong').onclick = () => openReview('missed');
  $('#btn-retake').onclick = () => {
    const clean=ensureMemorySession(KEY(appState.route.cert,'exam'),appState.exam);
    if(!clean)return;
    appState.exam=clean;
    appState.exam = {phase:'intro', domains:appState.exam.domains, size:appState.exam.size || 'OFFICIAL'};
    appState.reviewFilter = appState.reviewId = null;
    saveExam(); renderExam();
  };
  $('#btn-retrywrong').onclick = startRetryExam;
  document.querySelectorAll('[data-review-filter]').forEach(button => {
    button.onclick = () => openReview(button.dataset.reviewFilter);
  });
  const changeReview = offset => {
    const next = reviewedIds[reviewedIds.indexOf(activeReviewId) + offset];
    if (next) openReview(appState.reviewFilter, next);
  };
  if ($('#btn-review-prev')) $('#btn-review-prev').onclick = () => changeReview(-1);
  if ($('#btn-review-next')) $('#btn-review-next').onclick = () => changeReview(1);
  document.querySelectorAll('#map-slot [data-go]').forEach(button => {
    button.onclick = () => openReview('all', appState.exam.ids[Number(button.dataset.go)]);
  });
}

export { renderExam, paintExam, examGo, submitExam };
