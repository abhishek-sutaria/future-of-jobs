/**
 * Kit component (revamp Step 1).
 *
 * Source:   https://www.boardui.com/components/tabs
 * Obtained: registry JSON https://www.boardui.com/r/tabs.json (shadcn registry schema), fetched 2026-12-19;
 *           file content copied unchanged, then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license)
 *
 * Changes from the published source:
 * - TabList (revamp Step 4): the underline subtracts the tab strip's sideways scroll and re-measures on scroll, and the
 *   wrapper clips it, so in a strip that scrolls (the Saved page on a phone) it stays under the selected tab.
 * - The registry item has two files (tabs.tsx, pill-tab.tsx); joined into this one file: pill-tab's duplicate imports, `useIsomorphicLayoutEffect` and `IconComponent` declarations removed (identical to tabs.tsx's).
 * - Import paths: '@/...' made relative (the repo has no '@/' alias).
 * - Colours, surfaces, edges, radii and shadows: unchanged class names; they now resolve to FOJ tokens through src/design/boardui-bridge.css (no colour class edited here).
 * - `motion-reduce:transition-none` added after every CSS transition (prefers-reduced-motion).
 * - Pill tab thumb: springy `cubic-bezier(0.34,1.2,0.64,1)` -> the FOJ easing (`ease-foj`).
 * - `pointer-coarse:min-h-11` (44px) added to the interactive element (each tab and pill tab).
 * - TabList (revamp Step 5b): a strip that scrolls sideways fades out (a 32px CSS mask) at each edge that has more
 *   tabs past it, so a tab past the edge on a phone reads as "more". No fade when everything fits.
 */
/* ---- source file: components/base/tabs/tabs.tsx ---- */
"use client";

import { useDirection } from "./support/direction";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ComponentType, HTMLAttributes, ReactNode, Ref } from "react";
import {
  Tab as AriaTab,
  TabList as AriaTabList,
  TabPanel as AriaTabPanel,
  Tabs as AriaTabs,
} from "react-aria-components";
import type {
  TabListProps as AriaTabListProps,
  TabPanelProps as AriaTabPanelProps,
  TabProps as AriaTabProps,
  TabsProps as AriaTabsProps,
} from "react-aria-components";
import { cx, sortCx } from "./support/cx";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Figma source: Board UI → Tab (node 3793:2942).
 *
 * Underline tabs. The tab strip sits on a 1px border/button/default baseline;
 * the active tab paints a 2px color/blue/600 underline over it.
 *   tab       px 10, py 8, gap 10 (label ↔ count), Body 1 (14/20)
 *     active     text color/blue/600, Medium weight, 2px blue underline
 *     inactive   text/primary, Regular weight, transparent underline
 *   count     radius/sm, px 4, py 1, Caption 1/Medium (12/16)
 *     active     bg color/blue/100, text color/blue/600
 *     inactive   bg black/10 @ 50% opacity, text/primary
 *   icon      optional 16px leading glyph, inherits the label color
 *
 * Built on react-aria Tabs: roving-tabindex arrow-key navigation, automatic
 * activation, and TabList/TabPanel association.
 */

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

export interface TabsProps extends AriaTabsProps {
  ref?: Ref<HTMLDivElement>;
}

export function Tabs({ className, ref, ...props }: TabsProps) {
  return (
    <AriaTabs
      ref={ref}
      {...props}
      className={(state) =>
        cx(
          "flex w-full flex-col gap-4",
          state.orientation === "vertical" && "flex-row",
          typeof className === "function" ? className(state) : className,
        )
      }
    />
  );
}

export interface TabListProps<T extends object> extends AriaTabListProps<T> {
  ref?: Ref<HTMLDivElement>;
}

type Underline = { left: number; width: number };

/** FOJ: fades the strip out over 32px at each edge with more tabs past it. */
function fadeMask(more: { start: boolean; end: boolean }, rtl: boolean): string {
  const left = rtl ? more.end : more.start;
  const right = rtl ? more.start : more.end;
  return `linear-gradient(to right, ${left ? "transparent, #000 32px" : "#000, #000"}, ${right ? "#000 calc(100% - 32px), transparent" : "#000"})`;
}

