import { useEffect } from 'react';

export function useKeyboardInset(enabled = true): void {
  useEffect(() => {
    const vv = typeof window === 'undefined' ? null : window.visualViewport
    if (!enabled || !vv) return

    const root = document.documentElement
    let frame = 0
    let last = ''

    const read = () => {
      frame = 0
      const overlap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      const next = `${Math.round(overlap)}px`
      if (next === last) return
      last = next
      root.style.setProperty('--may-keyboard-inset', next)
    }

    const onChange = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }

    read()
    vv.addEventListener('resize', onChange)
    vv.addEventListener('scroll', onChange)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      vv.removeEventListener('resize', onChange)
      vv.removeEventListener('scroll', onChange)
      root.style.removeProperty('--may-keyboard-inset')
    }
  }, [enabled])
}
