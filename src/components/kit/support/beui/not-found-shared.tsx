/**
 * Support file for kit/NotFound.tsx (revamp Step 5), from beUI's registry item
 * https://beui.dev/r/not-found-stacked.json (components/motion/not-found/shared.tsx, fetched 2026-12-20; copied unchanged
 * in commit f23a892). License: MIT (beUI, Saurabh Chauhan).
 * Changes from the published source:
 * - No built-in English: the defaults ("Page not found", "Back home", "Browse components", ...) and the i18n lookup are
 *   removed, so the block only ever shows the app's own words; `title` is required.
 * - `code` (the big "404") is replaced by `visual`, an optional decorative node (the app's screens have no status code).
 * - Actions are buttons with `onClick` (the app's screens reload or switch view; nothing links away), and the secondary
 *   action is optional (each screen has one action today).
 * - shadcn colour names pointed at FOJ token utilities: primary -> accent, primary-foreground -> on-accent, card ->
 *   surface-raised, border -> glass-edge, foreground -> ink, muted -> surface-hover; focus ring in the accent token.
 * - The stage's fixed min-h-[420px] is dropped (the screens that use it centre it in the whole viewport, which can be
 *   390px tall on a phone on its side); `motion-reduce:transition-none` added after the colour transitions.
 */
/* ---- source file: components/motion/not-found/shared.tsx ---- */
"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { SPRING_PRESS } from "./ease";
import { useHoverCapable } from "./use-hover-capable";
import { cn } from "../utils";

export interface NotFoundAction {
  label: string;
  onClick: () => void;
}

export interface NotFoundProps {
  /** Classes merged onto the root element. */
  className?: string;
  /** Decorative art on the front card (in place of the published status code). Omit for no card. */
  visual?: ReactNode;
  /** Heading. */
  title: string;
  /** Heading level: the page's own h1, or an h2 inside a page. Default: 1 */
  headingLevel?: 1 | 2;
  /** Supporting line under the heading. */
  description?: ReactNode;
  /** The primary button. */
  primary?: NotFoundAction;
  /** A second, quieter button. */
  secondary?: NotFoundAction;
  /** Anything else under the description, before the buttons. */
  children?: ReactNode;
}

type ActionsProps = Pick<NotFoundProps, "primary" | "secondary" | "className">;

/** The shared CTA: a primary button and, optionally, a secondary one. */
export function NotFoundActions({ primary, secondary, className }: ActionsProps) {
  const reduce = useReducedMotion();
  const canHover = useHoverCapable();
  const whileTap = reduce ? undefined : { scale: 0.96 };
  const whileHover = reduce || !canHover ? undefined : { scale: 1.02 };
  if (!primary && !secondary) return null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-center gap-3",
        className,
      )}
    >
      {primary && (
        <motion.button
          type="button"
          onClick={primary.onClick}
          whileTap={whileTap}
          whileHover={whileHover}
          transition={SPRING_PRESS}
          className="inline-flex h-11 select-none items-center justify-center rounded-full bg-accent px-6 text-sm font-medium text-on-accent transition-colors motion-reduce:transition-none hover:bg-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
        >
          {primary.label}
        </motion.button>
      )}
      {secondary && (
        <motion.button
          type="button"
          onClick={secondary.onClick}
          whileTap={whileTap}
          whileHover={whileHover}
          transition={SPRING_PRESS}
          className="inline-flex h-11 select-none items-center justify-center rounded-full border border-glass-edge bg-surface-raised px-6 text-sm font-medium text-ink transition-colors motion-reduce:transition-none hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
        >
          {secondary.label}
        </motion.button>
      )}
    </div>
  );
}

/** Centers a variant. */
export function NotFoundStage({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-6 px-4 text-center tall:gap-8",
        className,
      )}
    >
      {children}
    </div>
  );
}