export function TabList<T extends object>({ className, ref, ...props }: TabListProps<T>) {
  const direction = useDirection();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [underline, setUnderline] = useState<Underline | null>(null);
  const [more, setMore] = useState<{ start: boolean; end: boolean }>({ start: false, end: false });

  useIsomorphicLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const list = el.querySelector<HTMLElement>("[role='tablist']");
    const measure = () => {
      const selected = el.querySelector<HTMLElement>("[role='tab'][data-selected]");
      if (selected) {
        // FOJ: minus the strip's own scroll, so the underline stays under its tab in a strip that scrolls sideways.
        setUnderline({ left: selected.offsetLeft - (list?.scrollLeft ?? 0), width: selected.offsetWidth });
      }
      if (list) {
        // FOJ: which edges have more tabs past them (scrollLeft is negative in right-to-left).
        const max = list.scrollWidth - list.clientWidth;
        const at = Math.abs(list.scrollLeft);
        const start = max > 1 && at > 1;
        const end = max > 1 && at < max - 1;
        setMore(m => (m.start === start && m.end === end ? m : { start, end }));
      }
    };
    measure();
    list?.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // Labels and fonts can change width without resizing the full tab strip.
    const observeTabs = () => el.querySelectorAll("[role='tab']").forEach(tab => ro.observe(tab));
    observeTabs();
    const mo = new MutationObserver(() => { observeTabs(); measure(); });
    mo.observe(el, { attributes: true, childList: true, characterData: true, subtree: true, attributeFilter: ["data-selected"] });
    return () => {
      list?.removeEventListener("scroll", measure);
      mo.disconnect();
      ro.disconnect();
    };
  }, [direction]);

  return (
    <div ref={wrapperRef} className="relative w-full overflow-hidden">
      <AriaTabList
        ref={ref}
        {...props}
        style={more.start || more.end ? { maskImage: fadeMask(more, direction === "rtl"), WebkitMaskImage: fadeMask(more, direction === "rtl") } : undefined}
        className={(state) =>
          cx(
            "flex w-full items-center gap-1 border-b border-separator-border",
            typeof className === "function" ? className(state) : className,
          )
        }
      />
      {underline && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-accent-600 transition-[transform,width] motion-reduce:transition-none duration-200 ease"
          style={{
            transform: `translateX(${underline.left}px)`,
            width: underline.width,
          }}
        />
      )}
    </div>
  );
}

