import { useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { bindNavigator } from '../core/router.js'
import { mountPractice } from '../app.js'

interface Props {
  cert: string
  mode: 'learn' | 'exam'
}

// React owns the host; the question controllers exclusively own its descendants.
export function PracticePage({ cert, mode }: Props) {
  const navigate = useNavigate()
  useEffect(() => {
    const unbind = bindNavigator((route: { cert: string | null; mode: string | null }) => {
      if (route.cert && route.mode) return navigate({ to: '/$cert/$mode', params: { cert: route.cert, mode: route.mode } })
      return navigate({ to: '/' })
    })
    const unmount = mountPractice({ cert, mode })
    return () => { unmount(); unbind() }
  }, [cert, mode, navigate])
  return <div id="app" className="min-h-screen" />
}
