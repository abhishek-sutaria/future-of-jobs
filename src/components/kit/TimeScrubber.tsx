/**
 * Kit component (revamp Step 2).
 *
 * Source:   https://bencho.dev/blocks/time-scrubber
 * Obtained: registry JSON https://bencho.dev/r/time-scrubber.json (shadcn registry schema) and its
 *           registry dependency https://bencho.dev/r/bencho-tokens.json (support/bencho-tokens.css), fetched 2026-12-19;
 *           file content copied unchanged (commit 66e1905), then the edits below.
 * Library:  Bencho (https://bencho.dev)
 * License:  MIT ("Free under MIT", https://bencho.dev/blocks/time-scrubber; https://bencho.dev/licence)
 *
 * Changes from the published source (the drag, the one spring, the throw and the dial
 * of fading ticks are unchanged):
 * - Units: it scrubs any number range instead of minutes of a day. New props min / max
 *   (the value is clamped there, where the day used to wrap), value + onChange (controlled:
 *   the year slider reads and writes the store's year), pxPerUnit (was the constant PX),
 *   tickEvery / majorEvery (which ticks stand tall and carry a label), formatTick,
 *   ariaLabel / ariaValueText, readout (what stands above the ruler; the year slider
 *   passes React Bits Counter) and className. `step` is a number (was a string of minutes).
 *   The 12h/24h time label code and the `format` / `start` props are removed.
 * - Width: the ruler's half-width is measured (ResizeObserver) instead of the fixed 300px card.
 * - Keys: Home / End go to min / max beside the published arrow keys.
 * - Fit (revamp Step 2b, new prop `fit`): the whole min..max range is laid across the ruler's
 *   measured width and the centre mark moves along it to the value, instead of the ruler moving
 *   under a fixed mark, so both ends are always in view. In this mode a press sends the mark to the
 *   hand (the same spring), a drag follows the hand (right is later) and the release settles on the
 *   nearest step; the ends do not fade (no mask), the ticks fall away from the mark rather than the centre
 *   with a floor so every one stays readable, minor ticks are dropped where they would be closer
 *   than 4px, labels are thinned to every 2nd or 5th where they would be closer than 34px (the last
 *   is always labelled), and the label at the value is marked (`data-current`, accent ink).
 * - Look (TimeScrubber.css): FOJ tokens instead of the Bencho palette (support/bencho-tokens.css is
 *   no longer imported and is removed); the centre mark is
 *   the accent cyan (was red #e5484d: red means High AI Exposure in this app); the card's
 *   own width, padding and fill are removed (the slider's glass card holds it).
 */
/* ---- source file: registry/bencho/time-scrubber/Scrub.tsx ---- */
"use client";

import "./TimeScrubber.css";
import { useEffect, useRef, useState, type ReactNode } from "react";

/* ══ Time scrubber ════════════════════════════════════════
   A time over a ruler. Drag the ruler under the centre mark and
   the time runs with it; fling it and it coasts, then settles on
   the nearest step.

   ── ONE SPRING FOR THE THROW AND THE SNAP ───────────────
   On release the landing is decided at once: where the ruler
   would coast to at the speed it was let go, rounded to the
   nearest step. Then one spring carries it there, starting with
   the hand's own velocity — so a flick coasts and a slow
   release just settles, and there is no seam between "gliding"
   and "snapping" because they are the same motion.

   ── A DIAL SEEN FROM THE FRONT ──────────────────────────
   Ticks at the centre stand tall and dark and fall away toward
   the edges, in height and in ink, which is what makes a flat
   strip read as the face of a wheel. Only the ticks near the
   window are drawn at all, so a day of them costs thirty. */

/* ── inlined from lab/spring ──────────────────────── */
/* ── one spring, for everything that settles ───────────────
   The maths was already on this bench twice, copied by hand:
   Humidity's wheel and Brightness's column both accumulate
   velocity toward a target, damp it, and snap when both the
   delta and the velocity fall under 0.02. Two copies is a
   coincidence; five would be a policy, so it comes out here
   before the elastic blocks are written against it.

   The two shipped copies are deliberately NOT refactored onto
   this. They work, they are tuned, and rewriting the innards
   of two live components to prove a point about duplication
   is how a good afternoon becomes a bad one. This is the one
   new code uses.

   Frames, not milliseconds. `dt` is expressed in sixtieths of
   a second and the damping is RAISED to it rather than
   multiplied by it, so a dropped frame decays the same amount
   of energy as the two frames it replaced. Multiplying is the
   version that makes a spring behave differently on a busy
   page, which is the hardest kind of bug to see.

   The loop parks itself the moment the value has settled.
   CLAUDE.md is not complimentary about the one permanent
   requestAnimationFrame already on this bench and there is no
   case for five more. */

