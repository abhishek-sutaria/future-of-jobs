/**
 * Kit component (revamp Step 3).
 *
 * Source:   https://beui.dev/components/motion/center-morph-modal
 * Obtained: registry JSON https://beui.dev/r/center-morph-modal.json (shadcn registry schema) with its lib files (support/beui/), fetched 2026-12-20;
 *           file content copied unchanged (commit fe2e22d), then the edits below.
 * Library:  beUI (https://beui.dev), by Saurabh Chauhan
 * License:  MIT (https://github.com/starc007/ui-components/blob/main/LICENSE; beui.dev: "The public beUI library is MIT licensed")
 *
 * Changes from the published source (the clip-path unfold and fold, their timings, the scrim, the
 * focus trap with Escape and focus return, the scroll lock, PresenceGate and the reduced-motion
 * fade are unchanged):
 * - New prop `origin` on CenterMorphModalContent: a viewport point (the centre of the button that
 *   opened the window). When given, the panel starts folded over that point and travels to the
 *   centre while it unfolds, and folds back to it on close. Reduced motion ignores it (a fade, as published).
 * - New prop `zIndex` on CenterMorphModalContent (default 100, the published z-[100]) for the scrim and
 *   the layer, so a window sits on the app's own layers (config/layers.ts Z.modal / Z.modalTop), above the
 *   year slider (Z.timeBar 110).
 * - New props `panelProps` (data-* attributes for the print rules) and `layerClassName`.
 * - Close button: the Tooltip wrapper ("Close modal") removed, so no new words appear; the app passes
 *   `showCloseButton={false}` and keeps its own close button in its title bar. Icon 'lucide-react' X ->
 *   ./support/icons (Remix Icon close-line).
 * - Look: the panel is the FOJ glass panel (surface-panel fill, glass-edge-strong border, shadow-glass, panel
 *   radius) instead of shadcn background / border; the scrim is the navy ground at 70% (the app's dialog dim)
 *   with the same backdrop blur. Layer `inset-4` -> `inset-0 [--pad:1rem] safe-pad` (the same 16px, plus the
 *   phone's safe areas when installed), `py-8` -> `py-4`. Other shadcn names: foreground -> ink,
 *   muted-foreground -> ink-muted, ring -> accent-ink.
 * - `motion-reduce:transition-none` added after its CSS colour transition.
 * - FOJ `layerProps` / `backdropProps`: extra attributes on the centring layer and the scrim, for the app's print hooks.
 * - eslint-disable react-refresh/only-export-components for this vendored file (it exports helpers beside components, as published).
 * - eslint-disable react-hooks/set-state-in-effect for this vendored file (it sets state in an effect, as published).
 */
/* eslint-disable react-refresh/only-export-components, react-hooks/set-state-in-effect */
/* ---- source file: components/motion/center-morph-modal.tsx ---- */
"use client";
// beui.dev/components/motion/center-morph-modal

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  cloneElement,
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { RiCloseLine as X } from "./support/icons";
import { EASE_OUT } from "./support/beui/ease";
import { useFocusTrap } from "./support/beui/use-focus-trap";
import { useMessages } from "./support/beui/i18n";
import { PresenceGate } from "./support/beui/presence-gate";
import { useScrollLock } from "./support/beui/scroll-lock";
import { cn } from "./support/utils";

/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const centerMorphModalMessages = {
  close: "Close modal",
  dismiss: "Dismiss modal",
};

export type CenterMorphModalMessages = typeof centerMorphModalMessages;

// Kept apart from the state context, whose identity drives the focus effect,
// so inline `labels` never re-run focus handling.
const CenterMorphModalLabelsContext = createContext<
  Partial<CenterMorphModalMessages> | undefined
>(undefined);

type CenterMorphModalContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerId: string;
  contentId: string;
};

const CenterMorphModalContext =
  createContext<CenterMorphModalContextValue | null>(null);

function useCenterMorphModalContext(component: string) {
  const context = useContext(CenterMorphModalContext);
  if (!context) {
    throw new Error(`${component} must be used within <CenterMorphModal>`);
  }
  return context;
}

export interface CenterMorphModalProps {
  children: ReactNode;
  /** Controlled open state. */
  open?: boolean;
  /** Initial state when used uncontrolled. */
  defaultOpen?: boolean;
  /** Called with the new open state when the modal opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Override any built-in string. */
  labels?: Partial<CenterMorphModalMessages>;
}

/**
 * A modal whose full-size surface unfolds outward from its exact center.
 * Supports controlled and uncontrolled state through composable primitives.
 */
