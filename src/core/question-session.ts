import type { QuestionBank, QuestionMetadata, OptionOrders } from '#/catalog/types.ts';

import { shuffle } from './utils.ts';

function optionOrders(ids: string[], bank: QuestionBank): Record<string, number[]> {
  return Object.fromEntries(ids.map((id) => [id, shuffle(bank.byId[id].o.map((_, i) => i))]));
}

function displayedQuestion<T extends QuestionMetadata>(
  q: T,
  state: { optionOrders?: OptionOrders },
): T {
  const order = state.optionOrders?.[q.id];
  if (!order) return q;

  return {
    ...q,
    o: order.map((i) => q.o[i]),
  };
}

export { optionOrders, displayedQuestion };
