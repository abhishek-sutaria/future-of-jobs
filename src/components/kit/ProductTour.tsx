/**
 * Kit component (revamp Step 5).
 *
 * Source:   https://21st.dev/@laziekiki/components/product-tour ("Product Tour")
 * Obtained: shadcn registry JSON https://21st.dev/r/laziekiki/product-tour (with the 21st API key; the same code the 21st MCP
 *           returns for component 26918), fetched 2026-12-20; file content copied unchanged (commit f23a892), then the edits below.
 * Library:  21st.dev community component by Kiki (@laziekiki)
 * License:  MIT, as shown on its 21st.dev page ("License: MIT License"; 21st.dev's own terms also ask for credit to the author; kept here)
 *
 * Changes from the published source (the dimmed page with a spotlight that glides between targets, the card placed
 * beside each target and kept on screen, the focus trap, Esc to skip, arrow keys, and the reduced-motion stop are kept):
 * - framer-motion imports point at motion/react (the same library under its current name, already a dependency).
 * - Colours: the zinc light/dark pairs and the `dark` prop are removed; the card, ink, overlay and spotlight read FOJ tokens
 *   (surface-raised, glass-edge, ink, ink-muted, accent, accent-ink, ground).
 * - Layer: z-[100] -> Z.modal (250), the layer the app's windows use, so the tour covers the header and year slider.
 * - Text: the app's own words are passed in (`labels`): the step counter ("1 / 8") shows above the title, as the old tour
 *   had it (the source showed it only in place of the dots), and the buttons read "← Back", "Next →" and "Done ✓" as
 *   before; the source's arrow icons are dropped so the text is unchanged. Buttons are 44px tall and never wrap.
 * - A click on the dimmed page closes the tour (as the old tour did); the source only advanced on it, with `clickToNext`.
 * - Enter is no longer caught on the window: in the source it went to the next step even with focus on Back.
 * - Focus goes back to the element that had it (the Help button) when the tour closes.
 * - The card fits short screens: at most the viewport height less 24px and the safe areas, the step text scrolls and the
 *   buttons stay in view; its
 *   position is clamped inside the safe areas too (installed phone app).
 * - `motion-reduce:transition-none` added after the progress dots' CSS transition.
 * - useTour (its localStorage "seen" flag) is removed: the app opens the tour only from Help > Take the tour.
 * - A target is scrolled to only when it is off screen, and only as far as needed ("nearest", not "center"): centring a
 *   header button scrolled the whole app sideways on a phone.
 * - While the step text scrolls (a phone on its side), it takes a tab stop, so it can be scrolled from the keyboard.
 * - Iteration 2, Step 4c: the step card is the app's window colour, the ground navy at 85% over a blur (was the raised surface).
 */
/* ---- source file: 21st.dev/r/laziekiki/product-tour (src/components/ui/product-tour.tsx) ---- */
"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Z } from "../../config/layers";
import { createPortal } from "react-dom";

export type TourPlacement = "top" | "bottom" | "left" | "right" | "auto" | "center";

export type TourStep = {
  target?: string;
  title: string;
  content: React.ReactNode;
  placement?: TourPlacement;
  padding?: number;
};

export type TourProps = {
  steps: TourStep[];
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  index?: number;
  onIndexChange?: (index: number) => void;
  onFinish?: () => void;
  onSkip?: () => void;
  showProgress?: boolean;
  clickToNext?: boolean;
  className?: string;
  /** The app's words for the controls. */
  labels?: Partial<TourLabels>;
};

export type TourLabels = { back: string; next: string; done: string; close: string; dialog: string };
const DEFAULT_LABELS: TourLabels = { back: "Back", next: "Next", done: "Done", close: "Close tour", dialog: "Product tour" };