export function CenterMorphModal({
  children,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  labels,
}: CenterMorphModalProps) {
  const id = useId();
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );

  const value = useMemo<CenterMorphModalContextValue>(
    () => ({
      open,
      setOpen,
      triggerId: `${id}-trigger`,
      contentId: `${id}-content`,
    }),
    [id, open, setOpen],
  );

  return (
    <CenterMorphModalContext.Provider value={value}>
      <CenterMorphModalLabelsContext.Provider value={labels}>
        {children}
      </CenterMorphModalLabelsContext.Provider>
    </CenterMorphModalContext.Provider>
  );
}

export interface CenterMorphModalTriggerProps {
  children: ReactElement;
}

/** Wraps one interactive element and opens or closes the modal. */
export function CenterMorphModalTrigger({
  children,
}: CenterMorphModalTriggerProps) {
  const context = useCenterMorphModalContext("CenterMorphModalTrigger");
  if (!isValidElement(children)) return children;

  const child = children as ReactElement<Record<string, unknown>>;
  const childOnClick = child.props.onClick as
    | ((event: React.MouseEvent<HTMLElement>) => void)
    | undefined;

  return cloneElement(child, {
    id: context.triggerId,
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      childOnClick?.(event);
      if (!event.defaultPrevented) context.setOpen(!context.open);
    },
    "aria-haspopup": "dialog",
    "aria-expanded": context.open,
    "aria-controls": context.open ? context.contentId : undefined,
  });
}

export interface CenterMorphModalCloseProps {
  children: ReactElement;
}

/** Wraps one interactive element and closes the modal. */
export function CenterMorphModalClose({
  children,
}: CenterMorphModalCloseProps) {
  const context = useCenterMorphModalContext("CenterMorphModalClose");
  if (!isValidElement(children)) return children;

  const child = children as ReactElement<Record<string, unknown>>;
  const childOnClick = child.props.onClick as
    | ((event: React.MouseEvent<HTMLElement>) => void)
    | undefined;

  return cloneElement(child, {
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      childOnClick?.(event);
      if (!event.defaultPrevented) context.setOpen(false);
    },
  });
}

export interface CenterMorphModalContentProps {
  children: ReactNode;
  /** Accessible name announced by screen readers. */
  ariaLabel: string;
  /** Optional id of descriptive content inside the modal. */
  ariaDescribedBy?: string;
  /** Close on Escape or backdrop press. Default true. */
  dismissible?: boolean;
  /** Render the close control inside the panel's top-right corner. Default true. */
  showCloseButton?: boolean;
  /** Accessible name and tooltip for the close button. Default: "Close modal" */
  closeButtonLabel?: string;
  /** Classes merged onto the modal panel. */
  className?: string;
  /** Classes merged onto the backdrop. */
  backdropClassName?: string;
  /** FOJ: viewport point the panel unfolds from (the opener's centre). Default: the panel's own centre. */
  origin?: { x: number; y: number } | null;
  /** FOJ: stacking layer of the scrim and the panel's layer. Default: 100. */
  zIndex?: number;
  /** FOJ: extra attributes for the panel (data-* hooks). */
  panelProps?: Record<string, string>;
  /** FOJ: classes merged onto the centring layer. */
  layerClassName?: string;
  /** FOJ: extra attributes for the centring layer and the scrim (the app's print hooks). */
  layerProps?: Record<string, string>;
  backdropProps?: Record<string, string>;
}

const CENTER_FOLDED_CLIP =
  "inset(48% 48% 48% 48% round 16px)";
const CENTER_OPEN_CLIP = "inset(0% 0% 0% 0% round 16px)";

// Complex clip-path strings can snap when a spring resolves its final distance.
// Keep the radius constant so the whole duration reads as surface unfolding,
// rather than finishing early and spending its last frames rounding corners.
const CENTER_UNFOLD_EASE = [0.2, 0, 0.2, 1] as const;
const CENTER_UNFOLD_TRANSITION = {
  duration: 0.43,
  ease: CENTER_UNFOLD_EASE,
} as const;
// Folding back is faster than unfolding: the user is done with it.
const CENTER_FOLD_TRANSITION = {
  duration: 0.3,
  ease: CENTER_UNFOLD_EASE,
} as const;

