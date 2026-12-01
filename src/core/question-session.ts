import type { QuestionBank, QuestionContent, OptionOrders } from '../catalog/types';
import { shuffle } from './utils.ts';

function optionOrders(ids: string[], bank: QuestionBank): Record<string, number[]> {
  return Object.fromEntries(ids.map((id) => [id, shuffle(bank.byId[id].o.map((_, i) => i))]));
}

function displayedQuestion<T extends QuestionContent>(
  q: T,
  state: { optionOrders?: OptionOrders },
): T {
  const order = state.optionOrders?.[q.id];
  if (!order) return q;
  const translation = q.v;

  return {
    ...q,
    o: order.map((i) => q.o[i]),
    v: translation && { ...translation, o: order.map((i) => translation.o[i]) },
  };
}

export { optionOrders, displayedQuestion };
