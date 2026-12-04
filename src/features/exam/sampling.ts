import type { CertId, QuestionBank } from '#/catalog/types.ts';

type Pools = Record<string, string[]>;
type Scope = { domains: string[]; pools: Pools; total: number; all: boolean };
import { BLUEPRINTS } from '#/catalog/certificates.ts';
import { shuffle } from '#/core/utils.ts';

/* BEGIN WEIGHTED EXAM */
function examPools(bank: QuestionBank): Pools {
  const cert = bank.cert;

  return Object.fromEntries(
    BLUEPRINTS[cert].domains.map((d) => [
      d.id,
      bank.qs.filter((q) => q.topic === d.id).map((q) => q.id),
    ]),
  );
}

function normalizeExamDomains(
  bank: QuestionBank,
  selection?: string[],
  legacyTopic?: string,
): string[] {
  const cert = bank.cert;
  const pools = examPools(bank);
  const available = BLUEPRINTS[cert].domains.map((d) => d.id).filter((id) => pools[id].length);
  if (Array.isArray(selection)) {
    const valid = available.filter((id) => selection.includes(id));

    // An explicitly empty selection is different from an old or stale filter.
    return selection.length && !valid.length ? available : valid;
  }
  return legacyTopic !== undefined && available.includes(legacyTopic) ? [legacyTopic] : available;
}

function examSelection(bank: QuestionBank, selection?: string[], legacyTopic?: string): Scope {
  const cert = bank.cert;
  const allPools = examPools(bank);
  const domains = normalizeExamDomains(bank, selection, legacyTopic);
  const pools = Object.fromEntries(
    BLUEPRINTS[cert].domains.map((d) => [d.id, domains.includes(d.id) ? allPools[d.id] : []]),
  );
  const total = Object.values(pools).reduce((sum, ids) => sum + ids.length, 0);
  const all = domains.length === Object.values(allPools).filter((ids) => ids.length).length;

  return { domains, pools, total, all };
}

function examDomainQuotas(cert: CertId, number: number, scope: Scope): Record<string, number> {
  const quotas = weightedExamQuotas(cert, number, scope.pools);
  // Custom mixed practice should cover every selected domain when the size permits.
  // Never alter the official all-domain allocation.
  if (!scope.all && number >= scope.domains.length) {
    for (const id of scope.domains.filter((id) => quotas[id] === 0)) {
      const donor = scope.domains
        .filter((d) => quotas[d] > 1)
        .sort((a, b) => quotas[b] - quotas[a] || a.localeCompare(b))[0];
      if (donor) {
        quotas[donor]--;
        quotas[id]++;
      }
    }
  }
  return quotas;
}

// Interleave independently randomized groups while preserving every sampled ID.
// Minimize adjacent same-domain pairs; if a domain dominates, spread its
// unavoidable repeats evenly across the gaps instead of leaving a long tail.
function balancedExamOrder(
  groups: string[][],
  randomize: <T>(items: T[]) => T[] = shuffle,
): string[] {
  const queues = groups.filter((ids) => ids.length).map((ids) => ids.slice());
  const total = queues.reduce((sum, ids) => sum + ids.length, 0);
  if (queues.length <= 1) return queues[0] || [];
  const dominant = queues.findIndex((ids) => ids.length > total - ids.length + 1);
  if (dominant >= 0) {
    const majority = queues[dominant];
    const others = randomize(queues.flatMap((ids, i) => (i === dominant ? [] : ids)));
    const gaps = others.length + 1;
    const base = Math.floor(majority.length / gaps);
    const extra = majority.length % gaps;
    const sizes = randomize(Array.from({ length: gaps }, (_, i) => base + (i < extra ? 1 : 0)));
    const result = [];
    for (let i = 0; i < gaps; i++) {
      for (let j = 0; j < sizes[i]; j++) result.push(majority.pop()!);
      if (i < others.length) result.push(others[i]);
    }
    return result;
  }
  const result = [];
  let previous = -1;
  for (let remaining = total; remaining > 0; remaining--) {
    // A candidate is safe only if the remaining multiset can still be
    // arranged with no equal neighbors, given the chosen preceding domain.
    const candidates = queues
      .map((_, i) => i)
      .filter(
        (i) =>
          i !== previous &&
          queues[i].length &&
          queues.every(
            (ids, j) => 2 * (ids.length - (j === i ? 1 : 0)) <= remaining - (j === i ? 1 : 0),
          ),
      );
    if (!candidates.length) throw Error('No feasible domain interleave');
    const next = randomize(candidates)[0];
    result.push(queues[next].pop()!);
    previous = next;
  }
  return result;
}

function scopedExamIds(cert: CertId, number: number, scope: Scope) {
  const quotas = examDomainQuotas(cert, number, scope);

  return balancedExamOrder(
    scope.domains.map((id) => shuffle(scope.pools[id]).slice(0, quotas[id])),
  );
}

function retryExamIds(bank: QuestionBank, ids: string[]) {
  const topics = new Map(bank.qs.map((q) => [q.id, q.topic]));
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const topic = topics.get(id) || 'review';
    if (!groups.has(topic)) groups.set(topic, []);
    groups.get(topic)!.push(id);
  }
  return balancedExamOrder([...groups.values()].map(shuffle));
}

// Allocate the official proportions with Hamilton/largest remainder rounding.
// A domain exhausted by the bank is capped; remaining slots are redistributed.
function weightedExamQuotas(cert: CertId, number: number, pools: Pools): Record<string, number> {
  const domains = BLUEPRINTS[cert].domains.filter((d) => (pools[d.id] || []).length);
  const available = domains.reduce((sum, d) => sum + pools[d.id].length, 0);
  const n = Math.min(number, available);
  const weightTotal = domains.reduce((sum, d) => sum + d.weight, 0);
  const quotas = Object.fromEntries(BLUEPRINTS[cert].domains.map((d) => [d.id, 0]));
  const ideal = Object.fromEntries(domains.map((d) => [d.id, (n * d.weight) / weightTotal]));
  for (const d of domains) quotas[d.id] = Math.min(pools[d.id].length, Math.floor(ideal[d.id]));
  let remain = n - Object.values(quotas).reduce((sum, v) => sum + v, 0);
  while (remain > 0) {
    const candidates = domains
      .filter((d) => quotas[d.id] < pools[d.id].length)
      .sort(
        (a, b) =>
          ideal[b.id] - quotas[b.id] - (ideal[a.id] - quotas[a.id]) || a.id.localeCompare(b.id),
      );
    if (!candidates.length) throw Error('Not enough questions to fill the weighted exam');
    quotas[candidates[0].id]++;
    remain--;
  }
  return quotas;
}

function weightedExamIds(bank: QuestionBank, number: number) {
  return scopedExamIds(bank.cert, number, examSelection(bank));
}
/* END WEIGHTED EXAM */

export {
  examPools,
  normalizeExamDomains,
  examSelection,
  examDomainQuotas,
  balancedExamOrder,
  scopedExamIds,
  retryExamIds,
  weightedExamQuotas,
  weightedExamIds,
};
