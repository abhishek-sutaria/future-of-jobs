/**
 * Support file for kit/AnimatedToastStack.tsx (revamp Step 5), from beUI's registry item
 * https://beui.dev/r/animated-toast-stack.json (fetched 2026-12-20). License: MIT (beUI, Saurabh Chauhan).
 * Changes from the published source:
 * - Icon: 'lucide-react' X replaced by ../../icons RiCloseLine (Remix Icon close-line); no icon pack is added.
 * - The close button's hover Tooltip ("Dismiss toast") is removed, so no new visible text appears; the button keeps its
 *   aria-label. (The tooltip and its lib files are not vendored.)
 * - shadcn colour names pointed at FOJ token utilities: background -> surface-raised, border-strong -> glass-edge-strong,
 *   foreground -> ink, muted-foreground -> ink-muted, primary -> accent-ink; rich colours mix the status token into
 *   surface-raised (success -> exposure-low, warning -> exposure-mid, error/destructive -> exposure-high, info -> accent).
 * - Titles wrap instead of being cut with an ellipsis (the app's messages run to two lines on a phone), so the one-line
 *   pill is `min-h-9` with vertical padding and an 18px radius (a pill at one line, a rounded card at two).
 * - Close button: 28px to see, 44px to tap (an invisible ::after hit area); focus ring in the accent token.
 * - `motion-reduce:transition-none` added after the CSS colour transitions.
 * - eslint-disable react-refresh/only-export-components (it exports helpers beside components, as published).
 */
/* eslint-disable react-refresh/only-export-components */
/* ---- source file: components/motion/animated-toast-stack/toast-body.tsx ---- */
"use client";

import { AnimatePresence, motion } from "motion/react";
import { isValidElement, type MouseEvent, type ReactNode } from "react";
import { EASE_OUT } from "../ease";
import { RiCloseLine as X } from "../../icons";
import { cn } from "../../utils";
import { StatusIcon } from "./status-icon";
import type { AnimatedToast, AnimatedToastAction, ToastClassNames, ToastContent, ToastStatus } from "./types";

/**
 * The surface every toast and the stack's back layers share: the page
 * colour, not the gray card fill, with the border doing the separation.
 */
export const TOAST_SURFACE = "border border-glass-edge-strong bg-surface-raised text-ink shadow-[var(--glass-shadow)]";
/** One line: a 36px pill. A description makes it a small card instead. */
export const toastShape = (toast: AnimatedToast) => (toast.description ? "rounded-2xl" : "rounded-[18px]");

// Rich colors tint the whole surface in the status colour. Mixed into the
// page colour, not layered on it, so the surface stays opaque over the back
// layers behind it.
const RICH: Partial<Record<ToastStatus, string>> = {
  success:
    "border-exposure-low/30 bg-[color-mix(in_oklab,var(--color-exposure-low)_12%,var(--color-surface-raised))]",
  info: "border-accent/30 bg-[color-mix(in_oklab,var(--color-accent)_10%,var(--color-surface-raised))]",
  warning:
    "border-exposure-mid/35 bg-[color-mix(in_oklab,var(--color-exposure-mid)_14%,var(--color-surface-raised))]",
  error:
    "border-exposure-high/30 bg-[color-mix(in_oklab,var(--color-exposure-high)_10%,var(--color-surface-raised))]",
};

/** The surface classes for a toast, tinted when rich colors are on. */
export const toastSurface = (toast: AnimatedToast, rich: boolean) =>
  cn(TOAST_SURFACE, rich && RICH[toast.status ?? "neutral"]);

/** A title or description, called if it is a function. */
export const renderContent = (content: ToastContent): ReactNode =>
  typeof content === "function" ? content() : content;

const isAction = (value: unknown): value is AnimatedToastAction =>
  Boolean(value) && typeof value === "object" && !isValidElement(value) && "label" in (value as object);

// A status change (loading to success) swaps the icon and text in place.
const SWAP = { duration: 0.2, ease: EASE_OUT } as const;

function Swap({
  id,
  reduce,
  className,
  children,
}: {
  id: string;
  reduce: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={id}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4, filter: "blur(2px)" }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, filter: "blur(2px)" }}
        transition={SWAP}
        className={className}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

export interface ToastBodyProps {
  toast: AnimatedToast;
  /** Closes the toast by hand: close button, action or cancel. */
  onClose?: (toast: AnimatedToast) => void;
  /** Close button on for the whole stack. */
  closeButton: boolean;
  /** Rich colors on for the whole stack. */
  richColors: boolean;
  dismissLabel: string;
  classNames?: ToastClassNames;
  icons?: Partial<Record<ToastStatus, ReactNode>>;
  renderToast?: (toast: AnimatedToast) => ReactNode;
  reduce: boolean;
}

