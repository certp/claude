import React from 'react'
import { Topbar } from '../ui/PracticeLayout.jsx'
import { useSession } from '../ui/usePractice.jsx'
import { ExamIntro } from './ExamIntro.jsx'
import { ExamRun } from './ExamRun.jsx'
import { ExamResult } from './ExamResult.jsx'
import { startExam, submitExam, retryExam, retakeExam } from './exam-actions.js'

export function ExamPage({ cert, initial }) {
  const {session,current,replace}=useSession(cert.id,'exam',initial)
  function transition(action,persist=true){
    const next=action(cert.id,current.current)
    if(next){replace(next,persist);window.scrollTo(0,0)}
  }
  if(session.phase==='run')return <ExamRun cert={cert} session={session} current={current} replace={replace} onSubmit={()=>transition(submitExam,false)}/>
  return <>
    <Topbar cert={cert} mode="exam"/>
    {session.phase==='intro'?<ExamIntro cert={cert} session={session} replace={replace} onStart={()=>transition(startExam)}/>:
      <ExamResult cert={cert} session={session} onRetry={()=>transition(retryExam)} onRetake={()=>transition(retakeExam)}/>}
  </>
}
