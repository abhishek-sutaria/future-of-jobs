import { cloneElement, isValidElement, useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode, RefObject } from 'react';

export interface OpenStateOptions {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

export interface OpenState {
  open: boolean
  setOpen: (next: boolean) => void
  controlled: boolean
}

export function useOpenState({
  open,
  defaultOpen = false,
  onOpenChange,
}: OpenStateOptions): OpenState {
  const [internal, setInternal] = useState(defaultOpen)
  const controlled = open !== undefined

  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setInternal(next)
      onOpenChange?.(next)
    },
    [controlled, onOpenChange],
  )

  return { open: controlled ? open : internal, setOpen, controlled }
}

export function useExitDelay(open: boolean, ms: number): boolean {
  const [mounted, setMounted] = useState(open)

  useEffect(() => {
    if (open) {
      setMounted(true)
      return
    }
    if (!mounted) return
    const timer = setTimeout(() => setMounted(false), ms)
    return () => clearTimeout(timer)
  }, [open, mounted, ms])

  return mounted
}

export const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

let stack: symbol[] = []

function applyInert(root: HTMLElement): () => void {
  const touched: HTMLElement[] = []
  let node: HTMLElement | null = root

  while (node && node !== document.body) {
    const parent: HTMLElement | null = node.parentElement
    if (!parent) break
    for (const child of Array.from(parent.children)) {
      if (child === node || !(child instanceof HTMLElement)) continue
      if (child.hasAttribute('inert')) continue
      child.setAttribute('inert', '')
      touched.push(child)
    }
    node = parent
  }

  return () => {
    for (const element of touched) element.removeAttribute('inert')
  }
}

function lockBodyScroll(): () => void {
  const body = document.body
  const previousOverflow = body.style.overflow
  const previousPadding = body.style.paddingRight
  const gutter = window.innerWidth - document.documentElement.clientWidth

  body.style.overflow = 'hidden'
  if (gutter > 0) body.style.paddingRight = `${gutter}px`

  return () => {
    body.style.overflow = previousOverflow
    body.style.paddingRight = previousPadding
  }
}

interface DismissLayerOptions {
  open: boolean
  onClose: () => void
  closeOnEscape?: boolean
}

export function useDismissLayer({
  open,
  onClose,
  closeOnEscape = true,
}: DismissLayerOptions): void {
  const id = useRef<symbol | null>(null)
  id.current ??= Symbol('may-layer')

  const handler = useRef(onClose)
  handler.current = onClose

  useEffect(() => {
    if (!open) return
    const token = id.current!
    stack.push(token)
    const release = () => { stack = stack.filter((entry) => entry !== token) }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !closeOnEscape) return
      if (stack[stack.length - 1] !== token) return
      event.stopPropagation()
      handler.current()
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      release()
    }
  }, [open, closeOnEscape])
}

interface UseOverlayOptions extends DismissLayerOptions {
  modal?: boolean
  lockScroll?: boolean
  initialFocus?: () => HTMLElement | null
}

interface UseOverlayResult<T extends HTMLElement = HTMLDivElement> {
  panelRef: RefObject<T | null>
}

export function useOverlay<T extends HTMLElement = HTMLDivElement>({
  open,
  onClose,
  closeOnEscape = true,
  modal = true,
  initialFocus,
}: UseOverlayOptions): UseOverlayResult<T> {
  const panelRef = useRef<T | null>(null)
  const restoreTo = useRef<HTMLElement | null>(null)

  useDismissLayer({ open, onClose, closeOnEscape })

  const pickFocus = useRef(initialFocus)
  pickFocus.current = initialFocus

  useEffect(() => {
    if (!open) return

    restoreTo.current = document.activeElement as HTMLElement | null
    const undo: Array<() => void> = []

    if (modal) {
      undo.push(lockBodyScroll())
      if (panelRef.current) undo.push(applyInert(panelRef.current))
    }

    const panel = panelRef.current
    const explicit = pickFocus.current?.()
    if (explicit) explicit.focus()
    else if (panel && !panel.contains(document.activeElement)) panel.focus()

    return () => {
      for (const fn of undo.reverse()) fn()
      restoreTo.current?.focus?.()
    }
  }, [open, modal])

  return { panelRef }
}

export interface OverlayTriggerProps {
  onClick?: (event: ReactMouseEvent<HTMLElement>) => void
  'aria-haspopup'?: 'dialog' | 'menu' | 'listbox'
  'aria-expanded'?: boolean
  'aria-controls'?: string
}

export interface OverlayTriggerOptions {
  open: boolean
  onToggle: (event: ReactMouseEvent<HTMLElement>) => void
  haspopup?: 'dialog' | 'menu' | 'listbox'
  controls?: string
  className?: string
}

export function overlayTrigger(
  trigger: ReactNode,
  { open, onToggle, haspopup = 'dialog', controls, className }: OverlayTriggerOptions,
): ReactNode {
  const injected: OverlayTriggerProps = {
    'aria-haspopup': haspopup,
    'aria-expanded': open,
    'aria-controls': controls,
  }

  if (isValidElement<OverlayTriggerProps>(trigger)) {
    return cloneElement(trigger, {
      ...injected,
      onClick: (event: ReactMouseEvent<HTMLElement>) => {
        trigger.props.onClick?.(event)
        onToggle(event)
      },
    })
  }

  return (
    <button type="button" {...injected} onClick={onToggle} className={className}>
      {trigger}
    </button>
  )
}
