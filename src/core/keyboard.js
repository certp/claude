import { BY_ID } from '../catalog/question-bank.js';
import { $ } from './utils.js';
import { appState } from './app-state.js';
import { displayedQuestion } from './question-session.js';
import { saveLearn } from '../learn/learn-session.js';
import { saveExam, exSel } from '../exam/exam-session.js';
import { learnGo, learnCheck, paintLearn } from '../learn/learn-controller.js';
import { examGo, paintExam } from '../exam/exam-controller.js';
import { toggleSel } from '../ui/question-card.js';

function installKeyboard(){
  const onKey = e => {
    if (!appState.route.cert || $('#modal-root')?.firstChild || e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input,select,textarea,button,[contenteditable]')) return;
    if (appState.route.mode==='learn' && appState.learn?.order.length){
      const id = appState.learn.order[appState.learn.idx], q = displayedQuestion(BY_ID[appState.route.cert][id], appState.learn), checked = appState.learn.checked[id] || appState.reveal;
      if (e.key==='ArrowRight') learnGo(appState.learn.idx+1);
      else if (e.key==='ArrowLeft') learnGo(appState.learn.idx-1);
      else if (e.key==='Enter'){ e.preventDefault(); checked ? learnGo(appState.learn.idx+1) : learnCheck(); }
      else if (/^[1-9]$/.test(e.key) && !checked && q.o[+e.key-1]){ appState.learn.ans[id] = toggleSel(q, appState.learn.ans[id]||[], q.o[+e.key-1].k); saveLearn(); paintLearn(); }
    } else if (appState.route.mode==='exam' && appState.exam && appState.exam.phase==='run'){
      const id = appState.exam.ids[appState.exam.idx], q = displayedQuestion(BY_ID[appState.route.cert][id], appState.exam);
      if (e.key==='ArrowRight') examGo(appState.exam.idx+1);
      else if (e.key==='ArrowLeft') examGo(appState.exam.idx-1);
      else if (/^[1-9]$/.test(e.key) && q.o[+e.key-1]){ appState.exam.ans[id] = toggleSel(q, exSel(id), q.o[+e.key-1].k); saveExam(); paintExam(); }
    }
  };
  document.addEventListener('keydown', onKey);
  return ()=>document.removeEventListener('keydown', onKey);
}

export { installKeyboard };
