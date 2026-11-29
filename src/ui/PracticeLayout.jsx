import React, { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Icon } from './Icon.jsx'
import { DATA } from '../catalog/question-bank.js'

export function Topbar({ cert, mode, children }) {
  const [settingsOpen,setSettingsOpen]=useState(false)
  const settings=useRef(null)
  const toggle=useRef(null)
  useEffect(()=>{
    if(!settingsOpen)return
    const pointer=e=>{if(!settings.current?.contains(e.target)&&!toggle.current?.contains(e.target))setSettingsOpen(false)}
    const key=e=>{if(e.key==='Escape'){setSettingsOpen(false);toggle.current?.focus()}}
    document.addEventListener('pointerdown',pointer)
    document.addEventListener('keydown',key)
    return ()=>{document.removeEventListener('pointerdown',pointer);document.removeEventListener('keydown',key)}
  },[settingsOpen])
  return <header className="topbar"><div className="topbar-in">
    <Link className="back no-underline" id="btn-home" title="Chọn chứng chỉ" aria-label="Về trang chọn chứng chỉ" to="/"><Icon name="back"/></Link>
    <div className="brand" style={{'--accent':cert.accent}}><div className="badge" style={{background:cert.accent}}>{cert.code}</div>
      <div><b>{cert.name}</b><small>{cert.sub} • {DATA[cert.id].qs.length} câu</small></div></div>
    <div className="seg" style={{'--accent':cert.accent}}>
      {['learn','exam'].map(m=><Link key={m} to="/$cert/$mode/" params={{cert:cert.id,mode:m}} data-mode={m} className={mode===m?'on':''}>{m==='learn'?'Học':'Thi'}</Link>)}
    </div>
    <div className="spacer"/>
    {mode==='learn'&&<button ref={toggle} className="mobile-toggle btn" id="settings-toggle" aria-controls="header-actions" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(!settingsOpen)}>Tùy chọn</button>}
    <div ref={settings} id="header-actions" className="actions">{children}</div>
  </div></header>
}
export function QuestionMap({ items, current=-1, onGo, title='Danh sách câu hỏi', count, mode='learn', open, setOpen }) {
  const legend=mode==='run'?[['ok','Đã chọn'],['gray','Chưa làm']]:[['ok','Đúng'],['bad','Sai'],['gray',mode==='result'?'Bỏ trống':'Chưa làm']]
  return <aside className={'panel side'+(open?' map-open':'')}>
    <h3>{title} <span id="side-count">{count}</span><button className="map-toggle" aria-expanded={open} aria-controls="map-slot" onClick={()=>setOpen(!open)}>{open?'Thu gọn':'Mở'}</button></h3>
    <div id="map-slot"><div className="map">
      {items.map((it,i)=><button key={it.id??i} type="button" className={`node ${it.cls||''} ${i===current?'cur':''}`} data-go={i} title={`Câu ${i+1}${it.m>1?` • chọn ${it.m} đáp án`:''}`} onClick={()=>onGo(i)}>{i+1}{it.m>1&&<b className="mb">{it.m}</b>}</button>)}
    </div></div>
    <div className="legend">{legend.map(([color,label])=><span key={color}><i style={{background:'var(--'+color+')'}}/>{label}</span>)}<span><i style={{background:'var(--warn)',width:12,height:12,borderRadius:99}}/>Nhiều đáp án</span></div>
  </aside>
}
export function Progress({ value }) {
  return <div className="progress"><i style={{width:value+'%'}}/></div>
}
export function Chip({ color, children }) {
  return <span className="chip">{color&&<i style={{background:'var(--'+color+')'}}/>}{children}</span>
}
