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
 * - Motion removed: the fan-out is a CSS transition on hover of the stack (rotate ∓9deg, x ∓28px, y 8px; the front card
 *   lifts 6px), only for hover-capable pointers and off with reduced motion, as the source's `interactive` gate did.
 *   These screens sit in the main bundle, which carries no motion (kitChunk.ts), and an error screen must not wait
 *   for a chunk. SPRING_PANEL's feel is approximated with the FOJ ease (--ease-foj) over 400ms.
 * - On a short screen (max-height 480px, a phone on its side) the card stack is hidden so the title, text and button fit.
 */
/* ---- source file: components/motion/not-found/stacked.tsx ---- */
"use client";
// beui.dev/components/blocks/not-found/stacked

import {
  NotFoundActions,
  type NotFoundProps,
  NotFoundStage,
} from "./support/beui/not-found-shared";

export type { NotFoundProps, NotFoundAction } from "./support/beui/not-found-shared";

const CARD =
  "absolute inset-0 rounded-3xl border border-glass-edge bg-surface-raised shadow-sm";
// The fan-out: hover-capable pointers only, none with reduced motion.
const FAN = "transition-transform duration-[400ms] ease-[var(--ease-foj)] motion-reduce:transition-none";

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
  const Heading = headingLevel === 1 ? "h1" : "h2";

  return (
    <NotFoundStage className={className}>
      {visual !== undefined && (
        <div aria-hidden className="group relative h-32 w-48 tall:h-44 tall:w-64 [@media(max-height:480px)]:hidden">
          <div className={`${CARD} ${FAN} [@media(hover:hover)]:group-hover:-translate-x-7 [@media(hover:hover)]:group-hover:translate-y-2 [@media(hover:hover)]:group-hover:-rotate-9 motion-reduce:!transform-none`} />
          <div className={`${CARD} ${FAN} [@media(hover:hover)]:group-hover:translate-x-7 [@media(hover:hover)]:group-hover:translate-y-2 [@media(hover:hover)]:group-hover:rotate-9 motion-reduce:!transform-none`} />
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-3xl border border-glass-edge bg-surface-raised shadow-md ${FAN} [@media(hover:hover)]:group-hover:-translate-y-1.5 motion-reduce:!transform-none`}
          >
            {visual}
          </div>
        </div>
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