const safe = (side: "top" | "right" | "bottom" | "left") => {
  if (typeof window === "undefined") return 0;
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--safe-${side}`)) || 0;
};

type Rect = { top: number; left: number; width: number; height: number };

const SPRING = { type: "spring" as const, stiffness: 320, damping: 32, mass: 0.7 };

export function Tour({
  steps,
  open,
  onOpenChange,
  index: controlledIndex,
  onIndexChange,
  onFinish,
  onSkip,
  showProgress = true,
  clickToNext = false,
  className,
  labels,
}: TourProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const reduce = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  const [indexState, setIndexState] = React.useState(0);
  const index = controlledIndex ?? indexState;
  const setIndex = React.useCallback(
    (i: number) => {
      onIndexChange?.(i);
      setIndexState(i);
    },
    [onIndexChange],
  );

  const rootRef = React.useRef<HTMLDivElement>(null);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [rect, setRect] = React.useState<Rect | null>(null);
  const [cardSize, setCardSize] = React.useState({ w: 320, h: 168 });
  const [vp, setVp] = React.useState({ w: 1024, h: 768 });

  React.useEffect(() => setMounted(true), []);

  const step = steps[index];
  const count = steps.length;
  const isFirst = index === 0;
  const isLast = index === count - 1;
  const pad = step?.padding ?? 8;

  const finish = React.useCallback(() => {
    onFinish?.();
    onOpenChange?.(false);
    setIndexState(0);
  }, [onFinish, onOpenChange]);

  const skip = React.useCallback(() => {
    onSkip?.();
    onOpenChange?.(false);
    setIndexState(0);
  }, [onSkip, onOpenChange]);

  const next = React.useCallback(() => {
    if (isLast) finish();
    else setIndex(index + 1);
  }, [isLast, finish, index, setIndex]);

  const back = React.useCallback(() => {
    if (!isFirst) setIndex(index - 1);
  }, [isFirst, index, setIndex]);

  React.useEffect(() => {
    if (!open) return;
    const measure = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
      if (!step?.target) {
        setRect(null);
        return;
      }
      const el = document.querySelector(step.target) as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };

    const el = step?.target ? (document.querySelector(step.target) as HTMLElement | null) : null;
    if (el) {
      const r = el.getBoundingClientRect();
      const inView = r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth;
      if (!inView) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "nearest" });
    }

    measure();
    const settle = window.setTimeout(measure, reduce ? 0 : 320);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [open, index, step, reduce]);

  React.useLayoutEffect(() => {
    if (cardRef.current) {
      const r = cardRef.current.getBoundingClientRect();
      setCardSize({ w: r.width, h: r.height });
    }
  }, [index, open, rect]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        skip();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      } else if (e.key === "Tab") {
        const focusables = cardRef.current?.querySelectorAll<HTMLElement>(
          "button, [href], input, [tabindex]:not([tabindex='-1'])",
        );
        if (!focusables || focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, back, skip]);

  React.useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (opener && opener.isConnected) opener.focus();
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      cardRef.current?.querySelector<HTMLElement>("[data-tour-primary]")?.focus();
    }, 40);
    return () => window.clearTimeout(t);
  }, [open, index]);

  if (!mounted || !open || !step) return null;

  const gap = 14;
  let place: TourPlacement = step.placement ?? "auto";
  if (!rect) place = "center";
  if (place === "auto" && rect) {
    if (rect.top + rect.height + gap + cardSize.h < vp.h) place = "bottom";
    else if (rect.top - gap - cardSize.h > 0) place = "top";
    else if (rect.left + rect.width + gap + cardSize.w < vp.w) place = "right";
    else place = "left";
  }

  let left = vp.w / 2 - cardSize.w / 2;
  let top = vp.h / 2 - cardSize.h / 2;
  if (rect) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (place === "bottom") {
      left = cx - cardSize.w / 2;
      top = rect.top + rect.height + gap + pad;
    } else if (place === "top") {
      left = cx - cardSize.w / 2;
      top = rect.top - gap - pad - cardSize.h;
    } else if (place === "right") {
      left = rect.left + rect.width + gap + pad;
      top = cy - cardSize.h / 2;
    } else if (place === "left") {
      left = rect.left - gap - pad - cardSize.w;
      top = cy - cardSize.h / 2;
    }
  }
  left = Math.min(Math.max(12 + safe("left"), left), vp.w - 12 - safe("right") - cardSize.w);
  top = Math.min(Math.max(12 + safe("top"), top), vp.h - 12 - safe("bottom") - cardSize.h);

  const spot = rect
    ? {
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      }
    : null;

  const overlayInk = "color-mix(in srgb, var(--color-ground) 82%, transparent)";

  return createPortal(
    <div ref={rootRef} className={className}>
      <AnimatePresence>
        <motion.div
          key="tour-layer"
          className="fixed inset-0"
          style={{ zIndex: Z.modal }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
          aria-hidden={false}
          role="dialog"
          aria-modal="true"
          aria-label={typeof step.title === "string" ? step.title : text.dialog}
        >
          <div className="absolute inset-0" onClick={() => (clickToNext ? next() : skip())} />

          {spot ? (
            <motion.div
              className="pointer-events-none absolute rounded-xl"
              initial={false}
              animate={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }}
              transition={reduce ? { duration: 0 } : SPRING}
              style={{
                boxShadow: `0 0 0 9999px ${overlayInk}`,
                outline: "2px solid color-mix(in srgb, var(--color-accent) 50%, transparent)",
                outlineOffset: 2,
              }}
            >
              <span
                className="absolute inset-0 rounded-xl"
                style={{
                  boxShadow: "0 0 0 1px var(--color-glass-edge-strong), 0 8px 40px rgba(0,0,0,0.5)",
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              className="pointer-events-none absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ background: overlayInk }}
            />
          )}

          <motion.div
            ref={cardRef}
            className="absolute w-[320px] max-w-[calc(100vw-24px-var(--safe-left)-var(--safe-right))] flex max-h-[calc(100dvh-24px-var(--safe-top)-var(--safe-bottom))] flex-col rounded-2xl border border-glass-edge bg-ground/85 backdrop-blur-xl p-4 shadow-2xl shadow-black/40"
            initial={reduce ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, left, top }}
            transition={reduce ? { duration: 0 } : SPRING}
            style={{ left, top }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="mb-1 text-xs font-bold tabular-nums text-accent-ink">
                  {index + 1} / {count}
                </p>
                <h3 className="text-[15px] font-semibold leading-snug text-ink">
                  {step.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={skip}
                aria-label={text.close}
                className="-mr-2.5 -mt-2.5 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors motion-reduce:transition-none hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-ink"
              >
                <IconX />
              </button>
            </div>

            <TourText key={index}>{step.content}</TourText>

            <div className="mt-4 flex shrink-0 items-center justify-between">
              {showProgress ? (
                <div className="flex items-center gap-1.5" aria-hidden>
                  {steps.map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                        i === index ? "w-4 bg-accent-ink" : i < index ? "w-1.5 bg-accent-deep" : "w-1.5 bg-glass-edge-strong"
                      }`}
                    />
                  ))}
                </div>
              ) : <span />}

              <div className="flex items-center gap-1.5">
                {!isFirst && (
                  <button
                    type="button"
                    onClick={back}
                    className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-ink-muted transition-colors motion-reduce:transition-none hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-ink"
                  >
                    {text.back}
                  </button>
                )}
                <button
                  type="button"
                  data-tour-primary
                  onClick={next}
                  className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent transition-colors motion-reduce:transition-none hover:bg-accent-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-raised"
                >
                  {isLast ? text.done : text.next}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body,
  );
}

function IconX() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" className="h-4 w-4">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/* FOJ: the step text scrolls on a short screen; while it does, it takes a tab stop so a keyboard can scroll it too. */
function TourText({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(() => setScrolls(el.scrollHeight > el.clientHeight + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      tabIndex={scrolls ? 0 : undefined}
      className="mt-1.5 min-h-0 overflow-y-auto overscroll-contain rounded text-sm leading-relaxed text-ink-muted focus-visible:outline-2 focus-visible:outline-accent-ink"
    >
      {children}
    </div>
  );
}