/** One toast: a 36px pill, or a small card when it has a description. */
export function ToastBody({
  toast,
  onClose,
  closeButton,
  richColors,
  dismissLabel,
  classNames: stackClassNames,
  icons,
  renderToast,
  reduce,
}: ToastBodyProps) {
  if (toast.jsx !== undefined) return <>{toast.jsx}</>;
  if (renderToast) return <>{renderToast(toast)}</>;

  const classNames: ToastClassNames = {};
  for (const key of new Set([
    ...Object.keys(stackClassNames ?? {}),
    ...Object.keys(toast.classNames ?? {}),
  ]) as Set<keyof ToastClassNames>) {
    classNames[key] = cn(stackClassNames?.[key], toast.classNames?.[key]);
  }

  const status = toast.status ?? "neutral";
  const icon = icons?.[status] ?? toast.icon ?? <StatusIcon status={status} />;
  const hasIcon = status !== "neutral" || Boolean(icons?.neutral ?? toast.icon);
  const card = Boolean(toast.description);
  const dismissible = toast.dismissible !== false && Boolean(onClose);
  const canClose = (toast.closeButton ?? closeButton) && dismissible;
  const trailing = Boolean(toast.action || toast.cancel) || canClose;
  const titleText = renderContent(toast.title);
  const descriptionText = renderContent(toast.description);

  const press =
    (kind: "action" | "cancel") => (event: MouseEvent<HTMLButtonElement>) => {
      const button = toast[kind];
      if (!isAction(button)) return;
      button.onClick(toast, event);
      // An action can keep the toast open with preventDefault; cancel always closes.
      if (kind === "action" && event.defaultPrevented) return;
      if (dismissible) onClose?.(toast);
    };

  const button = (kind: "action" | "cancel") => {
    const value = toast[kind];
    if (!value) return null;
    if (!isAction(value)) return <>{value}</>;
    return (
      <button
        type="button"
        onClick={press(kind)}
        className={cn(
          "inline-flex h-7 items-center rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1",
          kind === "action"
            ? "bg-accent-soft text-accent-ink hover:bg-accent/25 focus-visible:outline-accent-ink"
            : "text-ink-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-accent-ink",
          classNames[kind],
        )}
      >
        {value.label}
      </button>
    );
  };

  const iconNode = hasIcon ? (
    <span className={cn("relative flex size-4 shrink-0 items-center justify-center", card && "mt-px", classNames.iconWrap)}>
      <Swap id={status} reduce={reduce} className="flex items-center justify-center">
        {icon}
      </Swap>
    </span>
  ) : null;

  const title = (
    <span className={cn("relative block min-w-0 text-[13px] leading-[18px] font-medium", classNames.title)}>
      <Swap id={`${status}-${String(titleText)}`} reduce={reduce} className="block break-words">
        {titleText}
      </Swap>
    </span>
  );

  const actions = trailing ? (
    <span className={cn("flex shrink-0 items-center gap-0.5", card ? "self-center" : "ml-0.5")}>
      {button("cancel")}
      {button("action")}
      {canClose ? (
        <button
          type="button"
          onClick={() => onClose?.(toast)}
          aria-label={dismissLabel}
          className={cn(
            "relative inline-flex size-7 items-center justify-center rounded-full text-ink-muted transition-colors motion-reduce:transition-none after:absolute after:-inset-2 after:content-[''] hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-ink",
            classNames.close,
          )}
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
    </span>
  ) : null;

  const surface = toastSurface(toast, toast.richColors ?? richColors);

  if (card) {
    return (
      <div
        className={cn(
          surface,
          "flex items-start gap-2 rounded-2xl py-2.5",
          hasIcon ? "pl-3" : "pl-3.5",
          trailing ? "pr-2" : "pr-3.5",
          classNames.surface,
          toast.className,
        )}
      >
        {iconNode}
        <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5", classNames.content)}>
          {title}
          <span className="relative block">
            <Swap id={`${status}-${String(descriptionText)}`} reduce={reduce} className="block">
              <span
                className={cn(
                  "line-clamp-2 text-[13px] leading-[18px] text-ink-muted",
                  classNames.description,
                )}
              >
                {descriptionText}
              </span>
            </Swap>
          </span>
        </div>
        {actions}
      </div>
    );
  }

  return (
    <div
      className={cn(
        surface,
        "flex min-h-9 items-center gap-2 rounded-[18px] py-2",
        hasIcon ? "pl-2.5" : "pl-3.5",
        trailing ? "pr-1" : "pr-3.5",
        classNames.surface,
        toast.className,
      )}
    >
      {iconNode}
      <span className={cn("min-w-0", classNames.content)}>{title}</span>
      {actions}
    </div>
  );
}
