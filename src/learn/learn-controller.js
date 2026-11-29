import { BY_ID, ALL_IDS } from '../catalog/question-bank.js';
import { certById } from '../catalog/certificates.js';
import { selectSize, selectTopic } from '../catalog/selectors.js';
import { KEY } from '../core/storage.js';
import { memoryFilterValue } from '../memory/ledger.js';
import { memoryEvent } from '../memory/history.js';
import { memoryTagHTML, memoryFilterOptions } from '../memory/memory-view.js';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.js';
import { $, same } from '../core/utils.js';
import { appState, setLang } from '../core/app-state.js';
import { optionOrders, displayedQuestion } from '../core/question-session.js';
import { saveLearn, learnOrder } from './learn-session.js';
import { ic } from '../ui/icons.js';
import { topbar, bindTop, scrollToQuestion } from '../ui/shell.js';
import { questionHTML, feedbackHTML, mapHTML, toggleSel } from '../ui/question-card.js';
import { confirmBox } from '../ui/modal.js';

function learnStats(){
  let ok=0, ko=0;
  for (const id of appState.learn.order){ if (appState.learn.checked[id]){ same(appState.learn.ans[id]||[], BY_ID[appState.route.cert][id].a) ? ok++ : ko++; } }
  return {ok, ko, left: appState.learn.order.length-ok-ko};
}
function renderLearn(){
  appState.peekId = null;
  const c = certById(appState.route.cert), n = appState.learn.order.length;
  const st = learnStats();
  const actions = `
    ${selectTopic(c.id,appState.learn.topic)}
    ${selectSize(appState.learn.size || 'ALL')}
    <div class="seg" style="--accent:${c.accent}" title="Ngôn ngữ câu hỏi">
      <button data-lang="en" class="${appState.language==='en'?'on':''}">EN</button>
      <button data-lang="vi" class="${appState.language==='vi'?'on':''}">VI</button>
      <button data-lang="both" class="${appState.language==='both'?'on':''}">EN+VI</button></div>
    <div class="seg" style="--accent:${c.accent}" title="Thứ tự câu hỏi">
      <button data-order="seq" class="${appState.learn.shuffle?'':'on'}">Thứ tự gốc</button>
      <button data-order="rnd" class="${appState.learn.shuffle?'on':''}">Xáo trộn</button></div>
    <button class="btn ${appState.reveal?'primary':''}" id="btn-reveal" title="Hiện đáp án và giải thích cho toàn bộ câu hỏi">${ic('check')}<span>${appState.reveal?'Ẩn đáp án':'Hiện đáp án'}</span></button>
    <button class="btn" id="btn-reshuffle" title="Xáo trộn lại câu hỏi và các lựa chọn (giữ tiến độ)">${ic('shuffle')}<span>Trộn lại</span></button>
    <button class="btn" id="btn-reset">${ic('reset')}<span>Làm lại</span></button>`;
  $('#app').innerHTML = topbar(c, actions) + `<div class="layout" style="--accent:${c.accent}">
    <aside class="panel side">
      <h3>Danh sách câu hỏi <span id="side-count"></span></h3>
      <div id="map-slot"></div>
      <div class="legend"><span><i style="background:var(--ok)"></i>Đúng</span><span><i style="background:var(--bad)"></i>Sai</span><span><i style="background:var(--gray)"></i>Chưa làm</span><span><i style="background:var(--warn);width:12px;height:12px;border-radius:99px"></i>Nhiều đáp án</span></div>
    </aside>
    <main class="main">
      <section class="panel memory-practice">
        <div class="memory-practice-head"><label for="memory-filter"><b>Luyện theo mức độ ghi nhớ</b></label>
          <select id="memory-filter">${memoryFilterOptions(c.id,appState.learn.topic,appState.learn.memoryFilter)}</select><button type="button" class="btn" id="memory-new-round">Lượt mới</button></div>
        <p class="sub">Kết hợp với Domain và Số câu. Đổi bộ lọc hoặc chọn Lượt mới để cập nhật danh sách; lịch sử vẫn được giữ.</p>
      </section>
      <div class="main" id="main-slot"></div>
    </main></div>`;
  bindTop();
  $('#memory-filter').onchange = e => setMemoryFilter(e.target.value);
  $('#memory-new-round').onclick = () => setMemoryFilter(appState.learn.memoryFilter);
  $('#topic-filter').onchange = e => {
    appState.learn.topic = e.target.value;
    setOrder(appState.learn.shuffle,true);
  };
  $('#question-count').onchange = e => {
    appState.learn.size = e.target.value;
    setOrder(appState.learn.shuffle, true);
  };
  document.querySelectorAll('[data-order]').forEach(b => b.onclick = () => setOrder(b.dataset.order==='rnd'));
  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); renderLearn(); });
  $('#btn-reveal').onclick = () => { appState.reveal = !appState.reveal; renderLearn(); };
  $('#btn-reshuffle').onclick = reshuffleLearn;
  $('#btn-reset').onclick = resetLearn;
  paintLearn();
}
function paintLearn(){
  const c=certById(appState.route.cert);
  const filter=$('#memory-filter');
  if(filter)filter.innerHTML=memoryFilterOptions(c.id,appState.learn.topic,appState.learn.memoryFilter);
  if(!appState.learn.order.length){
    $('#map-slot').innerHTML='';$('#side-count').textContent='0/0';
    $('#main-slot').innerHTML='<section class="panel qcard"><h3>Không có câu hỏi phù hợp</h3><p class="sub">Hãy đổi domain hoặc bộ lọc ghi nhớ để tiếp tục.</p><button class="btn" id="memory-all">Tất cả câu hỏi</button></section>';
    $('#memory-all').onclick=()=>setMemoryFilter('all');
    return;
  }
  const id = appState.learn.order[appState.learn.idx], q = displayedQuestion(BY_ID[appState.route.cert][id], appState.learn);
  const sel = appState.learn.ans[id] || [], checked = !!appState.learn.checked[id] || appState.reveal;
  const st = learnStats(), n = appState.learn.order.length;
  const items = appState.learn.order.map(i => ({m: BY_ID[appState.route.cert][i].m, cls: appState.learn.checked[i] ? (same(appState.learn.ans[i]||[], BY_ID[appState.route.cert][i].a)?'done':'bad') : ''}));
  $('#map-slot').innerHTML = mapHTML(items, appState.learn.idx);
  $('#side-count').textContent = `${st.ok+st.ko}/${n}`;
  const needOk = sel.length === q.m;
  $('#main-slot').innerHTML = `
    <div class="stats">
      <span class="chip"><i style="background:var(--ok)"></i>Đúng ${st.ok}</span>
      <span class="chip"><i style="background:var(--bad)"></i>Sai ${st.ko}</span>
      <span class="chip"><i style="background:var(--gray-ink)"></i>Còn lại ${st.left}</span>
      <span class="chip">${appState.learn.retry?'Đang làm lại câu sai':appState.learn.shuffle?'Thứ tự ngẫu nhiên':'Thứ tự gốc'}</span>
      <span class="spacer"></span>
      ${appState.learn.retry?`<button class="btn" id="btn-retry-exit">Quay lại toàn bộ câu hỏi</button>`:''}
      <button class="btn ${appState.learn.retry?'':'primary'}" id="btn-retry" ${st.ko?'':'disabled'} title="Chỉ làm lại những câu bạn đã trả lời sai">${ic('reset')}Làm lại câu sai (${st.ko})</button></div>
    <div class="progress"><i style="width:${(st.ok+st.ko)/n*100}%"></i></div>
    <section class="panel qcard">
      ${questionHTML(q, appState.learn.idx+1, {selected:sel, checked, mode:'learn', showResult:checked, memoryTag:memoryTagHTML(c.id,id)})}
      ${checked ? feedbackHTML(q, sel) : (q.m>1?`<div class="hint">Đã chọn ${sel.length}/${q.m}</div>`:'')}
      <div class="qfoot">
        <button class="btn" id="btn-prev" ${appState.learn.idx===0?'disabled':''}>${ic('arrowL')}Câu trước</button>
        ${checked
          ? `<button class="btn primary" id="btn-next" ${appState.learn.idx===n-1?'disabled':''}>Câu tiếp ${ic('arrowR')}</button>`
          : `<button class="btn primary" id="btn-check" ${needOk?'':'disabled'}>${ic('check')}Kiểm tra đáp án <span class="kbd">Enter</span></button>`}
      </div>
    </section>`;
  bindLearnMain(q);
}
function bindLearnMain(q){
  const id = q.id;
  document.querySelectorAll('#main-slot [data-opt]').forEach(b => b.onclick = () => {
    if (appState.learn.checked[id] || appState.reveal) return;
    appState.learn.ans[id] = toggleSel(q, appState.learn.ans[id]||[], b.dataset.opt); saveLearn(); paintLearn();
  });
  const set = (sel, fn) => { const e = $(sel); if (e) e.onclick = fn; };
  set('#btn-prev', () => learnGo(appState.learn.idx-1));
  set('#btn-next', () => learnGo(appState.learn.idx+1));
  set('#btn-check', learnCheck);
  set('#btn-retry', retryWrong); set('#btn-retry-exit', exitRetry);
  set('#btn-peek', () => { appState.peekId = appState.peekId===id ? null : id; paintLearn(); });
  document.querySelectorAll('#map-slot [data-go]').forEach(b => b.onclick = () => learnGo(+b.dataset.go));
}
function learnGo(i){ if (i<0 || i>=appState.learn.order.length) return; appState.peekId = null; appState.learn.idx=i; saveLearn(); paintLearn(); scrollToQuestion(); }
function learnCheck(){
  const id=appState.learn.order[appState.learn.idx];
  if(!id || appState.learn.checked[id] || appState.reveal)return;
  const q=BY_ID[appState.route.cert][id], selected=appState.learn.ans[id]||[];
  if(selected.length!==q.m)return;
  const key=KEY(appState.route.cert,'learn'), clean=ensureMemorySession(key,appState.learn);
  if(!clean)return;
  const next={...clean,checked:{...clean.checked,[id]:true}};
  const saved=saveMemoryTransition(key,next,[memoryEvent(appState.route.cert,id,same(selected,q.a),'learn')]);
  if(!saved)return;
  appState.learn=saved;paintLearn();
}
function setMemoryFilter(value){
  const clean=ensureMemorySession(KEY(appState.route.cert,'learn'),appState.learn);
  if(!clean){paintLearn();return;}
  appState.learn={...clean,memoryFilter:memoryFilterValue(value),retry:false,idx:0,ans:{},checked:{}};
  delete appState.learn.fullOrder;
  appState.learn.order=learnOrder(appState.learn.shuffle);
  appState.learn.optionOrders=appState.learn.shuffle?optionOrders(appState.learn.order,appState.route.cert):null;
  appState.reveal=false;saveLearn();renderLearn();
}
function setOrder(rnd, force=false){
  if (!force && rnd === appState.learn.shuffle && !appState.learn.retry) return;
  appState.learn.retry = false; delete appState.learn.fullOrder;
  appState.learn.shuffle = rnd;
  appState.learn.optionOrders = rnd ? optionOrders(ALL_IDS(appState.route.cert), appState.route.cert) : null;
  appState.learn.order = learnOrder(rnd);
  appState.learn.idx = 0; saveLearn(); renderLearn();
}
function reshuffleLearn(){
  appState.learn.retry = false; delete appState.learn.fullOrder;
  appState.learn.optionOrders = optionOrders(ALL_IDS(appState.route.cert), appState.route.cert);
  appState.learn.shuffle = true; appState.learn.order = learnOrder(true); appState.learn.idx = 0; saveLearn(); renderLearn();
}
function retryWrong(){
  const wrong = appState.learn.order.filter(id => appState.learn.checked[id] && !same(appState.learn.ans[id]||[], BY_ID[appState.route.cert][id].a));
  if (!wrong.length) return;
  if (!appState.learn.retry) appState.learn.fullOrder = appState.learn.order.slice();
  for (const id of wrong){ delete appState.learn.ans[id]; delete appState.learn.checked[id]; }
  appState.learn.retry = true; appState.learn.order = wrong; appState.learn.idx = 0; saveLearn(); renderLearn(); window.scrollTo(0,0);
}
function exitRetry(){
  if (!appState.learn.retry) return;
  appState.learn.order = appState.learn.fullOrder; appState.learn.retry = false; delete appState.learn.fullOrder; appState.learn.idx = 0; saveLearn(); renderLearn();
}
async function resetLearn(){
  const clean=ensureMemorySession(KEY(appState.route.cert,'learn'),appState.learn);
  if(!clean)return;
  appState.learn=clean;
  const has = Object.keys(appState.learn.checked).length || Object.keys(appState.learn.ans).length;
  if (has && !await confirmBox({title:'Làm lại từ đầu?', text:'Tiến độ lượt học này sẽ bị xóa; thống kê ghi nhớ dài hạn vẫn được giữ. '+(appState.learn.shuffle?'Thứ tự câu hỏi sẽ được xáo trộn lại.':'Thứ tự câu hỏi quay về mặc định.'), ok:'Làm lại', danger:true})) return;
  appState.learn = {topic:appState.learn.topic, size:appState.learn.size, memoryFilter:appState.learn.memoryFilter, shuffle:appState.learn.shuffle, optionOrders:appState.learn.shuffle ? optionOrders(ALL_IDS(appState.route.cert), appState.route.cert) : null, order: learnOrder(appState.learn.shuffle), idx:0, ans:{}, checked:{}};
  saveLearn(); renderLearn();
}

export { renderLearn, paintLearn, learnGo, learnCheck };
