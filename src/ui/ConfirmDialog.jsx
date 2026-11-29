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
  return <div id="modal-root"><div className="overlay" onClick={e=>{if(e.target===e.currentTarget)onCancel()}}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <h3>{title}</h3><p>{children}</p>
      <div className="row"><button className="btn" data-x="0" onClick={onCancel}>{cancelLabel}</button><button ref={confirm} className={'btn '+(danger?'danger':'primary')} data-x="1" onClick={onConfirm}>{confirmLabel}</button></div>
    </div>
  </div></div>
}
