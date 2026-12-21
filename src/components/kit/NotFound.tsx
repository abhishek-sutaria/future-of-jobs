/**
 * Kit component (revamp Step 5).
 *
 * Source:   https://beui.dev/components/blocks/not-found (the Stacked variant)
 * Obtained: registry JSON https://beui.dev/r/not-found-stacked.json (shadcn registry schema) with its lib files, fetched 2026-12-20;
 *           file content copied unchanged (commit f23a892), then the edits below. Shared parts: support/beui/not-found-shared.tsx.
 * Library:  beUI (https://beui.dev), by Saurabh Chauhan
 * License:  MIT (https://github.com/starc007/ui-components/blob/main/LICENSE; beui.dev: "The public beUI library is MIT licensed")
 *
 * Changes from the published source (the front card over two hidden cards that fan out with a spring on hover, the
 * heading and line under it, the button row, and the reduced-motion / no-hover stop are kept):
 * - The front card holds `visual` (decorative, aria-hidden) instead of the "404" code and its "out of the deck" caption,
 *   so the block shows no words the app did not already have; with no `visual` there is no card.
 * - The heading is a real h1 (or h2, `headingLevel`) with the screen's title; the published h1 was the code.
 * - Card 176x256 -> 128x192 on phones and short screens (`tall:` restores it), so the block fits a phone on its side.
 * - shadcn colour names pointed at FOJ token utilities: card -> surface-raised, border -> glass-edge, foreground -> ink,
 *   muted-foreground -> ink-muted; title text-lg -> text-xl font-bold (as the app's error screens were).
 * - `children` render under the description (the error screen's dev-only error text).
 */
/* ---- source file: components/motion/not-found/stacked.tsx ---- */
"use client";
// beui.dev/components/blocks/not-found/stacked

import { motion, useReducedMotion } from "motion/react";
import { SPRING_PANEL } from "./support/beui/ease";
import { useHoverCapable } from "./support/beui/use-hover-capable";
import {
  NotFoundActions,
  type NotFoundProps,
  NotFoundStage,
} from "./support/beui/not-found-shared";

export type { NotFoundProps, NotFoundAction } from "./support/beui/not-found-shared";

const CARD =
  "absolute inset-0 rounded-3xl border border-glass-edge bg-surface-raised shadow-sm";

export function NotFoundStacked({
  className,
  visual,
  title,
  headingLevel = 1,
  description,
  primary,
  secondary,
  children,
}: NotFoundProps) {
  const reduce = useReducedMotion();
  const canHover = useHoverCapable();
  const interactive = !reduce && canHover;
  const Heading = headingLevel === 1 ? "h1" : "h2";

  return (
    <NotFoundStage className={className}>
      {visual !== undefined && (
        <motion.div
          aria-hidden
          initial="rest"
          animate="rest"
          whileHover={interactive ? "hover" : undefined}
          className="relative h-32 w-48 tall:h-44 tall:w-64"
        >
          <motion.div
            variants={{ rest: { rotate: 0, x: 0, y: 0 }, hover: { rotate: -9, x: -28, y: 8 } }}
            transition={SPRING_PANEL}
            className={CARD}
          />
          <motion.div
            variants={{ rest: { rotate: 0, x: 0, y: 0 }, hover: { rotate: 9, x: 28, y: 8 } }}
            transition={SPRING_PANEL}
            className={CARD}
          />
          <motion.div
            variants={{ rest: { y: 0 }, hover: { y: -6 } }}
            transition={SPRING_PANEL}
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-3xl border border-glass-edge bg-surface-raised shadow-md"
          >
            {visual}
          </motion.div>
        </motion.div>
      )}

      <div className="flex flex-col items-center gap-2">
        <Heading className="text-xl font-bold text-ink">{title}</Heading>
        {description !== undefined && <p className="max-w-sm text-sm leading-relaxed text-ink-muted">{description}</p>}
        {children}
      </div>

      <NotFoundActions primary={primary} secondary={secondary} />
    </NotFoundStage>
  );
}
