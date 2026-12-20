/**
 * Kit component (revamp Step 1).
 *
 * Source:   https://www.boardui.com/components/checkbox
 * Obtained: registry JSON https://www.boardui.com/r/checkbox.json (shadcn registry schema), fetched 2026-12-19;
 *           file content copied unchanged, then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license)
 *
 * Changes from the published source:
 * - The registry item has two files (checkbox-glyph.tsx, checkbox.tsx); joined into this one file and the imports hoisted.
 * - Import paths: '@/...' made relative (the repo has no '@/' alias).
 * - Colours, surfaces, edges, radii and shadows: unchanged class names; they now resolve to FOJ tokens through src/design/boardui-bridge.css (no colour class edited here).
 * - `motion-reduce:transition-none` added after every CSS transition (prefers-reduced-motion). The check-draw animation stops under reduced motion (bridge CSS, as in BoardUI globals.css).
 * - Focus ring offset colour set to the navy ground (`ring-offset-ground-base`); Tailwind's default offset is white.
 * - Check / dash stroke: `white` -> `currentColor` with `text-on-accent` (navy), for 3:1 on the cyan box.
 * - `pointer-coarse:min-h-11` (44px) added to the interactive element (the label).
 * - eslint-disable react-refresh/only-export-components for this vendored file (it exports helpers beside components, as published).
 */
/* eslint-disable react-refresh/only-export-components */
"use client";

import type { ReactNode, Ref } from "react";
import { Checkbox as AriaCheckbox } from "react-aria-components";
import type { CheckboxProps as AriaCheckboxProps } from "react-aria-components";
import { cx } from "./support/cx";

/* ---- source file: components/base/checkbox/checkbox-glyph.tsx ---- */

export type CheckboxSize = "sm" | "md";

export const checkboxSizes: Record<
  CheckboxSize,
  { box: string; glyph: string; label: string; gap: string }
> = {
  md: { box: "size-4", glyph: "size-4", label: "text-body-medium", gap: "gap-2" },
  sm: { box: "size-3.5", glyph: "size-3.5", label: "text-body-2-medium", gap: "gap-1.5" },
};

export interface CheckboxGlyphState {
  isSelected: boolean;
  isIndeterminate: boolean;
  isFocusVisible: boolean;
  isDisabled: boolean;
  isHovered: boolean;
}

/**
 * The 16px (or 14px) checkbox box + tick/indeterminate glyph. Shared by the
 * standalone Checkbox and the CheckboxCard so their visuals stay identical.
 */
export function CheckboxGlyph({
  state,
  size = "md",
}: {
  state: CheckboxGlyphState;
  size?: CheckboxSize;
}) {
  const { isSelected, isIndeterminate, isFocusVisible, isDisabled, isHovered } = state;
  const s = checkboxSizes[size];
  const isMarked = isSelected || isIndeterminate;
  const hover = isHovered && !isDisabled;

  return (
    <span
      aria-hidden
      className={cx(
        "flex shrink-0 items-center justify-center rounded-sm",
        "transition-[background-color,border-color,box-shadow] motion-reduce:transition-none duration-150 ease",
        s.box,
        isMarked
          ? cx(
              "bg-linear-to-b shadow-checkbox-selected",
              hover ? "from-accent-400 to-accent-500" : "from-accent-500 to-accent-600",
            )
          : cx(
              "border bg-background-primary-default shadow-xs",
              hover ? "border-border-checkbox-hover" : "border-border-checkbox-default",
            ),
        isDisabled && "opacity-50",
        isFocusVisible && "ring-2 ring-border-focus-ring ring-offset-2 ring-offset-ground-base",
      )}
    >
      <svg viewBox="0 0 16 16" fill="none" className={cx(s.glyph, "text-on-accent")}>
        {isIndeterminate ? (
          <path d="M4.5 8H8H11.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : isSelected ? (
          <path
            d="M4 7.7002L6.64645 10.3466C6.84171 10.5419 7.15829 10.5419 7.35355 10.3466L12 5.7002"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="animate-check-draw"
          />
        ) : null}
      </svg>
    </span>
  );
}

/* ---- source file: components/base/checkbox/checkbox.tsx ---- */

/**
 * Figma source: Board UI → Checkbox (node 3699:2557 family; used in
 * dashboard 1 table, nodes 3731:3258 etc.).
 *
 * radius/sm (4px). Two sizes:
 *   md  16×16, label Body 1/Medium (14)
 *   sm  14×14, label Body 2/Medium (13)
 *
 * States (per Figma):
 *   default        bg background/primary/default, 1px border/checkbox/default,
 *                  shadow/xs
 *   hover          border darkens to neutral/400
 *   checked /      Button/Primary gradient (blue/500 → blue/600) with the
 *   indeterminate  checkbox inner highlight (see --shadow-checkbox-selected),
 *                  white 2px rounded stroke glyph; on hover the gradient
 *                  lightens to blue/400 → blue/500
 *
 * Built on react-aria Checkbox: keyboard toggling, aria-checked="mixed" for
 * indeterminate, label association when `children` is passed.
 */

export interface CheckboxProps extends Omit<AriaCheckboxProps, "children"> {
  children?: ReactNode;
  size?: CheckboxSize;
  ref?: Ref<HTMLLabelElement>;
}

export function Checkbox({ className, children, size = "md", ref, ...props }: CheckboxProps) {
  const s = checkboxSizes[size];

  return (
    <AriaCheckbox
      ref={ref}
      {...props}
      className={(state) =>
        cx(
          "group inline-flex items-center select-none pointer-coarse:min-h-11",
          s.gap,
          state.isDisabled ? "cursor-not-allowed" : "cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
    >
      {(state) => (
        <>
          <CheckboxGlyph state={state} size={size} />
          {children !== undefined && children !== null && (
            <span className={cx(s.label, "text-text-primary")}>{children}</span>
          )}
        </>
      )}
    </AriaCheckbox>
  );
}

