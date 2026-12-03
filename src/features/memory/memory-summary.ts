import type { CertId } from '#/catalog/types.ts';

import { validMemoryTime } from './ledger';
import { blankMemoryStats, examReadiness, memoryStatus, type MemoryStats } from './statistics';

export function memorySummary(
  index: ReadonlyMap<string, MemoryStats>,
  cert: CertId,
  ids: readonly string[],
  now: number,
  examDeadline?: number,
) {
  const deadline = validMemoryTime(examDeadline) && examDeadline > now ? examDeadline : undefined;
  let learned = 0,
    ready = 0;
  for (const id of ids) {
    const stats = index.get(cert + ':' + id) ?? blankMemoryStats();
    const status = memoryStatus(stats, now);
    if (status !== 'new') learned++;
    if (deadline ? examReadiness(stats, now, deadline) === 'ready' : status === 'good') ready++;
  }

  return {
    total: ids.length,
    learned,
    ready,
    deadline,
    percent: ids.length ? Math.round((ready / ids.length) * 1000) / 10 : 0,
  };
}
