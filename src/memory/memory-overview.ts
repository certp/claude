import { domainLabel } from '../catalog/certificates';
import type { QuestionBank } from '../catalog/types';
import {
  blankMemoryStats,
  examReadiness,
  memoryDue,
  memoryRetention,
  memoryStatus,
  type MemoryStats,
} from './statistics';

export const MEMORY_LEVELS = {
  new: 'memory.new',
  weak: 'memory.weak',
  learning: 'memory.learning',
  stale: 'memory.stale',
  good: 'memory.good',
} as const;

export type MemoryLevel = keyof typeof MEMORY_LEVELS;

const HOUR = 3_600_000;

const emptyLevels = (): Record<MemoryLevel, number> => ({
  new: 0,
  weak: 0,
  learning: 0,
  stale: 0,
  good: 0,
});

const emptyReadiness = () => ({ unseen: 0, review: 0, ready: 0 });

function memoryLevel(stats: MemoryStats, now: number): MemoryLevel {
  const status = memoryStatus(stats, now);

  return status === 'wrong' || status === 'forgotten' ? 'weak' : status;
}

export function memoryOverview(
  index: ReadonlyMap<string, MemoryStats>,
  bank: QuestionBank,
  now: number,
  deadline?: number,
  language: 'en' | 'vi' = 'vi',
) {
  const levels = emptyLevels();
  const readiness = deadline && deadline > now ? emptyReadiness() : null;
  const horizon = Math.max(6 * HOUR, readiness && deadline ? deadline - now : 0);
  const forecast = Array.from({ length: 49 }, (_, i) => ({
    at: now + (horizon * i) / 48,
    score: 0,
  }));
  const workload = [0, 0, 0, 0, 0];
  const domains = new Map<
    string,
    { id: string; label: string; total: number; levels: typeof levels; readiness: typeof readiness }
  >();
  for (const question of bank.qs) {
    const stats = index.get(bank.cert + ':' + question.id) || blankMemoryStats();
    const level = memoryLevel(stats, now);
    const domain = domains.get(question.topic) ?? {
      id: question.topic,
      label: domainLabel(bank.cert, question.topic)?.[language] ?? 'memory.unclassified',
      total: 0,
      levels: emptyLevels(),
      readiness: readiness ? emptyReadiness() : null,
    };
    levels[level]++;
    domain.levels[level]++;
    domain.total++;
    domains.set(question.topic, domain);
    if (stats.dueAt) {
      const remaining = stats.dueAt - now;
      const bucket = memoryDue(stats, now)
        ? 0
        : remaining <= HOUR
          ? 1
          : remaining <= 3 * HOUR
            ? 2
            : remaining <= 6 * HOUR
              ? 3
              : 4;
      workload[bucket]++;
    }
    const projection = examReadiness(stats, now, deadline);
    if (readiness && domain.readiness && projection) {
      readiness[projection]++;
      domain.readiness[projection]++;
    }
    for (const point of forecast) point.score += memoryRetention(stats, point.at);
  }
  const total = bank.qs.length;
  for (const point of forecast) point.score = total ? point.score / total : 0;

  return {
    total,
    levels,
    readiness,
    due: workload[0],
    workload,
    forecast,
    now,
    horizon,
    deadline: readiness ? deadline : undefined,
    domains: [...domains.values()].sort((a, b) => {
      const first = a.readiness ? a.readiness.ready : a.levels.good;
      const second = b.readiness ? b.readiness.ready : b.levels.good;

      return first / a.total - second / b.total || a.id.localeCompare(b.id);
    }),
  };
}
