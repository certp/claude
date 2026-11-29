import React from 'react'
import { BLUEPRINTS } from '../catalog/certificates.js'
import { examCount, examSizeOptions } from '../catalog/selectors.js'
import { examSelection, examPools, normalizeExamDomains, examDomainQuotas } from './sampling.js'
import { passMark } from './scoring.js'
import { Icon } from '../ui/Icon.jsx'

export function ExamIntro({ cert:c, session:s, replace, onStart }) {
  const choice=s.size||'OFFICIAL',scope=examSelection(c.id,s.domains,s.topic)
  const {total,domains,all}=scope
  const n=examCount(choice,total,c.id),quota=examDomainQuotas(c.id,n,scope),pools=examPools(c.id)
  function setDomains(ids){const next={...s,domains:ids};delete next.topic;replace(next)}
  return <div className="layout single" style={{'--accent':c.accent}}><main className="main"><section className="panel hero">
    <div className="badge" style={{background:c.accent}}>{c.code}</div><h2>Thi thử {c.name}</h2>
    <fieldset className="exam-domains"><legend>Domain thi</legend>
      <div className="exam-domain-toolbar"><span>{domains.length} domain đã chọn · {total} câu</span>
        <button type="button" className="btn" id="exam-select-all" onClick={()=>setDomains(normalizeExamDomains(c.id))}>Chọn tất cả</button>
        <button type="button" className="btn" id="exam-clear-all" onClick={()=>setDomains([])}>Bỏ chọn hết</button></div>
      <div className="exam-domain-grid">{BLUEPRINTS[c.id].domains.map(d=><label key={d.id} className="exam-domain-option">
        <input type="checkbox" data-exam-domain={d.id} checked={domains.includes(d.id)} disabled={!pools[d.id].length} onChange={e=>setDomains(e.target.checked?[...domains,d.id]:domains.filter(id=>id!==d.id))}/>
        <span><b>D{d.id.slice(1)} · {d.vi}</b><small>{pools[d.id].length} câu · {d.weight}% blueprint</small></span></label>)}</div>
    </fieldset>
    <label className="btn">Số câu <select id="question-count" value={choice} onChange={e=>replace({...s,size:e.target.value})}>{examSizeOptions(c.id,all).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    <p role="status">{!n?'Chọn ít nhất một domain có câu hỏi để bắt đầu thi.':n===total?`Dùng toàn bộ ${total} câu trong các domain đã chọn; tỷ lệ theo ngân hàng câu hỏi.`:domains.length===1?`Thi riêng domain đã chọn: ${n}/${total} câu ngẫu nhiên.`:all?`Chọn ngẫu nhiên ${n} câu theo trọng số của Anthropic (blueprint trước 07/12/2026).`:`Trộn ${n} câu từ ${domains.length} domain theo trọng số tương đối; mỗi domain có ít nhất một câu khi đủ số lượng. Đây là bài luyện tập tùy chỉnh.`}</p>
    {n>0&&<details className="blueprint-distribution" open={!all}><summary>Phân bổ {n} câu theo domain</summary><ul>{BLUEPRINTS[c.id].domains.filter(d=>domains.includes(d.id)).map(d=><li key={d.id}>D{d.id.slice(1)} · {d.vi}: {quota[d.id]} câu</li>)}</ul></details>}
    <p className="sub">Mục tiêu 80% chỉ dùng để tự đánh giá khi luyện tập. Anthropic chấm theo scaled score và không công bố công thức quy đổi từ tỷ lệ đúng.</p>
    <p className="sub"><a href={BLUEPRINTS[c.id].source} target="_blank" rel="noopener noreferrer">Exam Guide chính thức (November 2026)</a></p>
    <div className="rules"><div className="rule"><b>{n}</b><span>câu hỏi ngẫu nhiên</span></div><div className="rule"><b>≥ {passMark(n)}</b><span>câu đúng theo mục tiêu luyện tập</span></div><div className="rule"><b>80%</b><span>Mục tiêu luyện tập (không phải điểm chuẩn Anthropic)</span></div></div>
    <button className="btn primary lg" id="btn-start" disabled={!n} style={{background:c.accent,borderColor:c.accent}} onClick={onStart}><Icon name="play"/>Bắt đầu thi</button>
  </section></main></div>
}
