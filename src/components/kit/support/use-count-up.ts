/**
 * BoardUI registry dependency of the kit components (revamp Step 1).
 *
 * Obtained: https://www.boardui.com/r/use-count-up.json, fetched 2026-12-19; content copied unchanged, then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license)
 *
 * Changes from the published source:
 * - Import paths: '@/...' made relative.
 * - Reduced motion: the roll takes no time (the next frame shows the target) when prefers-reduced-motion is set; was always 320ms.
 */
/* ---- source file: hooks/use-count-up.ts ---- */
"use client";

import { useEffect, useRef, useState } from "react";

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Rolls the displayed number from its current value to `target` with an
 * ease-out curve. Used by the dashboard chart cards so headline figures
 * animate when the dataset or the hovered point changes.
 */
export function useCountUp(target: number, duration = 320) {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    // FOJ: with reduced motion the roll takes no time (the next frame shows the target).
    const ms = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : duration;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      // The first frame's timestamp can precede `start`, read mid-frame in
      // this effect; below 0 the ease would overshoot away from the target.
      const t = ms > 0 ? Math.min(1, Math.max(0, (now - start) / ms)) : 1;
      const value = Math.round(from + (target - from) * easeOutCubic(t));
      fromRef.current = value;
      setDisplay(value);
      if (t < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return display;
}
