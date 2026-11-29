import { DATA } from '../catalog/question-bank.js';
import { ic } from '../ui/icons.js';
import { $ } from '../core/utils.js';
import { go } from '../core/router.js';
import { appState } from '../core/app-state.js';

function topbar(c, actionsHtml){
  return `<header class="topbar"><div class="topbar-in">
    <button class="back" id="btn-home" title="Chọn chứng chỉ" aria-label="Về trang chọn chứng chỉ">${ic('back')}</button>
    <div class="brand" style="--accent:${c.accent}"><div class="badge" style="background:${c.accent}">${c.code}</div>
      <div><b>${c.name}</b><small>${c.sub} • ${DATA[c.id].qs.length} câu</small></div></div>
    <div class="seg" style="--accent:${c.accent}">
      <button data-mode="learn" class="${appState.route.mode==='learn'?'on':''}">Học</button>
      <button data-mode="exam" class="${appState.route.mode==='exam'?'on':''}">Thi</button></div>
    <div class="spacer"></div>
    ${appState.route.mode==='learn' ? '<button class="mobile-toggle btn" id="settings-toggle" aria-controls="header-actions" aria-expanded="false">Tùy chọn</button>' : ''}
    <div id="header-actions" class="actions">${actionsHtml||''}</div></div></header>`;
}
function closeSettings(){
  const toggle = $('#settings-toggle');
  appState.settingsOpen = false;
  toggle?.setAttribute('aria-expanded','false');
}
function installShellListeners(){
  const onPointer = e => {
    if (appState.settingsOpen && !e.target.closest('#settings-toggle,#header-actions')) closeSettings();
  };
  const onKey = e => {
    if (appState.settingsOpen && e.key === 'Escape'){
      closeSettings();
      $('#settings-toggle')?.focus();
    }
  };
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
  return ()=>{
    document.removeEventListener('pointerdown', onPointer);
    document.removeEventListener('keydown', onKey);
  };
}
function bindTop(){
  const toggle = $('#settings-toggle');
  if (toggle){
    const update = () => toggle.setAttribute('aria-expanded', String(appState.settingsOpen));
    update();
    toggle.onclick = () => { appState.settingsOpen = !appState.settingsOpen; update(); };
  }
  const heading = $('.side h3');
  if (heading){
    const button = document.createElement('button');
    button.className = 'map-toggle';
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-controls','map-slot');
    button.textContent = 'Mở';
    heading.append(button);
    button.onclick = () => {
      const open = heading.parentElement.classList.toggle('map-open');
      button.setAttribute('aria-expanded', String(open));
      button.textContent = open ? 'Thu gọn' : 'Mở';
    };
  }
  $('#btn-home').onclick = () => go('#/');
  document.querySelectorAll('.seg [data-mode]').forEach(b => b.onclick = () => go(`#/${appState.route.cert}/${b.dataset.mode}`));
}

function scrollToQuestion(){
  if (window.matchMedia('(max-width:760px)').matches){
    $('.map-open .map-toggle')?.click();
    $('.qcard')?.scrollIntoView({block:'start'});
  } else window.scrollTo({top:0,behavior:'smooth'});
}

export { topbar, bindTop, scrollToQuestion, installShellListeners };
