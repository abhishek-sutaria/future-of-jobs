import { useSyncExternalStore } from 'react';
import { usePlatform } from './platform';

function query(): string {
  if (typeof window === 'undefined') return '(min-width: 1024px)'
  const token = getComputedStyle(document.documentElement)
    .getPropertyValue('--may-breakpoint-desktop')
    .trim()
  return `(min-width: ${token || '1024px'})`
}

let list: MediaQueryList | null = null

function media(): MediaQueryList | null {
  if (list) return list
  if (typeof window === 'undefined' || !window.matchMedia) return null
  return (list = window.matchMedia(query()))
}

function subscribe(onChange: () => void): () => void {
  const mq = media()
  if (!mq) return () => {}
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

const getSnapshot = () => media()?.matches ?? false
const getServerSnapshot = () => true

export function useIsDesktop(): boolean {
  const measured = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const platform = usePlatform()
  if (platform === 'phone') return false
  if (platform === 'desktop') return true
  return measured
}
