"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { cx } from "./sheet-utils/cx";
import { useKeyboardInset } from "./sheet-utils/useKeyboardInset";
import type {
  MayFooterLayout,
  MaySize,
} from "./sheet-utils/types";
import { useIsDesktop } from "./sheet-utils/useIsDesktop";
import { useReducedMotion } from "./sheet-utils/useReducedMotion";
import { useAutoId } from "./sheet-utils/useId";
import {
  clampWithRubber,
  draggable,
  projectFlick,
} from "./sheet-utils/gesture";
import {
  overlayTrigger,
  useExitDelay,
  useOpenState,
  useOverlay,
} from "./sheet-utils/overlay";

/** Matches the exit transition in Sheet.css. */
const EXIT_MS = 150;

export interface SheetProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title"
> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  onClose?: () => void;
  children?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  footerLayout?: MayFooterLayout;
  size?: Exclude<MaySize, "xs"> | "full";
  grabber?: boolean;
  side?: "bottom" | "start" | "end";
  dismissible?: boolean;
  closeOnScrimClick?: boolean;
  className?: string;
}

const DISMISS_RATIO = 0.35;
const DISMISS_VELOCITY = 0.5;

/**
 * A sheet.
 *
 * One component, two shapes: it rises from the bottom edge on phones, with a
 * grabber and drag-to-dismiss, and presents as a centred dialog on desktop.
 * The consumer writes it once.
 *
 * The drag is real: the sheet tracks the finger with rubber-band resistance
 * upward, and on release it decides using both distance and projected flick
 * velocity, so a short fast swipe dismisses the way it does natively.
 */
export function Sheet({
  open: openProp,
  defaultOpen,
  onOpenChange,
  trigger,
  onClose,
  children,
  title,
  description,
  footer,
  footerLayout = "end",
  side = "bottom",
  size = "md",
  grabber = true,
  dismissible = true,
  closeOnScrimClick = true,
  className,
  ...rest
}: SheetProps) {
  const id = useAutoId();
  const { open, setOpen } = useOpenState({
    open: openProp,
    defaultOpen,
    onOpenChange,
  });
  const close = useCallback(() => {
    setOpen(false);
    onClose?.();
  }, [setOpen, onClose]);
  const isDesktop = useIsDesktop();
  const reducedMotion = useReducedMotion();
  const mounted = useExitDelay(open, reducedMotion ? 0 : EXIT_MS);
  const [dragging, setDragging] = useState(false);

  useKeyboardInset(open);

  const { panelRef } = useOverlay<HTMLDivElement>({
    open: mounted,
    onClose: close,
  });

  useEffect(() => {
    const panel = panelRef.current;
    if (
      !open ||
      !panel ||
      presentation !== "sheet" ||
      !dismissible ||
      reducedMotion
    )
      return;

    let height = panel.offsetHeight;

    return draggable(panel, {
      axis: "y",
      onStart: () => {
        height = panel.offsetHeight;
        setDragging(true);
        panel.style.transition = "none";
      },
      onMove: ({ dy }) => {
        panel.style.transform = `translateY(${clampWithRubber(dy, 0, Number.POSITIVE_INFINITY)}px)`;
      },
      onEnd: ({ dy, vy }) => {
        setDragging(false);
        panel.style.transition = "";
        const projected = dy + projectFlick(vy);
        const dismiss =
          projected > height * DISMISS_RATIO || vy > DISMISS_VELOCITY;
        panel.style.transform = "";
        if (dismiss) close();
      },
    });
  }, [open, isDesktop, dismissible, reducedMotion, close]);

  const presentation =
    side !== "bottom" ? "drawer" : isDesktop ? "dialog" : "sheet";

  const triggerNode =
    trigger === undefined
      ? null
      : overlayTrigger(trigger, {
          open,
          onToggle: () => setOpen(!open),
          controls: mounted ? `${id}-panel` : undefined,
          className: "may-overlay__trigger may-pressable may-hoverable",
        });

  return (
    <>
      {triggerNode}
      {mounted && (
        <div
          className="may-sheet__scrim"
          data-slot="scrim"
          data-state={open ? "open" : "closed"}
          data-presentation={presentation}
          data-side={side}
          onMouseDown={(event) => {
            if (closeOnScrimClick && event.target === event.currentTarget)
              close();
          }}
        >
          <div
            ref={panelRef}
            id={`${id}-panel`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? `${id}-title` : undefined}
            aria-describedby={description ? `${id}-description` : undefined}
            tabIndex={-1}
            data-slot="sheet"
            data-state={open ? "open" : "closed"}
            data-presentation={presentation}
            data-side={side}
            data-size={size}
            data-dragging={dragging ? "true" : undefined}
            {...rest}
            className={cx("may-sheet", className)}
          >
            {grabber && !isDesktop && dismissible && (
              <span className="may-sheet__grabber" aria-hidden />
            )}
            {(title || description) && (
              <header className="may-sheet__header">
                {title && (
                  <h2 className="may-sheet__title" id={`${id}-title`}>
                    {title}
                  </h2>
                )}
                {description && (
                  <p
                    className="may-sheet__description"
                    id={`${id}-description`}
                  >
                    {description}
                  </p>
                )}
              </header>
            )}
            {children && (
              <div className="may-sheet__body" data-slot="scroll-area">
                {children}
              </div>
            )}
            {footer && (
              <footer className="may-sheet__footer" data-footer={footerLayout}>
                {footer}
              </footer>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default Sheet;
