import { appState } from './core/app-state.js';
import { stopTimer } from './core/timer.js';
import { installKeyboard } from './core/keyboard.js';
import { DATA, loadQuestionBank } from './catalog/question-bank.js';
import { showBankLoading, showBankError } from './ui/bank-status.js';
import { installShellListeners } from './ui/shell.js';
import { dismissModal } from './ui/modal.js';
import { loadLearn } from './learn/learn-session.js';
import { renderLearn } from './learn/learn-controller.js';
import { loadExam } from './exam/exam-session.js';
import { renderExam } from './exam/exam-controller.js';
import { LS } from './core/storage.js';

// Client-only adapter for the existing question controllers. React owns its
// lifecycle; it never renders or accesses browser storage during prerender.
function mountPractice(route){
  let disposed=false;
  appState.beginRoute(route);
  appState.learn=appState.exam=null;
  appState.language=LS.get('ccprac.v1.lang')||'en';
  const cleanupShell=installShellListeners();
  const cleanupKeyboard=installKeyboard();
  async function render(){
    if(disposed)return;
    stopTimer();
    if(!DATA[route.cert]){
      showBankLoading();
      try{await loadQuestionBank(route.cert);}
      catch(error){if(!disposed)showBankError(route.cert,error,render);return;}
    }
    if(disposed)return;
    if(route.mode==='learn'){appState.learn=loadLearn(route.cert);renderLearn();}
    else{appState.exam=loadExam(route.cert);appState.clearReview();renderExam();}
  }
  void render();
  return ()=>{
    disposed=true;
    stopTimer();
    cleanupShell();
    cleanupKeyboard();
    appState.beginRoute({cert:null,mode:null});
    dismissModal();
  };
}

export { mountPractice };
