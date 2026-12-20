/**
 * Kit component (revamp Step 1).
 *
 * Source:   https://www.boardui.com/components/search-field
 * Obtained: registry JSON https://www.boardui.com/r/search-field.json (shadcn registry schema), fetched 2026-12-19;
 *           file content copied unchanged, then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license)
 *
 * Changes from the published source:
 * - Import paths: '@/...' made relative (the repo has no '@/' alias).
 * - Icons: '@remixicon/react' replaced by ./support/icons (same Remix Icon path data; the brief allows no icon pack).
 * - Colours, surfaces, edges, radii and shadows: unchanged class names; they now resolve to FOJ tokens through src/design/boardui-bridge.css (no colour class edited here).
 * - `motion-reduce:transition-none` added after every CSS transition (prefers-reduced-motion).
 * - `pointer-coarse:min-h-11` (44px) added to the interactive element (the field).
 * - `inputProps` / `inputClassName` (revamp Step 4): attributes and classes for the <input> itself, so a field can be a
 *   combobox (role, aria-expanded, aria-activedescendant, keys) as the Career Paths job search is. Defaults unchanged.
 */
/* ---- source file: components/base/search-field/search-field.tsx ---- */
"use client";

import { useRef, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { SearchField as AriaSearchField } from "react-aria-components";
import type { SearchFieldProps as AriaSearchFieldProps } from "react-aria-components";
import { RiSearchLine } from "./support/icons";
import { CloseButton } from "./support/close-button";
import { HintText } from "./support/hint-text";
import { InputBase } from "./support/input";
import type { InputBaseProps, InputSize } from "./support/input";
import { Label } from "./support/label";
import { SpinnerGlyph } from "./support/spinner";
import { useTemplateCopy } from "./support/template-copy";
import { cx } from "./support/cx";

/**
 * Search field — a text field for a query: filter a list, search a table,
 * look something up.
 *
 *   <SearchField aria-label="Search teammates" placeholder="Search" value={query} onChange={setQuery} />
 *
 * Input's field (surface, hover and focus rings, invalid and disabled states,
 * two sizes) with a search icon and a small clear button that fades in once
 * there is text. It is a pill by default, like the tables' and the docs
 * sidebar's search; `shape="rounded"` matches Input in a form. `isLoading`
 * turns the icon into Spinner's orbiting light while results load.
 *
 * Built on React Aria's SearchField: Escape clears the text, Enter calls
 * `onSubmit`, and the clear button stays out of the tab order, since Escape
 * does its job from the keyboard.
 */

type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;

export interface SearchFieldProps extends Omit<AriaSearchFieldProps, "className" | "children"> {
  label?: ReactNode;
  hint?: ReactNode;
  placeholder?: string;
  /** 36px (default) or 32px. */
  size?: InputSize;
  /** `pill` (default) or `rounded`, Input's corners. */
  shape?: "pill" | "rounded";
  /** Show Spinner's light in place of the icon while results load. */
  isLoading?: boolean;
  /** Replaces the search icon. */
  icon?: IconComponent;
  /** Accessible name of the clear button. Default "Clear search". */
  clearLabel?: string;
  className?: string;
  fieldClassName?: string;
  /** Extra attributes for the <input> (they win over the field's own). */
  inputProps?: Omit<InputBaseProps, "size" | "className" | "fieldClassName" | "leadingAddon" | "trailingAddon" | "ref" | "placeholder">;
  /** Extra classes for the <input>. */
  inputClassName?: string;
}

export function SearchField({
  label,
  hint,
  placeholder,
  size = "medium",
  shape = "pill",
  isLoading = false,
  icon: Icon = RiSearchLine,
  clearLabel = "Clear search",
  value: controlledValue,
  defaultValue = "",
  onChange,
  onClear,
  "aria-label": ariaLabel,
  className,
  fieldClassName,
  inputProps,
  inputClassName,
  ...props
}: SearchFieldProps) {
  const localize = useTemplateCopy();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const value = controlledValue ?? uncontrolledValue;

  const change = (next: string) => {
    setUncontrolledValue(next);
    onChange?.(next);
  };

  const clear = () => {
    change("");
    onClear?.();
    inputRef.current?.focus();
  };

  return (
    <AriaSearchField
      {...props}
      value={value}
      onChange={change}
      onClear={onClear}
      aria-label={ariaLabel ?? (!label ? placeholder : undefined)}
      className={cx("group flex w-full flex-col items-start gap-1", className)}
    >
      {({ isEmpty, isDisabled, isInvalid }) => (
        <>
          {label ? (
            <Label isRequired={props.isRequired} isInvalid={isInvalid}>
              {label}
            </Label>
          ) : null}
          <InputBase
            ref={inputRef}
            size={size}
            placeholder={placeholder}
            fieldClassName={cx(shape === "pill" && "rounded-full", "pointer-coarse:min-h-11", fieldClassName)}
            {...inputProps}
            className={cx("[&::-webkit-search-cancel-button]:hidden", inputClassName)}
            leadingAddon={
              // The icon and the light share one 20px box and cross-fade.
              <span aria-hidden className="relative ms-1 size-5 shrink-0">
                <Icon
                  className={cx(
                    "absolute inset-0 size-5 transition-[opacity,scale] motion-reduce:transition-none duration-200 ease-out",
                    isLoading && "scale-75 opacity-0",
                  )}
                />
                <span
                  className={cx(
                    "absolute inset-0 flex items-center justify-center transition-[opacity,scale] motion-reduce:transition-none duration-200 ease-out",
                    // Hidden, the light stays mounted for the fade but stops turning.
                    !isLoading && "scale-75 opacity-0 [&_*]:[animation-play-state:paused]",
                  )}
                >
                  <SpinnerGlyph size="sm" />
                </span>
              </span>
            }
            trailingAddon={
              <CloseButton
                size="2xs"
                aria-label={localize(clearLabel)}
                aria-hidden={isEmpty || undefined}
                tabIndex={-1}
                disabled={isDisabled}
                // Keep focus in the input while the pointer clears it.
                onMouseDown={(event) => event.preventDefault()}
                onClick={clear}
                className={cx(
                  "me-0.5 bg-background-tertiary-hover transition-[opacity,scale,color] motion-reduce:transition-none duration-150 ease-out",
                  isEmpty || isDisabled ? "pointer-events-none scale-50 opacity-0" : "scale-100 opacity-100",
                )}
              />
            }
          />
          {hint ? <HintText isInvalid={isInvalid}>{hint}</HintText> : null}
        </>
      )}
    </AriaSearchField>
  );
}