export interface TabProps extends Omit<AriaTabProps, "children"> {
  children?: ReactNode;
  /** Optional leading icon (16px). Inherits the label color. */
  icon?: IconComponent;
  /** Optional trailing count badge. */
  count?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function Tab({ className, children, icon: Icon, count, ref, ...props }: TabProps) {
  return (
    <AriaTab
      ref={ref}
      {...props}
      className={(state) =>
        cx(
          "relative inline-flex cursor-pointer items-center gap-2.5 px-2.5 py-2 whitespace-nowrap pointer-coarse:min-h-11",
          "outline-none transition-colors motion-reduce:transition-none duration-150 ease",
          "focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-border-focus-ring",
          state.isDisabled && "cursor-not-allowed opacity-50",
          typeof className === "function" ? className(state) : className,
        )
      }
    >
      {({ isSelected }) => (
        <>
          <span
            className={cx(
              "inline-flex items-center gap-1.5",
              isSelected
                ? "text-body-medium text-accent-600"
                : "text-body-regular text-text-primary",
            )}
          >
            {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
            {children}
          </span>
          {count != null && (
            <span
              className={cx(
                "inline-flex items-center justify-center rounded-sm px-1 py-px text-caption-1-medium whitespace-nowrap",
                isSelected
                  ? "bg-tab-count-selected-background text-accent-600"
                  : "bg-black/10 text-text-primary opacity-50",
              )}
            >
              {count}
            </span>
          )}
        </>
      )}
    </AriaTab>
  );
}

export interface TabPanelProps extends AriaTabPanelProps {
  ref?: Ref<HTMLDivElement>;
}

export function TabPanel({ className, ref, ...props }: TabPanelProps) {
  return (
    <AriaTabPanel
      ref={ref}
      {...props}
      className={(state) =>
        cx(
          "outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-border-focus-ring",
          typeof className === "function" ? className(state) : className,
        )
      }
    />
  );
}

/* ---- source file: components/base/tabs/pill-tab.tsx ---- */

/**
 * Figma source: Board UI → "ai_chat" → Changes / Browser panel switcher
 * (node 4030:5993 region) — the fully-rounded pill tab, in two styles:
 *
 *   pill      px 8, py 5, gap 4
 *   blue      fully rounded (40px); selected bg uses the semantic blue pill
 *             surface, icon + label color/blue/500 (the AI chat panel switcher)
 *   gray      radius/2lg (10px); selected bg background/tertiary, label
 *             text/primary (quieter — scope/filter rows like the settings
 *             Tools page)
 *   idle      label text/secondary, icon foreground/icon/secondary,
 *             background/primary/hover on hover (both styles)
 *   icon      optional 20px leading glyph
 *
 * `PillTabList` owns the animated selection background so it can slide
 * between pills with a subtle spring-like settle. `PillTab` remains a plain
 * button (not a React Aria Tabs collection): these switchers drive local view
 * state, not routed tab panels.
 */

/* (IconComponent: same type as declared above for tabs.tsx; merged into one file.) */

export type PillTabVariant = "blue" | "gray";

const styles = sortCx({
  radius: {
    blue: "rounded-full",
    gray: "rounded-2lg",
  },
  thumb: {
    blue: "bg-pill-tab-blue-selected-background",
    gray: "bg-background-tertiary-default",
  },
  hover: {
    blue: "bg-pill-tab-blue-hover-background",
    gray: "bg-background-primary-hover",
  },
  selectedIcon: {
    blue: "text-accent-500",
    gray: "text-foreground-icon-primary",
  },
  selectedLabel: {
    blue: "text-accent-500",
    gray: "text-text-primary",
  },
});

type Thumb = {
  left: number;
  top: number;
  width: number;
  height: number;
  variant: PillTabVariant;
};

export interface PillTabListProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

export function PillTabList({ children, className, ref, ...props }: PillTabListProps) {
  const direction = useDirection();
  const innerRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<Thumb | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const measure = () => {
      const selected = el.querySelector<HTMLElement>("[data-pill-selected]");
      if (!selected) return;
      setThumb({
        left: selected.offsetLeft,
        top: selected.offsetTop,
        width: selected.offsetWidth,
        height: selected.offsetHeight,
        variant: selected.dataset.pillVariant === "gray" ? "gray" : "blue",
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const observeTabs = () => el.querySelectorAll("button").forEach(tab => ro.observe(tab));
    observeTabs();
    const mo = new MutationObserver(() => { observeTabs(); measure(); });
    mo.observe(el, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ["data-pill-selected"],
    });
    return () => {
      mo.disconnect();
      ro.disconnect();
    };
  }, [direction]);

  const setRefs = (node: HTMLDivElement | null) => {
    innerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as { current: HTMLDivElement | null }).current = node;
  };

  return (
    <div
      ref={setRefs}
      role="group"
      className={cx("relative inline-flex items-center gap-1", className)}
      {...props}
    >
      {thumb && (
        <span
          aria-hidden
          className={cx(
            "pointer-events-none absolute left-0 top-0",
            "transition-[transform,width,height] motion-reduce:transition-none duration-300",
            "ease-foj",
            styles.radius[thumb.variant],
            styles.thumb[thumb.variant],
          )}
          style={{
            transform: `translate(${thumb.left}px, ${thumb.top}px)`,
            width: thumb.width,
            height: thumb.height,
          }}
        />
      )}
      {children}
    </div>
  );
}

export function PillTab({
  variant = "blue",
  icon: Icon,
  isSelected,
  onSelect,
  children,
  className,
}: {
  variant?: PillTabVariant;
  icon?: IconComponent;
  isSelected: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      data-pill-selected={isSelected ? "" : undefined}
      data-pill-variant={variant}
      onClick={onSelect}
      className={cx(
        "group relative z-10 flex shrink-0 cursor-pointer items-center gap-1 px-2 py-[5px] pointer-coarse:min-h-11",
        styles.radius[variant],
        "outline-none transition-colors motion-reduce:transition-none duration-150 ease",
        "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
        className,
      )}
    >
      <span
        aria-hidden
        className={cx(
          "pointer-events-none absolute inset-0 opacity-0",
          "transition-opacity motion-reduce:transition-none duration-200 ease-out",
          styles.radius[variant],
          styles.hover[variant],
          !isSelected && "group-hover:opacity-100",
        )}
      />
      {Icon && (
        <Icon
          className={cx(
            "relative z-10 size-5 shrink-0",
            isSelected ? styles.selectedIcon[variant] : "text-foreground-icon-secondary",
          )}
          aria-hidden
        />
      )}
      <span
        className={cx(
          "relative z-10 text-body-medium whitespace-nowrap",
          isSelected ? styles.selectedLabel[variant] : "text-text-secondary",
        )}
      >
        {children}
      </span>
    </button>
  );
}

