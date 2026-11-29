import { buttonClass } from '../ui/classes.js'
import { useEffect, useRef, useState } from 'react'
import { QUESTION_COUNTS } from '../catalog/question-bank.js'
import { KEY, LS } from '../core/storage.js'
import { memoryExportText, memoryImportText } from './backup-service.js'

type Mode = 'export' | 'import' | null
type Policy = 'keep' | 'restore'
type Message = { text: string; error?: boolean }
const pendingMessage = 'Có thống kê chưa ghi được vào bộ nhớ. Hãy kiểm tra dung lượng rồi tải lại trang hoặc export để thử lưu lại.'
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)

export function BackupPanel({ onImported }: { onImported: () => void }) {
  const [mode, setMode] = useState<Mode>(null)
  const [text, setText] = useState('')
  const [policy, setPolicy] = useState<Policy>('keep')
  const [message, setMessage] = useState<Message>({ text: '' })
  const textarea = useRef<HTMLTextAreaElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const exportButton = useRef<HTMLButtonElement>(null)
  const importButton = useRef<HTMLButtonElement>(null)
  const transferGeneration = useRef(0)

  useEffect(() => {
    const pending = Object.keys(QUESTION_COUNTS).some(cert =>
      ['learn', 'exam'].some(mode => LS.get(KEY(cert, mode))?.memoryPending?.length))
    if (pending) setMessage({ text: pendingMessage, error: true })
    return () => { transferGeneration.current++ }
  }, [])

  useEffect(() => {
    if (mode) {
      textarea.current?.focus()
      if (mode === 'export') textarea.current?.select()
    }
  }, [mode])

  function open(next: Exclude<Mode, null>, value = '') {
    transferGeneration.current++
    setMode(next)
    setText(value)
    setPolicy('keep')
  }
  function hide() {
    transferGeneration.current++
    setMode(null)
    setText('')
    if (input.current) input.current.value = ''
  }
  function exportAll() {
    try {
      const result = memoryExportText()
      open('export', result.text)
      setMessage({ text: 'Đã tạo full backup với ' + result.count + ' lượt trả lời, tiến độ Học/Thi và cài đặt.' })
    } catch (error) {
      setMessage({ text: 'Không thể export: ' + errorText(error), error: true })
    }
  }
  function importText(value: string) {
    try {
      const result = memoryImportText(value, policy)
      hide()
      onImported()
      setMessage({ text: 'Đã hợp nhất ' + result.added + ' lượt mới; ' + result.existing + ' lượt đã tồn tại.' +
        ('full' in result && result.full ? ' Khôi phục ' + result.restored + ' mục; giữ ' + result.kept + ' mục trên thiết bị này.' : '') })
    } catch (error) {
      setMessage({ text: 'Không thể import: ' + errorText(error), error: true })
    }
  }
  async function transfer() {
    if (mode === 'import') { importText(text); return }
    if (mode !== 'export') return
    const generation = transferGeneration.current
    textarea.current?.focus()
    textarea.current?.select()
    let copied = false
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); copied = true }
      else if (typeof document.execCommand === 'function') copied = document.execCommand('copy')
    } catch { /* keep manually selectable text */ }
    if (generation !== transferGeneration.current) return
    setMessage({ text: copied ? 'Đã sao chép JSON.' :
      'Không thể tự động sao chép. Hãy dùng Cmd+C / Ctrl+C hoặc menu Sao chép trên thiết bị.', error: !copied })
  }
  function transferFile() {
    if (mode === 'import') { input.current?.click(); return }
    if (mode !== 'export') return
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'claude-backup-' + new Date().toISOString().slice(0, 10) + '.json'
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage({ text: 'Đã tạo file JSON.' })
    } catch (error) {
      setMessage({ text: 'Không thể export: ' + errorText(error), error: true })
    }
  }
  async function readFile(file?: File) {
    if (!file || mode !== 'import') return
    const generation = transferGeneration.current
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('File vượt quá 10 MB.')
      const value = await file.text()
      if (generation !== transferGeneration.current) return
      setText(value)
      importText(value)
    } catch (error) {
      if (generation === transferGeneration.current)
        setMessage({ text: 'Không thể import: ' + errorText(error), error: true })
    }
  }
  return (
    <section className="panel memory-data rounded-[16px] border border-line bg-surface shadow-panel mt-6 flex min-w-0 flex-col gap-2 px-[18px] py-3.5 max-[760px]:p-3 [&_h3]:text-base [&_.sub]:m-0 [&_.sub]:text-[13px]">
      <div>
        <h3>Sao lưu toàn bộ dữ liệu</h3>
        <p className="sub text-muted text-sm">Sao lưu thống kê, tiến độ Học/Thi và ngôn ngữ của cả ba chứng chỉ. Hỗ trợ copy/paste và file JSON.</p>
      </div>
      <div className="actions flex flex-wrap items-center gap-2 empty:hidden max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:whitespace-normal">
        <button ref={exportButton} type="button" className={buttonClass()} id="memory-export" aria-expanded={mode === 'export'} aria-controls="memory-transfer" onClick={exportAll}>Export toàn bộ</button>
        <button ref={importButton} type="button" className={buttonClass()} id="memory-import" aria-expanded={mode === 'import'} aria-controls="memory-transfer" onClick={() => { open('import'); setMessage({ text: '' }) }}>Import backup</button>
      </div>
      <div className="memory-transfer flex min-w-0 flex-col gap-2" id="memory-transfer" hidden={mode === null}>
        <label htmlFor="memory-text" id="memory-text-label">{mode === 'export' ? 'JSON backup toàn bộ — sao chép nội dung' : 'Dán JSON backup (hoặc thống kê V1/V2/V3) từ thiết bị khác'}</label>
        <textarea className="block w-full min-w-0 min-h-[110px] max-h-[45vh] resize-y rounded-[9px] border border-line bg-surface-alt p-2.5 font-mono text-[13px] leading-normal text-ink [overflow-wrap:anywhere] focus:outline-2 focus:outline-offset-1 focus:outline-primary" ref={textarea} id="memory-text" rows={5} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
          readOnly={mode === 'export'} placeholder={mode === 'import' ? 'Dán dữ liệu JSON vào đây…' : ''} value={text} onChange={event => setText(event.target.value)} />
        <label id="backup-policy-wrap" hidden={mode !== 'import'}>Khi dữ liệu tiến độ hoặc ngôn ngữ bị trùng: <select className="min-w-0 max-w-full rounded-lg border border-line bg-surface p-2 text-ink font-[inherit] max-[760px]:min-h-11 max-[760px]:text-base" id="backup-policy" value={policy} onChange={event => setPolicy(event.target.value as Policy)}>
          <option value="keep">Giữ dữ liệu thiết bị này (mặc định)</option>
          <option value="restore">Ưu tiên dữ liệu từ backup</option>
        </select></label>
        <div className="actions flex flex-wrap items-center gap-2 empty:hidden max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:whitespace-normal">
          <button type="button" className={buttonClass('primary')} id="memory-transfer-action" onClick={() => void transfer()}>{mode === 'export' ? 'Sao chép' : 'Hợp nhất dữ liệu'}</button>
          <button type="button" className={buttonClass()} id="memory-transfer-file" onClick={transferFile}>{mode === 'export' ? 'Tải file JSON' : 'Chọn file JSON'}</button>
          <button type="button" className={buttonClass()} id="memory-transfer-close" onClick={() => { const trigger = mode === 'export' ? exportButton : importButton; hide(); trigger.current?.focus() }}>Đóng</button>
        </div>
        <input ref={input} type="file" id="memory-file" accept=".json,application/json" hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void readFile(file) }} />
      </div>
      <p className={'memory-message m-0 text-[13px] empty:hidden '+(message.error?'error text-bad':'text-muted')} id="memory-message" role="status">{message.text}</p>
    </section>
  )
}
