import { BY_ID } from '../catalog/question-bank.js';
import { KEY, LS } from '../core/storage.js';
import { recoverMemorySession } from '../memory/session-journal.js';
import { normalizeExamDomains } from './sampling.js';
import { optionOrders } from '../core/question-session.js';
import { appState } from '../core/app-state.js';

function loadExam(c){
  const s = recoverMemorySession(KEY(c,'exam'),LS.get(KEY(c,'exam')));
  if(s) s.domains=normalizeExamDomains(c,s.domains,s.topic);
  if(s&&s.phase==='intro')return s;
  if(s&&['run','result'].includes(s.phase)&&Array.isArray(s.ids)&&s.ids.length&&s.ids.every(id=>Object.prototype.hasOwnProperty.call(BY_ID[c],id))){
    s.idx=Math.max(0,Math.min(s.idx||0,s.ids.length-1));
    if(s.optionOrders)for(const id of s.ids){
      const order=s.optionOrders[id],n=BY_ID[c][id].o.length;
      if(!Array.isArray(order)||order.length!==n||new Set(order).size!==n||!order.every(i=>Number.isInteger(i)&&i>=0&&i<n))
        s.optionOrders[id]=optionOrders([id],c)[id];
    }
    return s;
  }
  return {phase:'intro'};
}
const saveExam = () => LS.set(KEY(appState.route.cert,'exam'), appState.exam);

const exSel = id => (appState.exam.ans[id] || []);
const exAnswered = () => appState.exam.ids.filter(id => exSel(id).length > 0).length;

export { loadExam, saveExam, exSel, exAnswered };
