import { domainLabel } from '../catalog/certificates';
import type { QuestionBank } from '../catalog/types';
import { blankMemoryStats, examReadiness, memoryDue, memoryStatus, type MemoryStats } from './statistics';

export const MEMORY_LEVELS = {
  new: 'Chưa học',
  weak: 'Chưa nhớ',
  learning: 'Đang ghi nhớ',
  stale: 'Cần kiểm tra lại',
  good: 'Nhớ tốt',
} as const;

export type MemoryLevel = keyof typeof MEMORY_LEVELS;

const emptyLevels = (): Record<MemoryLevel, number> => ({
  new: 0,
  weak: 0,
  learning: 0,
  stale: 0,
  good: 0,
});

function memoryLevel(stats: MemoryStats, now: number): MemoryLevel {
  const status = memoryStatus(stats, now);

  return status === 'wrong' || status === 'forgotten' ? 'weak' : status;
}

export function memoryOverview(
  index: ReadonlyMap<string, MemoryStats>,
  bank: QuestionBank,
  now: number,
  deadline?: number,
) {
  const levels = emptyLevels();
  const readiness = deadline && deadline > now ? { unseen: 0, review: 0, ready: 0 } : null;
  const domains = new Map<string, { id: string; label: string; total: number; levels: typeof levels }>();
  let due = 0;
  for (const question of bank.qs) {
    const stats = index.get(bank.cert + ':' + question.id) || blankMemoryStats();
    const level = memoryLevel(stats, now);
    const domain = domains.get(question.topic) ?? {
      id: question.topic,
      label: domainLabel(bank.cert, question.topic)?.vi ?? 'Chưa phân loại',
      total: 0,
      levels: emptyLevels(),
    };
    levels[level]++;
    domain.levels[level]++;
    domain.total++;
    domains.set(question.topic, domain);
    if (memoryDue(stats, now)) due++;
    const projection = examReadiness(stats, now, deadline);
    if (readiness && projection) readiness[projection]++;
  }

  return {
    total: bank.qs.length,
    levels,
    readiness,
    due,
    domains: [...domains.values()].sort((a, b) => a.id.localeCompare(b.id)),
  };
}
