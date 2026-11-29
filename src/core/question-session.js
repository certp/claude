import { BY_ID } from '../catalog/question-bank.js';
import { shuffle } from './utils.js';

function optionOrders(ids, cert){
  return Object.fromEntries(ids.map(id => [id, shuffle(BY_ID[cert][id].o.map((_, i) => i))]));
}
function displayedQuestion(q, state){
  const order = state.optionOrders?.[q.id];
  if (!order) return q;
  return {...q, o:order.map(i => q.o[i]), v:q.v && {...q.v, o:order.map(i => q.v.o[i])}};
}

export { optionOrders, displayedQuestion };
