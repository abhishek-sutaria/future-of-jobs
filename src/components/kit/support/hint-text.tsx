/**
 * BoardUI registry dependency of the kit components (revamp Step 1).
 *
 * Obtained: https://www.boardui.com/r/input.json, fetched 2026-12-19; content copied unchanged, then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license)
 *
 * Changes from the published source:
 * - Import paths: '@/...' made relative.
 * - Colours resolve to FOJ tokens through src/design/boardui-bridge.css (no colour class edited here).
 * - eslint-disable react-refresh/only-export-components for this vendored file (it exports helpers beside components, as published).
 */
/* eslint-disable react-refresh/only-export-components */
/* ---- source file: components/base/input/hint-text.tsx ---- */
"use client";

import type { ReactNode, Ref } from "react";
import type { TextProps as AriaTextProps } from "react-aria-components";
import { Text as AriaText } from "react-aria-components";
import { cx } from "./cx";

/**
 * Caption text rendered below a field. Wraps `react-aria-components`' Text
 * so the parent `TextField` automatically wires `aria-describedby` (when
 * `slot="description"`) or `aria-errormessage` (when `slot="errorMessage"`).
 *
 * Visuals come from Figma:
 *   - Inter Medium 12/16, letter-spacing 0.15px
 *   - color text/secondary (default) or text/error-primary (invalid)
 *   - 1px top padding to align with the field's bottom edge
 */

export interface HintTextProps extends AriaTextProps {
  children: ReactNode;
  isInvalid?: boolean;
  ref?: Ref<HTMLElement>;
}

/** HintText's classes. Input's `errorMessage` reuses the invalid look. */
export function hintTextClassName(isInvalid: boolean, className?: string) {
  return cx(
    "pt-px text-caption-1-medium text-text-secondary",
    isInvalid && "text-text-error-primary",
    className,
  );
}

export function HintText({
  isInvalid = false,
  className,
  ...props
}: HintTextProps) {
  return (
    <AriaText
      slot={isInvalid ? "errorMessage" : "description"}
      {...props}
      className={hintTextClassName(isInvalid, className)}
    />
  );
}
