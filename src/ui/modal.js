import { $, esc } from '../core/utils.js';

let activeDismiss;
function dismissModal(){activeDismiss?.();}

function confirmBox({title, text, ok='Đồng ý', cancel='Hủy', danger=false}){
  dismissModal();
  return new Promise(res => {
    const root = $('#modal-root');
    root.innerHTML = `<div class="overlay"><div class="modal" role="dialog" aria-modal="true">
      <h3>${esc(title)}</h3><p>${text}</p>
      <div class="row"><button class="btn" data-x="0">${esc(cancel)}</button><button class="btn ${danger?'danger':'primary'}" data-x="1">${esc(ok)}</button></div></div></div>`;
    const done = v => { root.innerHTML=''; document.removeEventListener('keydown', onKey, true); activeDismiss=undefined; res(v); };
    activeDismiss=()=>done(false);
    const onKey = e => { if (e.key==='Escape'){ e.stopPropagation(); done(false); } else if (e.key==='Enter'){ e.preventDefault(); e.stopPropagation(); } };
    document.addEventListener('keydown', onKey, true);
    root.querySelector('.overlay').addEventListener('click', e => {
      if (e.target.classList.contains('overlay')) done(false);
      const b = e.target.closest('[data-x]'); if (b) done(b.dataset.x==='1');
    });
    root.querySelector('[data-x="1"]').focus();
  });
}

export { confirmBox, dismissModal };
