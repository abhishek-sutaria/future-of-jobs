/**
 * Kit component (revamp Step 4).
 *
 * Source:   https://21st.dev/@eugeneshilow/components/rank-bars ("Rank Bars", from vizcn by vibecoding.tech)
 * Obtained: the 21st MCP `find` (component id 29452, its componentCode), fetched 2026-12-20; the same file as vizcn's
 *           registry/rank-bars/rank-bars.tsx (https://github.com/eugeneshilow/vizcn) with its lib/palette.ts inlined;
 *           file content copied unchanged (commit fcd9a6f), then the edits below.
 * Library:  vizcn (https://vibecoding.tech/vizcn), by Evgeny Shilov
 * License:  MIT (https://github.com/eugeneshilow/vizcn/blob/HEAD/LICENSE, "Copyright (c) 2026 Evgeny Shilov")
 *
 * Changes from the published source (the row shape, label · zero-based bar · value, the hero row, the bars growing
 * from the left on viewport entry with the values fading in after, and the reduced-motion stop are kept):
 * - Colours: the vizcn palette (ten categorical colours, inlined) and its `--vz-*` greys are removed; the bar, track and
 *   text read FOJ tokens (bar default --color-ink-disabled, track --color-surface-tint, ink --color-ink, secondary
 *   --color-ink-secondary, muted --color-ink-muted); `highlightColor` defaults to the accent (--color-accent).
 * - `trackColor` (item or chart): the part of the track the bar does not cover can carry a colour, so one bar can show
 *   a whole split (the task view: AI-capable in red over "needs a person" in green).
 * - The bar piece is exported on its own (`RankBar`), for a bar inside a table cell (kit DataTable), and the entry
 *   animation is exported as `RankBarsMotion` + `useRankBarsEntered`, so a long table runs one observer and one style
 *   block instead of one per row. `RankBarChart` uses the same three pieces.
 * - Bar width: the exact share (`value / max`), no 2% floor and no rounding, so a bar is as long as its number says.
 * - The stagger delay (35 ms a row) stops growing after 20 rows, so row 200 does not wait seven seconds.
 * - Easing: its cubic-bezier(0.2, 0.7, 0.3, 1) -> the FOJ easing (var(--ease-foj)).
 * - The sub line's 10.5px text -> 11px (the app's smallest text size).
 * - eslint-disable react-refresh/only-export-components: the file exports the hook beside the components.
 */
/* eslint-disable react-refresh/only-export-components */
'use client'

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'

const BAR_DEFAULT = 'var(--color-ink-disabled)'
const TRACK_DEFAULT = 'var(--color-surface-tint)'

export type RankBarItem = {
  label: string
  value: number
  /** value caption (default: the number itself) */
  valueLabel?: string
  /** muted line under the label: vendor, date, note */
  sub?: string
  /** hero row — accent bar + bold label */
  highlight?: boolean
  /** custom series color (per-vendor); highlight wins */
  color?: string
  /** colour of the track the bar does not cover */
  trackColor?: string
}

/** True once `ref` has scrolled a quarter into view (at once without IntersectionObserver). */
export function useRankBarsEntered(ref: RefObject<HTMLElement | null>): boolean {
  // No observer (old browsers, tests): entered from the start, so no state is set inside the effect.
  const [entered, setEntered] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setEntered(true)
          io.disconnect()
        }
      },
      { threshold: 0.25 }
    )
    io.observe(node)
    return () => io.disconnect()
  }, [ref])
  return entered
}

/** The grow / fade keyframes, once per list. Put `vrb-in` on the list's root once it has entered. */
export function RankBarsMotion() {
  return (
    <style>{`
        .vrb-in .vrb-bar {
          transform-origin: left;
          animation: vrb-grow 0.7s var(--ease-foj) both;
          animation-delay: calc(min(var(--i), 20) * 35ms);
        }
        .vrb-in .vrb-val {
          animation: vrb-fade 0.6s var(--ease-foj) both;
          animation-delay: calc(min(var(--i), 20) * 35ms + 150ms);
        }
        @keyframes vrb-grow { from { transform: scaleX(0); } }
        @keyframes vrb-fade { from { opacity: 0; transform: translateY(4px); } }
        @media (prefers-reduced-motion: reduce) {
          .vrb-in .vrb-bar, .vrb-in .vrb-val { animation: none; }
        }
      `}</style>
  )
}

/** One bar: a track and the bar grown from its left edge to `value / max`. */
export function RankBar({
  value,
  max,
  index,
  color = BAR_DEFAULT,
  trackColor = TRACK_DEFAULT,
  title,
  className = 'h-[16px]',
}: {
  value: number
  max: number
  /** The row's place, for the stagger. */
  index: number
  color?: string
  trackColor?: string
  title?: string
  className?: string
}) {
  const width = Math.min(100, Math.max(0, (value / max) * 100))
  return (
    <div className={className} style={{ backgroundColor: trackColor, '--i': index } as CSSProperties} title={title}>
      <div
        className="vrb-bar h-full"
        style={{
          width: `${width}%`,
          backgroundColor: color,
          borderRadius: '0 4px 4px 0',
        }}
      />
    </div>
  )
}

/**
 * Horizontal ranking bars (leaderboard-table genre): label · bar · value.
 * Scale runs from zero to the max value of the list (or maxValue).
 */
export function RankBarChart({
  items,
  maxValue,
  unit = '',
  highlightColor = 'var(--color-accent)',
  trackColor,
}: {
  items: RankBarItem[]
  maxValue?: number
  unit?: string
  highlightColor?: string
  trackColor?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const entered = useRankBarsEntered(wrapRef)

  const max = maxValue ?? Math.max(...items.map((item) => item.value), 1)
  return (
    <div ref={wrapRef} className={`vc-focus space-y-3 ${entered ? 'vrb-in' : ''}`}>
      {items.map((item, index) => {
        const color = item.highlight ? highlightColor : (item.color ?? BAR_DEFAULT)
        return (
          <div
            key={item.label}
            className="grid grid-cols-[minmax(0,200px)_minmax(0,1fr)_72px] items-center gap-4"
            style={{ '--i': index } as CSSProperties}
          >
            <div className="min-w-0">
              <p
                className={`truncate text-[13px] leading-5 ${item.highlight ? 'font-bold text-ink' : 'font-medium text-ink-secondary'}`}
              >
                {item.label}
              </p>
              {item.sub ? (
                <p className="truncate text-[11px] leading-4 text-ink-muted">
                  {item.sub}
                </p>
              ) : null}
            </div>
            <RankBar
              value={item.value}
              max={max}
              index={index}
              color={color}
              trackColor={item.trackColor ?? trackColor}
              title={`${item.label} · ${item.valueLabel ?? item.value}`}
            />
            <p
              className={`vrb-val text-right text-[13px] tabular-nums ${item.highlight ? 'font-bold text-ink' : 'font-medium text-ink-secondary'}`}
            >
              {item.valueLabel ?? `${item.value}${unit}`}
            </p>
          </div>
        )
      })}

      {/* Bars grow from the left on viewport entry, values fade in after; off under prefers-reduced-motion */}
      <RankBarsMotion />
    </div>
  )
}
