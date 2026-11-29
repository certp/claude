import React from 'react'
import { BY_ID } from '../catalog/question-bank.js'
import { displayedQuestion } from '../core/question-session.js'
import { exSel } from './exam-session.js'
import { examReviewStatus, examReviewIds, answerLetters } from './review.js'
import { QuestionCard, Explanation } from '../ui/QuestionCard.jsx'
import { MemoryTag } from '../memory/MemoryTag.jsx'
import { Icon } from '../ui/Icon.jsx'

export function ExamReview({ cert, session, report, filter, activeId, onReview, sectionRef, memoryTagFor }) {
  if(!filter)return null
  const reviewedIds=examReviewIds(cert.id,session.ids,session.ans,filter)
  const id=reviewedIds.includes(activeId)?activeId:reviewedIds[0]
  const pos=reviewedIds.indexOf(id)
  const question=id?displayedQuestion(BY_ID[cert.id][id],session):null
  const selected=id?exSel(session,id):[]
  const status=question?examReviewStatus(question,selected):null
  const {total:n,correct,unanswered:un}=report
  const filters=[['all',`Tất cả (${n})`],['correct',`Đúng (${correct})`],['incorrect',`Sai (${n-correct-un})`],['unanswered',`Bỏ trống (${un})`],['missed',`Chưa đúng (${n-correct})`]]
  return <section ref={sectionRef} className="review" id="exam-review" aria-labelledby="review-heading">
    <h3 id="review-heading">Xem lại câu trả lời</h3>
    <div className="review-filters" role="group" aria-label="Lọc câu hỏi theo kết quả">{filters.map(([value,label])=><button key={value} type="button" className="review-filter" data-review-filter={value} aria-pressed={filter===value} onClick={()=>onReview(value)}>{label}</button>)}</div>
    {question?<div className="rv" data-status={status}>
      <section className="panel qcard">
        <QuestionCard question={question} number={session.ids.indexOf(id)+1} selected={selected} mode="review" showResult status={status} memoryTag={memoryTagFor?memoryTagFor(id):<MemoryTag cert={cert.id} id={id}/>}/>
        <div className="hint review-answer"><b>Bạn chọn:</b> {answerLetters(question,selected)} · <b className="answer-right">Đáp án đúng:</b> {answerLetters(question,question.a)}</div>
        {(question.e||question.tip)&&<div className="feedback review-explain"><Explanation question={question}/></div>}
      </section>
      <div className="review-pager">
        <button className="btn" id="btn-review-prev" disabled={pos===0} onClick={()=>onReview(filter,reviewedIds[pos-1])}><Icon name="arrowL"/>Câu trước</button>
        <span>{pos+1}/{reviewedIds.length} trong bộ lọc</span>
        <button className="btn" id="btn-review-next" disabled={pos===reviewedIds.length-1} onClick={()=>onReview(filter,reviewedIds[pos+1])}>Câu tiếp <Icon name="arrowR"/></button>
      </div>
    </div>:<p className="panel review-empty">Không có câu hỏi trong bộ lọc này.</p>}
  </section>
}
