import type { CertId, QuestionBank } from '../catalog/types';
import { BLUEPRINTS, domainLabel } from './certificates.ts';

const sizes = ['10', '20', '30', 'ALL'];

function countFor(choice: string | undefined, total: number) {
  return ['10', '20', '30'].includes(choice ?? '') ? Math.min(Number(choice), total) : total;
}

// A saved review filter is valid only while its bank still has review questions.
// Otherwise upgrade it to all domains instead of rendering an empty question list.
const validTopic = (bank: QuestionBank, topic?: string): string =>
  domainLabel(bank.cert, topic) || (topic === 'review' && bank.qs.some((q) => q.topic === 'review'))
    ? (topic ?? '')
    : '';

function topicIds(bank: QuestionBank, topic?: string | readonly string[]) {
  const topics = typeof topic === 'string' ? (topic ? [topic] : []) : (topic ?? []);

  return bank.qs.filter((q) => !topics.length || topics.includes(q.topic)).map((q) => q.id);
}

function topicOptions(bank: QuestionBank) {
  const counts = new Map<string, number>();
  for (const q of bank.qs) counts.set(q.topic, (counts.get(q.topic) || 0) + 1);
  const options = BLUEPRINTS[bank.cert].domains.map((d) => ({
    value: d.id,
    labelKey: d.labelKey,
    count: counts.get(d.id) || 0,
  }));
  if (counts.has('review'))
    options.push({ value: 'review', labelKey: 'learn.reviewScope', count: counts.get('review')! });

  return [{ value: '', labelKey: 'exam.all', count: bank.qs.length }, ...options];
}

function examCount(choice: string | undefined, total: number, cert: CertId) {
  return choice === 'OFFICIAL' ? Math.min(BLUEPRINTS[cert].items, total) : countFor(choice, total);
}

export { sizes, countFor, validTopic, topicIds, topicOptions, examCount };
