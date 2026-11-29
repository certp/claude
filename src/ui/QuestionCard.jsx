import React from 'react'
import { L, same } from '../core/utils.js'
import { formatQuestionStem } from './question-card.js'
import { Icon } from './Icon.jsx'

// Only the curated question bank contains rich HTML. All application controls
// and labels are React elements; data is never used as executable event markup.
function Rich({ html, className }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />
}
function LocalizedRich({ en, vi, language }) {
  return <>
    <Rich html={language === 'vi' || language === 'both' ? vi : en} />
    {language === 'both' && <Rich className="en" html={en} />}
  </>
}
export function QuestionCard({ question: q, number, mode, selected = [], checked = false, showResult = false, status, memoryTag, language = 'en', peek = false, onPeek, onSelect }) {
  const multi = q.m > 1
  const lang = mode === 'learn' && q.v ? (peek ? 'both' : language) : 'en'
  const locked = checked || mode === 'review'
  const labels = {correct:'✓ Chính xác', incorrect:'✗ Chưa đúng', unanswered:'Chưa trả lời'}
  return <>
    <div className="qhead">
      <span className="qnum">Câu {number}</span>
      {mode === 'review' && status && <span className={'tag review-result '+status}>{labels[status]}</span>}
      {multi ? <span className="tag">Chọn {q.m} đáp án</span> : <span>Chọn 1 đáp án</span>}
      {mode !== 'exam' && q.qualityFlags?.includes('content') && <span className="quality-tag content" title="Câu hỏi hoặc lựa chọn có thể bị thiếu, sai chữ hoặc không đầy đủ.">Nội dung có thể bị lỗi</span>}
      {mode !== 'exam' && q.qualityFlags?.includes('answer') && <span className="quality-tag answer" title="Đáp án đang dùng để chấm điểm có thể chưa chính xác hoặc chưa được xác minh.">Đáp án có thể sai</span>}
      {mode !== 'exam' && memoryTag}
      {mode === 'learn' && q.v && language !== 'both' && <button type="button" id="btn-peek" className={'peek '+(peek?'on':'')} onClick={onPeek}>{peek?'Ẩn bản dịch':'EN+VI'}</button>}
    </div>
    <div className="qtext rich">
      <LocalizedRich en={formatQuestionStem(q.q)} vi={formatQuestionStem(q.v?.q ?? q.q)} language={lang}/>
    </div>
    <div className={'opts '+(multi?'multi':'')}>
      {q.o.map((op,i)=>{
        const correct=q.a.includes(op.k), chosen=selected.includes(op.k)
        const cls='opt'+(showResult ? correct?' right':chosen?' wrong':'' : chosen?' sel':'')
        return <button type="button" key={op.k} className={cls} data-opt={op.k} disabled={locked} aria-pressed={chosen} onClick={()=>onSelect?.(op.k)}>
          <span className="mark">{showResult ? correct?<Icon name="check"/>:chosen?'✗':L(i) : L(i)}</span>
          <div className="t rich">
            <LocalizedRich en={op.h} vi={q.v?.o[i] ?? op.h} language={lang}/>
            {mode==='review' && showResult && (chosen||correct) && <span className="choice-flags">
              {chosen && <span className="choice-flag chosen">Bạn đã chọn</span>}
              {correct && <span className="choice-flag correct">Đáp án đúng</span>}
            </span>}
          </div>
        </button>
      })}
    </div>
  </>
}
export function AnswerTip({ question: q }) {
  const tip=q.tip
  if (!tip || typeof tip.text!=='string') return null
  const caution=tip.kind==='caution'
  const cues=!caution && Array.isArray(tip.cues)?tip.cues:[]
  return <aside className={'answer-tip'+(caution?' caution':'')}>
    <h5>{caution?'Lưu ý khi làm câu này':'Mẹo nhận diện đáp án'}</h5>
    <p>{tip.text}</p>
    {!caution && tip.contrast && <p className="tip-contrast"><b>Phân biệt với câu dễ nhầm:</b> {tip.contrast}</p>}
    {cues.length>0 && <div className="tip-keywords"><b>Cụm từ cần nhận diện (chỉ trong ngữ cảnh câu này):</b> {cues.map((cue,i)=><React.Fragment key={i}>{i>0?' · ':''}<code>{cue.label||cue.phrase}</code></React.Fragment>)}</div>}
  </aside>
}
export function Explanation({ question: q }) {
  return <>{q.e && <div className="why rich"><b>Giải thích:</b> <Rich html={q.e}/></div>}<AnswerTip question={q}/></>
}
export function Feedback({ question: q, selected, reveal=false }) {
  const ok=same(selected,q.a), none=!selected.length&&reveal
  const letters=q.a.map(k=>L(q.o.findIndex(o=>o.k===k))).sort().join(', ')
  return <div className={'feedback '+(none?'info':ok?'ok':'ko')}>
    <h4>{none?'? đáp án':ok?'✓ Chính xác!':'✗ Chưa đúng'}</h4>
    <div className="ans">Đáp án đúng: <b>{letters}</b></div>
    <Explanation question={q}/>
  </div>
}
