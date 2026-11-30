import { BLUEPRINTS, domainLabel } from './certificates.js';

const sizes = ['10', '20', '30', 'ALL'];
function countFor(choice, total) {
  return ['10', '20', '30'].includes(choice) ? Math.min(Number(choice), total) : total;
}
// A saved review filter is valid only while its bank still has review questions.
// Otherwise upgrade it to all domains instead of rendering an empty question list.
const validTopic = (bank, topic) =>
  domainLabel(bank.cert, topic) || (topic === 'review' && bank.qs.some((q) => q.topic === 'review'))
    ? topic
    : '';
function topicIds(bank, topic) {
  return bank.qs.filter((q) => !topic || q.topic === topic).map((q) => q.id);
}
function topicOptions(bank) {
  const cert = bank.cert;
  const counts = new Map();
  for (const q of bank.qs) counts.set(q.topic, (counts.get(q.topic) || 0) + 1);
  const options = BLUEPRINTS[cert].domains.map((d) => ({
    value: d.id,
    label: `D${d.id.slice(1)} · ${d.vi} (${counts.get(d.id) || 0})`,
  }));
  if (counts.has('review'))
    options.push({ value: 'review', label: `Cần kiểm tra phạm vi (${counts.get('review')})` });
  return [{ value: '', label: `Tất cả (${bank.qs.length})` }, ...options];
}
function examSizeOptions(cert, allDomains) {
  return [
    [
      'OFFICIAL',
      `${allDomains ? 'Đề mô phỏng' : 'Số câu theo đề thi'} (${BLUEPRINTS[cert].items})`,
    ],
    ['10', '10 câu'],
    ['20', '20 câu'],
    ['30', '30 câu'],
    ['ALL', 'Toàn bộ câu trong domain đã chọn'],
  ].map(([value, label]) => ({ value, label }));
}
function examCount(choice, total, cert) {
  return choice === 'OFFICIAL' ? Math.min(BLUEPRINTS[cert].items, total) : countFor(choice, total);
}

export { sizes, countFor, validTopic, topicIds, topicOptions, examSizeOptions, examCount };
