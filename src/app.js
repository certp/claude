import { appState } from './core/app-state.js';
import { parseHash, startRouter } from './core/router.js';
import { stopTimer } from './core/timer.js';
import { installKeyboard } from './core/keyboard.js';
import { DATA, loadQuestionBank } from './catalog/question-bank.js';
import { certById } from './catalog/certificates.js';
import { showBankLoading, showBankError } from './ui/bank-status.js';
import { installShellListeners } from './ui/shell.js';
import { renderHome } from './home/home.js';
import { loadLearn } from './learn/learn-session.js';
import { renderLearn } from './learn/learn-controller.js';
import { loadExam } from './exam/exam-session.js';
import { renderExam } from './exam/exam-controller.js';

let renderGeneration = 0;
async function render(){
  const generation = ++renderGeneration;
  stopTimer();
  const r = parseHash();
  appState.beginRoute(r);
  if (!r.cert) return renderHome();
  const c = certById(r.cert);
  document.title = `${c.code} • ${r.mode==='exam'?'Thi':'Học'} • Claude Cert Practice`;
  if (!DATA[r.cert]) {
    showBankLoading();
    try {
      await loadQuestionBank(r.cert);
    } catch (error) {
      if (generation === renderGeneration)
        showBankError(r.cert, error, render);
      return;
    }
  }
  // A newer hash appState.route takes precedence over an older pending fetch.
  if (generation !== renderGeneration) return;
  if (r.mode === 'learn'){ appState.learn = loadLearn(r.cert); renderLearn(); }
  else { appState.exam = loadExam(r.cert); appState.reviewFilter = appState.reviewId = null; renderExam(); }
}
installShellListeners();
installKeyboard();
startRouter(render);
