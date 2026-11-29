import { ic } from '../ui/icons.js';
import { L, esc, same } from '../core/utils.js';
import { appState } from '../core/app-state.js';

function questionHTML(q, num, o){
  // o: {selected[], checked, mode:'learn'|'exam'|'review', showResult}
  const multi = q.m > 1, sel = o.selected || [];
  const lock = o.checked || o.mode==='review';
  const lang = (o.mode==='learn' && q.v) ? (appState.peekId===q.id ? 'both' : appState.language) : 'en';
  const peekBtn = (o.mode==='learn' && q.v && appState.language!=='both') ? `<button class="peek ${appState.peekId===q.id?'on':''}" id="btn-peek" type="button">${appState.peekId===q.id?'Ẩn bản dịch':'EN+VI'}</button>` : '';
  const txt = (en, vi) => lang==='vi' ? vi : lang==='both' ? `${vi}<div class="en">${en}</div>` : en;
  const opts = q.o.map((op,i) => {
    let cls = 'opt';
    const isC = q.a.includes(op.k), isS = sel.includes(op.k);
    if (o.showResult){
      if (isC) cls += ' right'; else if (isS) cls += ' wrong';
    } else if (isS) cls += ' sel';
    const mark = o.showResult ? (isC ? ic('check') : (isS ? '✗' : L(i))) : L(i);
    // Correct options must still show whether the student actually selected them.
    const flags = o.mode==='review' && o.showResult && (isS || isC)
      ? `<span class="choice-flags">${isS?'<span class="choice-flag chosen">Bạn đã chọn</span>':''}${isC?'<span class="choice-flag correct">Đáp án đúng</span>':''}</span>`
      : '';
    return `<button class="${cls}" data-opt="${esc(op.k)}" ${lock?'disabled':''} aria-pressed="${isS}">
      <span class="mark">${mark}</span><span class="t rich">${txt(op.h, q.v ? q.v.o[i] : op.h)}${flags}</span></button>`;
  }).join('');
  const resultTag = o.mode==='review' && o.status
    ? `<span class="tag review-result ${o.status}">${{correct:'✓ Chính xác',incorrect:'✗ Chưa đúng',unanswered:'Chưa trả lời'}[o.status]}</span>`
    : '';
  // Editorial warnings are deliberately hidden during an active exam.
  const qualityTags = (o.mode==='learn' || o.mode==='review') && Array.isArray(q.qualityFlags)
    ? [
        q.qualityFlags.includes('content') ? '<span class="quality-tag content" title="Câu hỏi hoặc lựa chọn có thể bị thiếu, sai chữ hoặc không đầy đủ.">Nội dung có thể bị lỗi</span>' : '',
        q.qualityFlags.includes('answer') ? '<span class="quality-tag answer" title="Đáp án đang dùng để chấm điểm có thể chưa chính xác hoặc chưa được xác minh.">Đáp án có thể sai</span>' : ''
      ].join('') : '';
  return `<div class="qhead"><span class="qnum">Câu ${num}</span>${resultTag}${multi?`<span class="tag">Chọn ${q.m} đáp án</span>`:'<span>Chọn 1 đáp án</span>'}${qualityTags}${o.mode==='exam'?'':o.memoryTag||''}${peekBtn}</div>
    <div class="qtext rich">${txt(formatQuestionStem(q.q), formatQuestionStem(q.v ? q.v.q : q.q))}</div>
    <div class="opts ${multi?'multi':''}">${opts}</div>`;
}
// Present only existing stem layout markers; the question bank remains unchanged.
function formatQuestionStem(stem){
  const blocks = [...stem.matchAll(/<p(?: class="stem-paragraph")?>[\s\S]*?<\/p>/g)];
  const last = blocks[blocks.length-1];
  if (blocks.length>1 && last && !last[0].includes('stem-line') &&
      /\?(?:\s*(?:\(?Choose|Select|Pick|Chọn)[^<]*)?\s*<\/p>$/iu.test(last[0])) {
    stem = stem.slice(0,last.index) + last[0].replace(/^<p(?: class="stem-paragraph")?>/, '<p class="stem-ask">') + stem.slice(last.index+last[0].length);
  }
  const item = value => {
    const labeled = value.replace(/^(\s*)((?:(?:Request|Yêu cầu|Step)\s+[A-Z0-9]+:)|(?:\(\d+\)|\d+[.)]|[A-Z][.)]))(?=\s)/u, (_,space,label) =>
      space + '<strong class="stem-item-label' + (/^(?:Request|Yêu cầu)\b/u.test(label)?' stem-request-label':'') + '">' + label + '</strong>');
    return '<div class="stem-item">' + labeled + '</div>';
  };
  // Group explicitly marked lines into distinct rows, without inserting any visible wording.
  stem = stem.replace(/<p(?: class="stem-paragraph")?>([\s\S]*?)<\/p>/g, (original,content) => {
    if (!content.includes('<br class="stem-line">')) return original;
    const lines = content.split('<br class="stem-line">');
    // A standalone A–D list has no introductory sentence. Keep its first option in the same group.
    if (lines.every(line => /^\s*[A-Z][.)]\s/u.test(line))) {
      return '<div class="stem-group"><div class="stem-items">' + lines.map(item).join('') + '</div></div>';
    }
    let [intro,...items] = lines;
    let lead = '';
    // The visual block already delimits a quoted multi-line example.
    // Remove only its matched outer quotes; leave inline quotes and item quotes intact.
    const opening = intro.match(/(:\s*)(["“])([^"“”]*)$/u);
    const closing = items[items.length-1].match(/(["”])(\s*)$/u);
    if (opening && closing && (opening[2]==='"' ? closing[1]==='"' : closing[1]==='”')) {
      // Do not mistake a quote belonging to an individual item for a block delimiter.
      const inner = opening[3] + items.slice(0,-1).join('') + items[items.length-1].slice(0,closing.index);
      if (!/["“”]/u.test(inner)) {
        intro = intro.slice(0,opening.index) + opening[1];
        if (opening[3]) lead = item(opening[3]);
        items[items.length-1] = items[items.length-1].slice(0,closing.index) + closing[2];
      }
    }
    return '<div class="stem-group"><p>' + intro + '</p><div class="stem-items">' + lead + items.map(item).join('') + '</div></div>';
  });
  // Some source translations already have separate numbered paragraphs.
  return stem.replace(/(?:<p>[1-9]\. [^<]*<\/p>\s*){2,}/g, run =>
    '<div class="stem-group"><div class="stem-items">' + run.replace(/<p>([1-9]\. [^<]*)<\/p>/g, (_,content) => item(content)) + '</div></div>');
}
function answerTipHTML(q){
  const tip = q.tip;
  if (!tip || typeof tip.text !== 'string') return '';
  const caution = tip.kind === 'caution';
  const phrases = !caution && Array.isArray(tip.cues) ? tip.cues.map(c => `<code>${esc(c.label || c.phrase)}</code>`).join(' · ') : '';
  return `<aside class="answer-tip${caution?' caution':''}">
    <h5>${caution?'Lưu ý khi làm câu này':'Mẹo nhận diện đáp án'}</h5>
    <p>${esc(tip.text)}</p>
    ${!caution && tip.contrast?`<p class="tip-contrast"><b>Phân biệt với câu dễ nhầm:</b> ${esc(tip.contrast)}</p>`:''}
    ${phrases?`<div class="tip-keywords"><b>Cụm từ cần nhận diện (chỉ trong ngữ cảnh câu này):</b> ${phrases}</div>`:''}
  </aside>`;
}
function feedbackHTML(q, sel){
  const ok = same(sel, q.a);
  const letters = q.a.map(k => L(q.o.findIndex(o => o.k===k))).sort().join(', ');
  const none = !sel.length && appState.reveal;
  return `<div class="feedback ${none?'info':ok?'ok':'ko'}"><h4>${none?'? đáp án':ok?'✓ Chính xác!':'✗ Chưa đúng'}</h4>
    <div class="ans">Đáp án đúng: <b>${letters}</b></div>
    ${q.e?`<div class="why rich"><b>Giải thích:</b> ${q.e}</div>`:''}${answerTipHTML(q)}</div>`;
}
function mapHTML(items, cur){
  return `<div class="map">${items.map((it,i)=>`<button class="node ${it.cls||''} ${i===cur?'cur':''}" data-go="${i}" title="Câu ${i+1}${it.m>1?` • chọn ${it.m} đáp án`:''}">${i+1}${it.m>1?`<b class="mb">${it.m}</b>`:''}</button>`).join('')}</div>`;
}
function toggleSel(q, sel, k){
  if (q.m === 1) return [k];
  if (sel.includes(k)) return sel.filter(x => x!==k);
  if (sel.length >= q.m) return sel;
  return sel.concat(k);
}

export { questionHTML, formatQuestionStem, answerTipHTML, feedbackHTML, mapHTML, toggleSel };
