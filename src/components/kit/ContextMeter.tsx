/**
 * Kit component (revamp Step 3).
 *
 * Source:   https://bencho.dev/blocks/context-meter
 * Obtained: registry JSON https://bencho.dev/r/context-meter.json (shadcn registry schema) and its
 *           registry dependency https://bencho.dev/r/bencho-tokens.json, fetched 2026-12-20;
 *           file content copied unchanged (commit fe2e22d), then the edits below.
 * Library:  Bencho (https://bencho.dev)
 * License:  MIT ("Free under MIT", https://bencho.dev/blocks/context-meter; https://bencho.dev/licence)
 *
 * Changes from the published source (the Bar style: one stacked bar cut into a segment per kind,
 * round at its ends and nearly square where pieces meet, widths as real flex-grow transitions; the
 * chips with their swatches; pointing at a chip or a segment lights that kind while the rest fall
 * back) are kept:
 * - Data: the published block draws a fixed demo (five kinds of a model's 200K context window). Here
 *   the kinds come in as props, `kinds` ({ id, name, k, color }) and `total` (the window; the faint
 *   "room left" tail shows only when the kinds do not fill it). Kinds keep the caller's order (the
 *   demo sorted its fixed kinds biggest first) and a kind with k = 0 has no segment (its chip stays).
 * - Removed, being demo features: the Compact / Undo action and its ripple, squeeze and press
 *   animations, the rolling figure ("… of 200K") and the dot-field style. The app shows no figure here:
 *   its numbers are already on the panel. With them goes the Roll odometer, so the block needs no
 *   framer-motion; `title` (was the fixed "Context") is optional and the app passes none.
 * - Accessible name: the bar is aria-hidden as published; the root takes the caller's `ariaLabel`
 *   when it gives one (the panel passes none: the task columns below carry the same split in words).
 * - Look (ContextMeter.css): FOJ tokens instead of the Bencho palette (support/bencho-tokens.css is no longer
 *   imported and is removed): no card fill, width or padding (the panel holds it), chips on the glass tint,
 *   focus ring in the accent, body font. Each kind's colour comes from the caller (`--k`), so the panel paints
 *   its two kinds in the AI Exposure red and the human green its columns already use.
 * - Chips (Iteration 2, Step 4): sentence case at 12px with normal letter spacing (were 11px uppercase, 0.05em).
 */
/* ---- source file: registry/bencho/context-meter/ContextMeter.tsx ---- */
"use client";

import "./ContextMeter.css";
import { useState, type CSSProperties } from "react";

/* ══ Context meter ════════════════════════════════════════
   A whole as one stacked bar: each kind fills its own share, in its own
   colour, and any room left is a faint tail. Point at a chip, or at a
   segment, and that kind lights while the rest fall back. */

export type MeterKind = { id: string; name: string; k: number; color: string };

/* the bar's corners: OUTER at its two ends, INNER where pieces meet */
const OUTER = 6;
const INNER = 2;
const corners = (first: boolean, last: boolean) => ({
  borderTopLeftRadius: first ? OUTER : INNER,
  borderBottomLeftRadius: first ? OUTER : INNER,
  borderTopRightRadius: last ? OUTER : INNER,
  borderBottomRightRadius: last ? OUTER : INNER,
});

export function ContextMeter({
  kinds,
  total,
  title,
  ariaLabel,
  className,
}: {
  /** The kinds, in the order they are drawn. */
  kinds: MeterKind[];
  /** The whole the kinds share. Default: their sum (no room left). */
  total?: number;
  /** Optional heading over the bar. */
  title?: string;
  /** Optional accessible name for the whole meter. */
  ariaLabel?: string;
  className?: string;
}) {
  const [hot, setHot] = useState<string | null>(null);
  const used = kinds.reduce((a, c) => a + c.k, 0);
  const room = Math.max(0, (total ?? used) - used);
  const drawn = kinds.filter((c) => c.k > 0);

  return (
    <div
      className={["ctx", className].filter(Boolean).join(" ")}
      data-hot={hot || undefined}
      aria-label={ariaLabel}
      role={ariaLabel ? "group" : undefined}
      data-testid="context-meter"
      onPointerLeave={() => setHot(null)}
    >
      {title ? (
        <div className="ctx-head">
          <span className="ctx-title">{title}</span>
        </div>
      ) : null}
      {/* the bar: one segment per kind, as wide as its share, and the
          room left as a faint tail */}
      <div className="ctx-bar" aria-hidden="true" onPointerLeave={() => setHot(null)}>
        {drawn.map((c, n) => (
          <i
            key={c.id}
            className="ctx-seg"
            data-kind={c.id}
            data-dim={(hot !== null && c.id !== hot) || undefined}
            /* the bar is one rounded shape cut into pieces: round at
               its two ends, nearly square where two pieces meet */
            style={{
              flexGrow: c.k,
              ...corners(n === 0, n === drawn.length - 1 && room === 0),
              "--k": c.color,
            } as CSSProperties}
            onPointerEnter={() => setHot(c.id)}
          />
        ))}
        {room > 0 ? (
          <i
            className="ctx-seg ctx-seg-room"
            style={{ flexGrow: room, ...corners(drawn.length === 0, true) }}
            data-dim={hot !== null || undefined}
            onPointerEnter={() => setHot(null)}
          />
        ) : null}
      </div>
      <div className="ctx-chips" onPointerLeave={() => setHot(null)}>
        {kinds.map((c) => (
          <button
            key={c.id}
            type="button"
            className="ctx-chip"
            data-on={hot === c.id || undefined}
            onPointerEnter={() => setHot(c.id)}
            onFocus={() => setHot(c.id)}
            onBlur={() => setHot(null)}
          >
            <i className="ctx-swatch" style={{ "--k": c.color } as CSSProperties} />
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}
