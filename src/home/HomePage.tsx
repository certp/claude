import { Link } from '@tanstack/react-router'
import { useEffect, useState, type CSSProperties } from 'react'
import { CERTS } from '../catalog/certificates.js'
import { QUESTION_COUNTS } from '../catalog/question-bank.js'
import { KEY, LS } from '../core/storage.js'
import { BackupPanel } from '../backup/BackupPanel'

type Progress = { checked?: Record<string, boolean>; order?: string[] }
type ProgressByCert = Record<string, Progress | null>

export function HomePage() {
  const [progress, setProgress] = useState<ProgressByCert>({})
  function refreshProgress() {
    setProgress(Object.fromEntries(CERTS.map(cert => [cert.id, LS.get(KEY(cert.id, 'learn'))])))
  }
  useEffect(() => { refreshProgress() }, [])
  return (
    <main className="home">
      <span className="eyebrow">Practice • Offline</span>
      <h1>Luyện thi <span>Claude Certification</span></h1>
      <p className="lead">Chọn một chứng chỉ để bắt đầu. Học từng câu với giải thích chi tiết, hoặc chọn số câu để thi thử.</p>
      <div className="cards">
        {CERTS.map(cert => {
          const count = QUESTION_COUNTS[cert.id as keyof typeof QUESTION_COUNTS]
          const saved = progress[cert.id]
          const done = Object.keys(saved?.checked || {}).length
          return (
            <Link key={cert.id} to="/$cert/$mode/" params={{ cert: cert.id, mode: 'learn' }}
              data-cert={cert.id} className="cert-card no-underline text-ink" style={{ '--accent': cert.accent } as CSSProperties}>
              <div className="badge">{cert.code}</div>
              <div><h2>{cert.name}</h2></div>
              <div className="sub">{cert.sub}</div>
              <div className="desc">{cert.desc}</div>
              <div className="bar"><i style={{ width: `${Math.round(done / count * 100)}%` }} /></div>
              <div className="meta">
                <span><b>{count}</b> câu hỏi{done > 0 && <> • Đã học <b>{done}</b></>}</span>
                <span className="go">{saved?.order?.length ? 'Tiếp tục' : 'Bắt đầu'}
                  <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </span>
              </div>
            </Link>
          )
        })}
      </div>
      <BackupPanel onImported={refreshProgress} />
    </main>
  )
}