/* Read once, the way the wheel and the pill nav do. A
   preference, not a live input. */
const stillness = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* FOJ: the ruler's half-width is measured; this is the published card's until it is. */
const W = 300;
const HALF0 = (W - 36) / 2;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export interface ScrubProps {
  /* FOJ: the value, in the ruler's units (controlled) */
  value: number;
  onChange?: (value: number) => void;
  min: number;
  max: number;
  /* what it settles on, in units */
  step?: number;
  /* how far a fling carries, 0..100 */
  momentum?: number;
  corner?: number;
  /* px per unit along the ruler (was the constant PX) */
  pxPerUnit?: number;
  /* a tick every this many units; every majorEvery stands tall and carries a label */
  tickEvery?: number;
  majorEvery?: number;
  formatTick?: (unit: number) => string;
  ariaLabel?: string;
  ariaValueText?: (value: number) => string;
  readout?: ReactNode;
  className?: string;
  /* FOJ: lay the whole range across the ruler and move the mark (see the header) */
  fit?: boolean;
}

/* FOJ (fit): room kept at each end of the ruler for the end labels, px */
const FIT_PAD = 18;
/* FOJ (fit): the closest two minor ticks or two labels may stand, px */
const FIT_MIN_TICK = 4;
const FIT_MIN_LABEL = 34;

