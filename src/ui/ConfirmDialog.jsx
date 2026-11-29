import { buttonClass } from './classes.js'
import React, { useEffect, useRef } from 'react'
export function ConfirmDialog({ title, children, confirmLabel='Đồng ý', cancelLabel='Hủy', danger=false, onConfirm, onCancel }) {
  const confirm=useRef(null)
  useEffect(()=>{
    const previous=document.activeElement
    confirm.current?.focus()
    return ()=>previous?.focus?.()
  },[])
  useEffect(()=>{
    const key=e=>{
      if(e.key==='Escape'){e.stopPropagation();onCancel()}
      else if(e.key==='Enter'){e.preventDefault();e.stopPropagation()}
    }
    document.addEventListener('keydown',key,true)
    return ()=>document.removeEventListener('keydown',key,true)
  },[onCancel])
  return <div id="modal-root"><div className="overlay fixed inset-0 z-50 grid place-items-center bg-[rgba(10,12,28,.55)] p-5 backdrop-blur-[3px] motion-safe:animate-dialog-fade" onClick={e=>{if(e.target===e.currentTarget)onCancel()}}>
    <div className="modal w-full max-w-[420px] rounded-[20px] bg-surface p-[26px] shadow-[0_24px_60px_rgba(0,0,0,.35)] motion-safe:animate-dialog-pop [&_h3]:mb-2 [&_h3]:text-[19px] [&_p]:mb-[22px] [&_p]:text-muted" role="dialog" aria-modal="true" aria-label={title}>
      <h3>{title}</h3><p>{children}</p>
      <div className="row flex justify-end gap-2.5"><button className={buttonClass()} data-x="0" onClick={onCancel}>{cancelLabel}</button><button ref={confirm} className={buttonClass(danger?'danger':'primary')} data-x="1" onClick={onConfirm}>{confirmLabel}</button></div>
    </div>
  </div></div>
}
