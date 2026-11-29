import { useEffect, useRef, useState } from 'react'
import { KEY, LS } from '../core/storage.js'

export function useSession(cert, mode, initial) {
  const [session,setSession]=useState(initial)
  const current=useRef(initial)
  function replace(next, persist=true) {
    current.current=next
    if(persist)LS.set(KEY(cert,mode),next)
    setSession(next)
  }
  return {session,current,replace}
}
export function useKeyboard(handler, disabled=false) {
  useEffect(()=>{
    if(disabled)return
    const key=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,select,textarea,button,a,[contenteditable]'))return
      handler(e)
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[handler,disabled])
}
export function useQuestionNavigation() {
  const [mapOpen,setMapOpen]=useState(false)
  const card=useRef(null)
  const scroll=()=>{
    setMapOpen(false)
    if(window.matchMedia('(max-width:760px)').matches)card.current?.scrollIntoView({block:'start'})
    else window.scrollTo({top:0,behavior:'smooth'})
  }
  return {mapOpen,setMapOpen,card,scroll}
}
