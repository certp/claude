import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { loadQuestionBank } from '../catalog/question-bank.js'
import { certById } from '../catalog/certificates.js'
import { loadLearn } from '../learn/learn-session.js'
import { loadExam } from '../exam/exam-session.js'
import { LearnPage } from '../learn/LearnPage.jsx'
import { ExamPage } from '../exam/ExamPage.jsx'

interface Props { cert: string; mode: 'learn' | 'exam' }
type Ready = { initial: ReturnType<typeof loadLearn> | ReturnType<typeof loadExam> }
export function PracticePage({ cert, mode }: Props) {
  const [ready, setReady] = useState<Ready | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let canceled = false
    setError(null)
    setReady(null)
    loadQuestionBank(cert).then(() => {
      if (!canceled) setReady({ initial: mode === 'learn' ? loadLearn(cert) : loadExam(cert) })
    }).catch((error: unknown) => {
      if (!canceled) setError(error instanceof Error ? error.message : String(error))
    })
    return () => { canceled = true }
  }, [cert, mode, attempt])
  const certificate = certById(cert)
  if (error) return <main className="home" role="alert"><h1>Không thể tải bộ câu hỏi</h1><p className="lead">Vui lòng kiểm tra kết nối hoặc thử tải lại.</p><p className="sub">{error}</p><div className="actions"><button className="btn primary" id="retry-bank" onClick={() => setAttempt(n => n+1)}>Thử lại</button><Link className="btn" id="back-home" to="/">Về trang chủ</Link></div></main>
  if (!ready || !certificate) return <main className="home" role="status" aria-live="polite"><h1>Đang tải bộ câu hỏi…</h1><p className="lead">Vui lòng chờ trong giây lát.</p></main>
  return <div id="app" className="min-h-screen">{mode === 'learn' ? <LearnPage cert={certificate} initial={ready.initial} /> : <ExamPage cert={certificate} initial={ready.initial} />}</div>
}
