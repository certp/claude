import React from 'react'
import { memoryTag } from './memory-view.js'
export function MemoryTag({ cert, id }) {
  const tag=memoryTag(cert,id)
  if(tag.error)return <span className="memory-tag">Không đọc được thống kê</span>
  return <span className={'memory-tag '+tag.status} title="Thống kê tích lũy từ Học và Thi">{tag.label} · <span className="memory-wrong">Sai {tag.wrong}</span> · <span className="memory-right">Đúng {tag.right}</span></span>
}
