import React, { useEffect, useRef, useState } from 'react'
import { BY_ID } from '../catalog/question-bank.js'
import { same, fmtTime } from '../core/utils.js'
import { exSel } from './exam-session.js'
import { scoreExam, weakestDomains, displayScorePercent, passMark } from './scoring.js'
import { examReviewStatus, examReviewIds } from './review.js'
import { ExamReview } from './ExamReview.jsx'
import { QuestionMap } from '../ui/PracticeLayout.jsx'
import { Icon } from '../ui/Icon.jsx'

function DomainScores({ report }) {
  const weak=weakestDomains(report)
  return <section className="panel domain-scoreboard" aria-labelledby="domain-score-heading">
    <div><h3 id="domain-score-heading">Kết quả theo từng domain</h3><p className="sub">Thống kê theo các câu thực tế trong lượt thi này, không phải scaled score của Anthropic. Domain không có câu hỏi sẽ không được đánh giá.</p></div>
    <div className="domain-scores">{report.domains.filter(d=>d.total>0).map(d=><div className="domain-score" key={d.id}>
      <div className="domain-heading"><b>D{d.id.slice(1)} · {d.vi}</b><span className="domain-count">{d.correct}/{d.total} · {displayScorePercent(d.accuracy)}%</span></div>
      <div className="domain-track" role="progressbar" aria-label={`D${d.id.slice(1)}: ${d.vi}`} aria-valuenow={Math.round(d.accuracy)} aria-valuemin={0} aria-valuemax={100}><div className="domain-fill" style={{width:d.accuracy+'%'}}/></div>
      <small>Trọng số blueprint: {d.weight}% · Sai hoặc bỏ trống: {d.incorrect} {d.unanswered>0&&`(bỏ trống ${d.unanswered})`}</small>
    </div>)}</div>
    {report.unclassified>0&&<p className="sub">{report.unclassified} câu từ lượt thi đã lưu chưa được ánh xạ vào domain chính thức.</p>}
    <div className="domain-priorities"><h3>Ưu tiên ôn thêm</h3>
      {weak.length?<ol>{weak.map(d=><li key={d.id}><b>D{d.id.slice(1)} · {d.vi}</b>: {d.correct}/{d.total} câu đúng ({displayScorePercent(d.accuracy)}%)</li>)}</ol>:<p>Không có domain nào dưới mục tiêu luyện tập 80% trong các câu đã làm.</p>}
      <p className="sub">Các domain được sắp xếp theo tỷ lệ đúng thấp nhất; kết quả ít câu chỉ mang tính tham khảo. Hãy luyện thêm trước khi đánh giá tiến bộ.</p>
    </div>
  </section>
}
export function ExamResult({ cert:c, session:s, onRetry, onRetake }) {
  const report=scoreExam(c.id,s.ids,s.ans),{total:n,correct,unanswered:un}=report,practice=!!s.practice
  const passed=practice?correct===n:report.targetReached
  const wrongIds=s.ids.filter(id=>!same(exSel(s,id),BY_ID[c.id][id].a))
  const [review,setReview]=useState(null)
  const [mapOpen,setMapOpen]=useState(false)
  const reviewSection=useRef(null)
  function openReview(filter,id){
    const ids=examReviewIds(c.id,s.ids,s.ans,filter)
    setReview({filter,id:id&&ids.includes(id)?id:ids[0]})
    setMapOpen(false)
  }
  useEffect(()=>{if(review)reviewSection.current?.scrollIntoView({behavior:'smooth',block:'start'})},[review])
  const items=s.ids.map(id=>{const status=examReviewStatus(BY_ID[c.id][id],exSel(s,id));return {id,m:BY_ID[c.id][id].m,cls:status==='unanswered'?'':status==='correct'?'done':'bad'}})
  const R=76,C=2*Math.PI*R,col=passed?'var(--ok)':'var(--bad)'
  return <div className="layout" style={{'--accent':c.accent}}>
    <QuestionMap items={items} count={`${correct}/${n}`} title="Kết quả từng câu" mode="result" onGo={i=>openReview('all',s.ids[i])} open={mapOpen} setOpen={setMapOpen}/>
    <main className="main">
      <section className="panel result">
        <div className="ring"><svg width="176" height="176" viewBox="0 0 176 176"><circle cx="88" cy="88" r={R} fill="none" stroke="var(--gray)" strokeWidth="14"/><circle cx="88" cy="88" r={R} fill="none" stroke={col} strokeWidth="14" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C*(1-report.accuracy/100)}/></svg><div className="c"><b>{correct}/{n}</b><span>{displayScorePercent(report.accuracy)}% đúng</span></div></div>
        <div>
          <div className={'verdict '+(passed?'pass':'fail')}>{practice?(passed?'Đã làm đúng tất cả':'Tiếp tục ôn tập'):(passed?'Đạt mục tiêu luyện tập':'Chưa đạt mục tiêu luyện tập')}</div>
          <p className="sub">{practice?`Lượt ôn lại câu sai: ${correct}/${n} câu đúng, không dùng để kết luận đạt hay trượt.`:passed?`Bạn đạt mục tiêu của ứng dụng: ${correct}/${n} câu đúng (tối thiểu ${passMark(n)}/${n}).`:`Bạn đúng ${correct}/${n} câu, còn thiếu ${passMark(n)-correct} câu để đạt mục tiêu luyện tập ${passMark(n)}/${n}.`}</p>
          <p className="score-note"><b>Lưu ý:</b> Ngưỡng 80% là mục tiêu luyện tập riêng của ứng dụng, không phải chuẩn đạt kỳ thi Claude. Anthropic sử dụng điểm quy đổi (scaled score) và ngưỡng 720; không có công thức quy đổi từ % câu đúng sang điểm chính thức được công bố. Câu nhiều đáp án phải chọn đúng toàn bộ mới được tính đúng trong ứng dụng.</p>
          <div className="kpis"><div className="kpi"><b style={{color:'var(--ok)'}}>{correct}</b><span>Câu Đúng</span></div><div className="kpi"><b style={{color:'var(--bad)'}}>{n-correct}</b><span>Câu sai{un>0&&` (${un} bỏ trống)`}</span></div><div className="kpi"><b>{fmtTime((s.end-s.start)/1000)}</b><span>Thời gian</span></div></div>
          <div className="actions">
            <button className="btn" id="btn-review-all" onClick={()=>review?setReview(null):openReview('all')}><Icon name="list"/><span>{review?'Ẩn xem lại':`Xem lại bài thi (${n})`}</span></button>
            <button className="btn" id="btn-wrong" disabled={!wrongIds.length} onClick={()=>openReview('missed')}><Icon name="list"/><span>Xem câu chưa đúng ({wrongIds.length})</span></button>
            <button className="btn" id="btn-retrywrong" disabled={!wrongIds.length} onClick={onRetry}><Icon name="reset"/><span>Làm lại câu sai</span></button>
            <button className="btn primary" id="btn-retake" style={{background:c.accent,borderColor:c.accent}} onClick={onRetake}><Icon name="reset"/>Thi lại</button>
          </div>
        </div>
      </section>
      <DomainScores report={report}/>
      <ExamReview cert={c} session={s} report={report} filter={review?.filter} activeId={review?.id} onReview={openReview} sectionRef={reviewSection}/>
    </main>
  </div>
}
