import { DATA } from './question-bank.js';
import { BLUEPRINTS, domainLabel } from './certificates.js';

const sizes = ['10','20','30','ALL'];
function countFor(choice, total){
  return ['10','20','30'].includes(choice) ? Math.min(Number(choice), total) : total;
}
function selectSize(choice){
  return `<label class="btn">Số câu <select id="question-count">${sizes.map(size =>
    `<option${size===choice?' selected':''}>${size}</option>`).join('')}</select></label>`;
}

// A saved review filter is valid only while its bank still has review questions.
// Otherwise upgrade it to all domains instead of rendering an empty question list.
const validTopic = (cert, topic) =>
  (domainLabel(cert,topic) || (topic==='review' && DATA[cert]?.qs.some(q=>q.topic==='review'))) ? topic : '';
function topicIds(cert, topic){
  return DATA[cert].qs.filter(q => !topic || q.topic === topic).map(q => q.id);
}
function selectTopic(cert, topic){
  const counts = new Map();
  for (const q of DATA[cert].qs) counts.set(q.topic,(counts.get(q.topic)||0)+1);
  const domains = BLUEPRINTS[cert].domains.map(d =>
    `<option value="${d.id}"${d.id===topic?' selected':''}>D${d.id.slice(1)} · ${d.vi} (${counts.get(d.id)||0})</option>`);
  if(counts.has('review')) domains.push(
    `<option value="review"${topic==='review'?' selected':''}>Cần kiểm tra phạm vi (${counts.get('review')})</option>`);
  const total = DATA[cert].qs.length;
  return `<label class="btn topic-label">Domain <select id="topic-filter"><option value="">Tất cả (${total})</option>${domains.join('')}</select></label>`;
}
function selectExamSize(choice, cert, allDomains){
  const options = [
    ['OFFICIAL',`${allDomains ? 'Đề mô phỏng' : 'Số câu theo đề thi'} (${BLUEPRINTS[cert].items})`],
    ['10','10 câu'],['20','20 câu'],['30','30 câu'],['ALL','Toàn bộ câu trong domain đã chọn']
  ];
  return `<label class="btn">Số câu <select id="question-count">${options.map(([value,label]) =>
    `<option value="${value}"${value===choice?' selected':''}>${label}</option>`).join('')}</select></label>`;
}
function examCount(choice, total, cert){
  return choice==='OFFICIAL' ? Math.min(BLUEPRINTS[cert].items,total) : countFor(choice,total);
}

export { countFor, selectSize, validTopic, topicIds, selectTopic, selectExamSize, examCount };