export function Scrub({
  value,
  onChange,
  min,
  max,
  step = 1,
  momentum = 50,
  corner = 20,
  pxPerUnit = 2,
  tickEvery = 5,
  majorEvery = 10,
  formatTick = (u) => String(u),
  ariaLabel = "Value",
  ariaValueText = (v) => String(v),
  readout,
  className = "",
  fit = false,
}: ScrubProps) {
  const still = stillness();
  /* ── the drag ──────────────────────────────────────────── */
  const drag = useRef<null | { x: number; t: number; v: number; k: number }>(null);
  const PXfixed = pxPerUnit;
  const start = clamp(value, min, max);
  const [pos, setPos] = useState(start);
  const p = useRef({ x: start, v: 0, to: start });
  const raf = useRef(0);
  const knobs = useRef({ step: step || 1, momentum, min, max });
  knobs.current = { step: step || 1, momentum, min, max };
  const ruler = useRef<HTMLDivElement>(null);
  const lastStep = useRef(Math.floor(start / (step || 1)));
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  /* FOJ: measured half-width of the ruler */
  const [HALF, setHalf] = useState(HALF0);
  /* FOJ (fit): px per unit so min..max spans the ruler between its end pads */
  const PX = fit ? Math.max(0.0001, (2 * HALF - 2 * FIT_PAD) / Math.max(1e-9, max - min)) : PXfixed;
  const pxRef = useRef(PX);
  pxRef.current = PX;
  /* FOJ (fit): where a unit stands, from the ruler's centre */
  const fitX = (u: number) => (u - min) * PX - (HALF - FIT_PAD);
  useEffect(() => {
    const el = ruler.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (el.clientWidth > 0) setHalf(el.clientWidth / 2); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /* FOJ: a sideways swipe is still going (its settle timer, 0 when none) */
  const swipe = useRef(0);
  /* FOJ: follow the value from outside while the hand, a swipe and the spring are idle (a swipe that read its
     own value back lost whatever the owner had rounded off, every event) */
  useEffect(() => {
    if (drag.current || raf.current || swipe.current) return;
    const v = clamp(value, min, max);
    if (Math.abs(v - p.current.x) < 1e-6) return;
    p.current = { x: v, v: 0, to: v };
    setPos(v);
  }, [value, min, max]);

  /* a tick under the thumb for every step crossed, a firmer one
     on the hour */
  const hear = (x: number) => {
    const s = knobs.current.step;
    const k = Math.floor(x / s);
    if (k === lastStep.current) return;
    lastStep.current = k;
  };

  const set = (x0: number) => {
    const x = clamp(x0, knobs.current.min, knobs.current.max);
    p.current.x = x;
    hear(x);
    setPos(x);
    onChangeRef.current?.(x);
  };

  const run = () => {
    if (raf.current) return;
    let prev = 0;
    const tick = (t: number) => {
      const dt = prev ? clamp((t - prev) / 16.67, 0, 2.5) : 1;
      prev = t;
      const c = p.current;
      /* near-critical: glides in and lands with a hint of give,
         no swing back and no slow creep at the end */
      c.v += ((c.to - c.x) * 0.022 - c.v * 0.26) * dt;
      const x = c.x + c.v * dt;
      if (Math.abs(c.to - x) < 0.01 && Math.abs(c.v) < 0.01) {
        c.v = 0;
        set(c.to);
        raf.current = 0;
        return;
      }
      set(x);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0; }, []);

  /* go to a time, by the spring */
  const goTo = (to0: number, v = p.current.v) => {
    const to = clamp(to0, knobs.current.min, knobs.current.max);
    p.current.to = to;
    p.current.v = v;
    if (still) { p.current.v = 0; set(to); return; }
    run();
  };


  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a scripted pointer */ }
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    const k = e.currentTarget.getBoundingClientRect().width / e.currentTarget.offsetWidth || 1;
    drag.current = { x: e.clientX, t: performance.now(), v: 0, k };
    p.current.v = 0;
    /* FOJ (fit): a press sends the mark to the hand, by the spring, and the release picks the step;
       with reduced motion there is no way there to see, so it is on the step at once */
    if (fit) goTo(still ? Math.round(unitAt(e) / knobs.current.step) * knobs.current.step : unitAt(e), 0);
  };

  /* FOJ (fit): the unit under a pointer */
  const unitAt = (e: React.PointerEvent<HTMLDivElement> | React.PointerEvent) => {
    const el = ruler.current;
    if (!el) return p.current.x;
    const box = el.getBoundingClientRect();
    const k = box.width / (el.offsetWidth || box.width) || 1;
    return min + ((e.clientX - box.left) / k - FIT_PAD) / pxRef.current;
  };

  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    /* FOJ (fit): the mark follows the hand */
    if (fit) {
      if (Math.abs(e.clientX - g.x) < 2 && raf.current) return;
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      g.x = e.clientX;
      set(unitAt(e));
      return;
    }
    const now = performance.now();
    /* left is later: the ruler moves under a fixed mark */
    const dm = -(e.clientX - g.x) / g.k / PX;
    const dt = Math.max(1, now - g.t) / 16.67;
    g.v = g.v * 0.5 + (dm / dt) * 0.5;
    g.x = e.clientX;
    g.t = now;
    set(p.current.x + dm);
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    drag.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* never captured */ }
    if (!g) return;
    /* FOJ (fit): settle on the step nearest the hand; a press still on its way there turns to it at the speed it has */
    if (fit) {
      const gliding = raf.current !== 0;
      const at = gliding ? p.current.to : p.current.x;
      goTo(Math.round(at / knobs.current.step) * knobs.current.step, gliding ? p.current.v : 0);
      return;
    }
    /* a hand that stopped before letting go threw nothing */
    /* capped, so a flick spins it hours, never days */
    const v = performance.now() - g.t > 80 ? 0 : clamp(g.v, -14, 14);
    const s = knobs.current.step;
    const carry = 6 + (clamp(knobs.current.momentum, 0, 100) / 100) * 30;
    const land = Math.round((p.current.x + v * carry) / s) * s;
    /* the landing already includes the throw, so the spring starts
       with only part of the hand's speed — the whole of it on top
       would carry it well past the step and swing back */
    goTo(land, v * 0.6);
  };

  /* a trackpad's sideways swipe moves it too — only sideways, so
     scrolling the page past the block is never caught */
  useEffect(() => {
    const el = ruler.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      set(p.current.x + e.deltaX / pxRef.current);
      clearTimeout(swipe.current);
      swipe.current = window.setTimeout(() => {
        swipe.current = 0;
        const s = knobs.current.step;
        goTo(Math.round(p.current.x / s) * s, 0);
      }, 120);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { el.removeEventListener("wheel", wheel); clearTimeout(swipe.current); swipe.current = 0; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── the ticks in the window ───────────────────────────── */
  const ticks: { m: number; x: number; f: number; kind: "hour" | "quarter" | "five"; label: boolean }[] = [];
  if (fit) {
    /* FOJ (fit): every tick from min to max, falling away from the mark, never out of sight */
    const half = majorEvery / 2;
    const every = PX * tickEvery >= FIT_MIN_TICK ? tickEvery : PX * half >= FIT_MIN_TICK ? half : majorEvery;
    const majors = Math.round((max - min) / majorEvery);
    const labelEvery = [1, 2, 5, 10].find((n) => PX * majorEvery * n >= FIT_MIN_LABEL) ?? majors;
    const markX = fitX(pos);
    for (let m = min; m <= max + 1e-9; m += every) {
      const x = fitX(m);
      const f = clamp(1 - Math.pow(Math.abs(x - markX) / (2 * HALF), 2), 0, 1);
      const r = Math.round(m - min);
      const kind = r % majorEvery === 0 ? "hour" : r % half === 0 ? "quarter" : "five";
      const nth = Math.round(r / majorEvery);
      ticks.push({ m, x, f: 0.55 + 0.45 * f, kind, label: kind === "hour" && (nth % labelEvery === 0 || nth === majors) });
    }
  } else {
    const span = HALF / PX + 10;
    /* FOJ: only inside min..max (the day wrapped; a range ends) */
    for (let m = Math.max(min, Math.ceil((pos - span) / tickEvery) * tickEvery); m <= Math.min(max, pos + span); m += tickEvery) {
      const x = (m - pos) * PX;
      const f = clamp(1 - Math.pow(Math.abs(x) / HALF, 2), 0, 1);
      const r = Math.round(m - min);
      const kind = r % majorEvery === 0 ? "hour" : r % (majorEvery / 2) === 0 ? "quarter" : "five";
      ticks.push({ m, x, f, kind, label: kind === "hour" });
    }
  }
  /* FOJ (fit): the label nearest the value is the current one */
  const current = fit ? Math.round((pos - min) / majorEvery) * majorEvery + min : null;

  const s = step || 1;
  const text = ariaValueText(pos);

  return (
    <div className={`tms ${fit ? "tms-fit " : ""}${className}`} style={{ "--tms-r": `${Math.max(0, corner)}px` } as React.CSSProperties}>
      {readout !== undefined && <div className="tms-read">{readout}</div>}
      <div
        ref={ruler}
        className="tms-ruler"
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuetext={text}
        aria-valuenow={Math.round(pos)}
        aria-valuemin={min}
        aria-valuemax={max}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={(e) => {
          /* FOJ: Home and End as well */
          if (e.key === "Home" || e.key === "End") { e.preventDefault(); goTo(e.key === "Home" ? min : max, 0); return; }
          const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? s : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -s : 0;
          if (!d) return;
          e.preventDefault();
          goTo(Math.round(p.current.to / s) * s + d, 0);
        }}
      >
        <div className="tms-track">
          {ticks.map((t) => (
            <span
              key={t.m}
              className="tms-tick"
              data-kind={t.kind}
              style={{
                transform: `translateX(${t.x.toFixed(2)}px) scaleY(${(0.55 + 0.45 * t.f).toFixed(3)})`,
                opacity: 0.18 + 0.82 * t.f,
              }}
            />
          ))}
          {ticks.filter((t) => t.label).map((t) => {
            return (
              <span
                key={`l${t.m}`}
                className="tms-hour"
                data-current={current != null && Math.abs(t.m - current) < 1e-6 ? "" : undefined}
                style={{ transform: `translateX(${t.x.toFixed(2)}px) translateX(-50%)`, opacity: fit ? 1 : 0.15 + 0.85 * t.f }}
              >
                {formatTick(t.m)}
              </span>
            );
          })}
        </div>
        <span className="tms-mark" aria-hidden="true" style={fit ? { transform: `translateX(${fitX(pos).toFixed(2)}px)` } : undefined} />
      </div>
    </div>
  );
}