export function CenterMorphModalContent({
  children,
  ariaLabel,
  ariaDescribedBy,
  dismissible = true,
  showCloseButton = true,
  closeButtonLabel,
  className,
  backdropClassName,
  origin = null,
  zIndex = 100,
  panelProps,
  layerClassName,
  layerProps,
  backdropProps,
}: CenterMorphModalContentProps) {
  const context = useCenterMorphModalContext("CenterMorphModalContent");
  const t = useMessages(
    "centerMorphModal",
    centerMorphModalMessages,
    useContext(CenterMorphModalLabelsContext),
  );
  const reduce = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  // Tab stays in the panel, Escape closes when dismissible, and focus returns
  // to the trigger that opened it.
  const { open, setOpen } = context;
  const close = useCallback(() => setOpen(false), [setOpen]);
  useFocusTrap(open && mounted, panelRef, {
    onEscape: dismissible ? close : undefined,
  });
  useScrollLock(open);

  // FOJ: how far the opener's centre sits from the viewport's centre; the
  // folded panel starts there and travels home while it unfolds.
  const travel =
    origin && !reduce && typeof window !== "undefined"
      ? { x: origin.x - window.innerWidth / 2, y: origin.y - window.innerHeight / 2 }
      : { x: 0, y: 0 };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {context.open ? (
        <PresenceGate>
          {({ isPresent, gate }) => (
            <>
              <motion.button
                type="button"
                aria-label={t("dismiss")}
                tabIndex={-1}
                disabled={!dismissible}
                {...backdropProps}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                // The scrim clears faster than it settles, like the panel.
                exit={{
                  opacity: 0,
                  transition: { duration: reduce ? 0.1 : 0.2, ease: EASE_OUT },
                }}
                {...gate}
                transition={{
                  duration: reduce ? 0.1 : 0.28,
                  ease: EASE_OUT,
                }}
                onClick={() => context.setOpen(false)}
                style={{ ...gate.style, zIndex }}
                className={cn(
                  "pointer-events-auto fixed inset-0 h-full w-full cursor-default bg-ground/70 backdrop-blur-sm",
                  backdropClassName,
                )}
              />

              {/* `inset-4` rather than `inset-0 p-4`: same content box, but the
                  layer stays off the viewport edges. It never takes pointer
                  events, so it carries `inert` alone. */}
              <div
                {...layerProps}
                inert={!isPresent}
                style={{ zIndex }}
                className={cn("pointer-events-none fixed inset-0 [--pad:1rem] safe-pad flex items-center justify-center overflow-y-auto drop-shadow-2xl", layerClassName)}
              >
                {/* Drop-shadow reads the clipped child's alpha, so depth follows the
                    unfolding silhouette without introducing another panel layer. */}
                <div className="flex w-full flex-col items-center py-4">
                  <motion.div
                    ref={panelRef}
                    id={context.contentId}
                    role="dialog"
                    aria-modal="true"
                    aria-label={ariaLabel}
                    aria-describedby={ariaDescribedBy}
                    tabIndex={-1}
                    {...panelProps}
                    initial={
                      reduce
                        ? { opacity: 0, clipPath: CENTER_OPEN_CLIP }
                        : { opacity: 1, clipPath: CENTER_FOLDED_CLIP, x: travel.x, y: travel.y }
                    }
                    animate={{
                      opacity: 1,
                      clipPath: CENTER_OPEN_CLIP,
                      x: 0,
                      y: 0,
                    }}
                    exit={
                      reduce
                        ? {
                            opacity: 0,
                            clipPath: CENTER_OPEN_CLIP,
                          }
                        : {
                            opacity: 1,
                            clipPath: CENTER_FOLDED_CLIP,
                            x: travel.x,
                            y: travel.y,
                            transition: CENTER_FOLD_TRANSITION,
                          }
                    }
                    {...gate}
                    transition={
                      reduce
                        ? { duration: 0.14, ease: EASE_OUT }
                        : CENTER_UNFOLD_TRANSITION
                    }
                    className={cn(
                      "pointer-events-auto relative w-full max-w-[26rem] origin-center overflow-hidden rounded-panel border border-glass-edge-strong bg-surface-panel shadow-glass will-change-[clip-path]",
                      className,
                    )}
                  >
                    {children}

                    {showCloseButton ? (
                      <motion.button
                        type="button"
                        aria-label={closeButtonLabel ?? t("close")}
                        onClick={() => context.setOpen(false)}
                        initial={
                          reduce
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 0.8 }
                        }
                        animate={{ opacity: 1, scale: 1 }}
                        whileTap={reduce ? undefined : { scale: 0.95 }}
                        exit={{
                          opacity: 0,
                          scale: reduce ? 1 : 0.88,
                          transition: { duration: 0.1, ease: EASE_OUT },
                        }}
                        transition={{
                          delay: reduce ? 0 : 0.16,
                          duration: reduce ? 0.12 : 0.2,
                          ease: EASE_OUT,
                        }}
                        className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink/[0.05] text-ink-muted transition-colors motion-reduce:transition-none hover:bg-ink/[0.08] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </motion.button>
                    ) : null}
                  </motion.div>
                </div>
              </div>
            </>
          )}
        </PresenceGate>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
