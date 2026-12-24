import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)'

let list: MediaQueryList | null = null

function media(): MediaQueryList | null {
  if (list) return list
  if (typeof window === 'undefined' || !window.matchMedia) return null
  return (list = window.matchMedia(QUERY))
}

function subscribe(onChange: () => void): () => void {
  const mq = media()
  if (!mq) return () => {}
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

const getSnapshot = () => media()?.matches ?? false

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
