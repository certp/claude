import { BY_ID, ALL_IDS } from '../catalog/question-bank.js';
import { KEY } from '../core/storage.js';
import { same } from '../core/utils.js';
import { optionOrders } from '../core/question-session.js';
import { memoryFilterValue } from '../memory/ledger.js';
import { memoryEvent } from '../memory/history.js';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.js';
import { learnOrder } from './learn-session.js';

export function learnStats(cert,session){
  let ok=0,ko=0;
  for(const id of session.order)if(session.checked[id]){
    if(same(session.ans[id]||[],BY_ID[cert][id].a))ok++;else ko++;
  }
  return {ok,ko,left:session.order.length-ok-ko};
}
export function checkAnswer(cert,session,reveal=false){
  const id=session.order[session.idx];
  if(!id||session.checked[id]||reveal)return null;
  const q=BY_ID[cert][id],selected=session.ans[id]||[];
  if(selected.length!==q.m)return null;
  const key=KEY(cert,'learn'),clean=ensureMemorySession(key,session);
  if(!clean)return null;
  const next={...clean,checked:{...clean.checked,[id]:true}};
  return saveMemoryTransition(key,next,[memoryEvent(cert,id,same(selected,q.a),'learn')]);
}
export function newRound(cert,session,filter=session.memoryFilter){
  const clean=ensureMemorySession(KEY(cert,'learn'),session);
  if(!clean)return null;
  const next={...clean,memoryFilter:memoryFilterValue(filter),retry:false,idx:0,ans:{},checked:{}};
  delete next.fullOrder;
  next.order=learnOrder(cert,next);
  next.optionOrders=next.shuffle?optionOrders(next.order,cert):null;
  return next;
}
export function changeOrder(cert,session,rnd,force=false){
  if(!force&&rnd===session.shuffle&&!session.retry)return session;
  const next={...session,retry:false,shuffle:rnd,idx:0,optionOrders:rnd?optionOrders(ALL_IDS(cert),cert):null};
  delete next.fullOrder;
  next.order=learnOrder(cert,next,rnd);
  return next;
}
export function retryWrong(cert,session){
  const wrong=session.order.filter(id=>session.checked[id]&&!same(session.ans[id]||[],BY_ID[cert][id].a));
  if(!wrong.length)return session;
  const next={...session,ans:{...session.ans},checked:{...session.checked},retry:true,order:wrong,idx:0};
  if(!session.retry)next.fullOrder=session.order.slice();
  for(const id of wrong){delete next.ans[id];delete next.checked[id];}
  return next;
}
export function exitRetry(session){
  if(!session.retry)return session;
  const next={...session,order:session.fullOrder,retry:false,idx:0};
  delete next.fullOrder;
  return next;
}
export function resetRound(cert,session){
  const clean=ensureMemorySession(KEY(cert,'learn'),session);
  if(!clean)return null;
  const next={topic:clean.topic,size:clean.size,memoryFilter:clean.memoryFilter,shuffle:clean.shuffle,
    optionOrders:clean.shuffle?optionOrders(ALL_IDS(cert),cert):null,order:learnOrder(cert,clean),idx:0,ans:{},checked:{}};
  return next;
}
