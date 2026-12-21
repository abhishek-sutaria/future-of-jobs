/**
 * Kit component (revamp Step 2).
 *
 * Source:   https://www.reactbits.dev/micro/glide-select
 * Obtained: registry JSON https://www.reactbits.dev/r/GlideSelect-TS-TW.json, fetched 2026-12-19;
 *           file content copied unchanged (commit 66e1905), then the edits below.
 * Library:  React Bits (https://www.reactbits.dev), by David Haz
 * License:  MIT + Commons Clause (React Bits; https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md). Use inside an app is allowed; selling or redistributing the component itself is not.
 *
 * Changes from the published source:
 * - Colours default to FOJ tokens: accent color.accent.ink, surface color.surface.raised, highlight color.surface.active, text color.ink.primary (was #f5f5f5 / #1c1c1f / #303033 / #f5f5f5). Its easing is already the FOJ curve, cubic-bezier(0.23, 1, 0.32, 1).
 * - Icons: '@hugeicons/react' replaced by ./support/icons (Remix Icon arrow-down-s-line and check-line), as Step 1 did for Remix Icon; no icon pack is added.
 * - New optional props for the field and school pickers: triggerLabel (fixed trigger text), triggerProps (data-*, title and the long-press handlers on the trigger; a handler that calls preventDefault on pointerdown stops the list opening), onOpenChange, menuClassName (a max height, so 23 rows scroll), and option.text for typeahead when the label is not a string.
 * - isOpen (FOJ): when given, the list follows it, so a parent can open it (a touch tap) or close it (Esc, the other picker opening); onOpenChange still reports every change.
 * - triggerClassName (FOJ): classes added to the trigger (no callout under a long press, the school picker's shimmer clip).
 * - A triggerProps onClick runs first, and one that calls preventDefault stops the list opening (the click that ends a long press).
 * - Long lists: the list box can scroll; the row under the pointer is measured from the list's current top, so scrubbing still lands on the right row after scrolling. On touch screens the list scrolls under a finger (touch-none only for fine pointers) and a tap picks the row on click instead of the press-drag-release scrub.
 * - It already honours prefers-reduced-motion.
 * - eslint-disable no-empty for its empty `catch {}` (as published).
 * - List rows are at least 44px tall on touch screens (pointer: coarse), for tap targets (revamp Step 5).
 * - Placeholder text fades to 75% instead of 60% (revamp Step 5), so accent-ink on the glass passes WCAG AA (5.4:1, was 4.0:1).
 */
/* eslint-disable no-empty */
/* ---- source file: GlideSelect/GlideSelect.tsx ---- */
'use client';

import React, { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RiArrowDownSLine, RiCheckLine } from './support/icons';
import { color } from '../../design/tokens';

export interface GlideSelectOption {
  value: string;
  label: ReactNode;
  tag?: string;
  /** FOJ: plain text for typeahead when `label` is not a string. */
  text?: string;
}

export interface GlideSelectProps {
  options?: (string | GlideSelectOption)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, option: GlideSelectOption) => void;
  placeholder?: string;
  showTags?: boolean;
  accentColor?: string;
  surfaceColor?: string;
  highlightColor?: string;
  textColor?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  menuWidth?: number;
  placement?: 'top' | 'bottom';
  align?: 'left' | 'right';
  popDuration?: number;
  glideDuration?: number;
  rememberPosition?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  /** FOJ: fixed trigger text (the field picker always reads "All 22 fields"); the list still checks `value`. */
  triggerLabel?: ReactNode;
  /** FOJ: extra attributes and handlers for the trigger button (data-*, title, the long press). */
  triggerProps?: React.ButtonHTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, string | boolean | undefined>;
  /** FOJ: told when the list opens and closes. */
  onOpenChange?: (open: boolean) => void;
  /** FOJ: classes for the list's box (a max height so a long list scrolls). */
  menuClassName?: string;
  /** FOJ: when given, the list opens and closes with it. */
  isOpen?: boolean;
  /** FOJ: classes added to the trigger button. */
  triggerClassName?: string;
}

type Phase = 'closed' | 'open' | 'closing';

const COARSE = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
const SIZES: Record<string, { chip: number; row: number; font: number }> = {
  sm: { chip: 32, row: 28, font: 12 },
  md: { chip: 38, row: 34, font: 13 },
  lg: { chip: 44, row: 40, font: 14 }
};
const GAP = 1;
const MENU_GAP = 6;
const DEFAULT_OPTIONS: (string | GlideSelectOption)[] = ['One', 'Two', 'Three'];
const STYLE = '@keyframes gs-swap{from{opacity:.6;filter:blur(2px)}}';

const norm = (o: string | GlideSelectOption): GlideSelectOption => (typeof o === 'string' ? { value: o, label: o } : o);
const textOf = (it: GlideSelectOption) => (typeof it.label === 'string' ? it.label : it.text ?? it.value);
const typeaheadIndex = (items: GlideSelectOption[], from: number, ch: string) => {
  const c = ch.toLowerCase();
  const n = items.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (textOf(items[i]).toLowerCase().startsWith(c)) return i;
  }
  return from;
};

const GlideSelect: React.FC<GlideSelectProps> = ({
  options = DEFAULT_OPTIONS,
  value,
  defaultValue,
  onChange,
  placeholder = 'Select…',
  showTags = true,
  accentColor = color.accent.ink,
  surfaceColor = color.surface.raised,
  highlightColor = color.surface.active,
  textColor = color.ink.primary,
  size = 'md',
  radius = 12,
  menuWidth = 176,
  placement = 'bottom',
  align = 'left',
  popDuration = 180,
  glideDuration = 220,
  rememberPosition = true,
  disabled = false,
  ariaLabel = 'Select',
  className = '',
  triggerLabel,
  triggerProps,
  onOpenChange,
  menuClassName = '',
  isOpen,
  triggerClassName = ''
}) => {
  const items = options.map(norm);
  const [inner, setInner] = useState(defaultValue ?? '');
  const current = value ?? inner;
  const selected = items.findIndex(it => it.value === current);
  const [phase, setPhase] = useState<Phase>('closed');
  const [active, setActive] = useState<number | null>(null);
  const [side, setSide] = useState<'top' | 'bottom'>(placement);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const instant = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrub = useRef<{ id: number; top: number } | null>(null);
  const id = useId();
  const sized = SIZES[size] ?? SIZES.md;
  // FOJ: rows are at least 44px tall on touch screens (tap targets); the glide follows the same row height.
  const S = COARSE && sized.row < 44 ? { ...sized, row: 44 } : sized;
  const step = S.row + GAP;
  const popOut = Math.round((popDuration * 2) / 3);
  // FOJ: a touch tap picks on click (the list scrolls under a finger instead of scrubbing).
  const touchTap = useRef(false);
  const onOpenRef = useRef(onOpenChange);
  useEffect(() => { onOpenRef.current = onOpenChange; });
  useEffect(() => { onOpenRef.current?.(phase === 'open'); }, [phase]);

  useLayoutEffect(() => {
    if (phase !== 'open') return;
    const el = menuRef.current;
    const root = rootRef.current;
    if (!el || !root) return;
    const r = root.getBoundingClientRect();
    const need = el.offsetHeight + MENU_GAP;
    setSide(
      placement === 'bottom' && r.bottom + need > window.innerHeight
        ? 'top'
        : placement === 'top' && r.top - need < 0
          ? 'bottom'
          : placement
    );
    el.style.transitionDuration = instant.current ? '0ms' : '';
    el.dataset.state = 'closed';
    void el.offsetHeight;
    el.dataset.state = 'open';
    const p = pillRef.current;
    if (p) {
      p.style.transition = 'none';
      p.style.transform = `translateY(${Math.max(0, selected) * step}px)`;
      p.style.opacity = '0';
      void p.offsetHeight;
      p.style.transition = '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useLayoutEffect(() => {
    const p = pillRef.current;
    if (!p || phase !== 'open') return;
    if (active === null) {
      p.style.opacity = '0';
      return;
    }
    const jump = instant.current || p.style.opacity !== '1';
    p.style.transitionDuration = jump ? '0ms, 150ms' : '';
    p.style.transform = `translateY(${active * step}px)`;
    p.style.opacity = '1';
    instant.current = false;
  }, [active, phase, step]);

  const open = (viaKey: boolean) => {
    if (disabled || !items.length) return;
    clearTimeout(closeTimer.current);
    instant.current = viaKey;
    setActive(selected >= 0 ? selected : viaKey ? 0 : null);
    setPhase('open');
  };
  const close = (mode: 'instant' | 'pop') => {
    setActive(null);
    clearTimeout(closeTimer.current);
    const el = menuRef.current;
    if (mode === 'instant' || !el) {
      setPhase('closed');
      return;
    }
    el.style.transitionDuration = '';
    el.dataset.state = 'closed';
    setPhase('closing');
    closeTimer.current = setTimeout(() => setPhase('closed'), popOut + 20);
  };
  const pick = (i: number, viaKey: boolean) => {
    const it = items[i];
    if (!it) {
      close('instant');
      return;
    }
    if (it.value !== current) {
      if (value === undefined) setInner(it.value);
      onChange?.(it.value, it);
      if (!viaKey && rootRef.current) rootRef.current.dataset.swap = '';
    }
    close(viaKey ? 'instant' : 'pop');
    triggerRef.current?.focus({ preventScroll: true });
  };

  const onTriggerKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const k = e.key;
    const n = items.length;
    const cur = active ?? Math.max(0, selected);
    if (phase !== 'open') {
      if (k === 'Enter' || k === ' ' || k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        open(true);
      }
      return;
    }
    const go = (i: number) => {
      e.preventDefault();
      instant.current = true;
      setActive(Math.min(n - 1, Math.max(0, i)));
    };
    if (k === 'ArrowDown' || k === 'ArrowUp') go(active === null ? cur : cur + (k === 'ArrowDown' ? 1 : -1));
    else if (k === 'Home' || k === 'End') go(k === 'Home' ? 0 : n - 1);
    else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      pick(cur, true);
    } else if (k === 'Escape' || k === 'Tab') {
      if (k === 'Escape') e.preventDefault();
      close('instant');
    } else if (k.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) go(typeaheadIndex(items, cur, k));
  };

  useEffect(() => {
    if (phase === 'closed') return undefined;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close('pop');
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (disabled && phase !== 'closed') close('instant');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  // FOJ: follow isOpen when the parent gives it.
  useEffect(() => {
    if (isOpen === undefined) return;
    if (isOpen && phase !== 'open') open(false);
    else if (!isOpen && phase === 'open') close('instant');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const rowAt = (y: number) => {
    const s = scrub.current;
    if (!s) return null;
    // FOJ: measured from the list's top now, so a scrolled list still maps rows right.
    const top = scrollList.current?.getBoundingClientRect().top ?? s.top;
    const i = Math.floor((y - top) / step);
    return i >= 0 && i < items.length ? i : null;
  };
  const scrollList = useRef<HTMLDivElement>(null);
  const onListDown = (e: React.PointerEvent<HTMLDivElement>) => {
    touchTap.current = e.pointerType === 'touch';
    if (touchTap.current) return;
    if (scrub.current || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    scrub.current = { id: e.pointerId, top: e.currentTarget.getBoundingClientRect().top };
    instant.current = true;
    setActive(rowAt(e.clientY));
  };
  const onListMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrub.current || scrub.current.id !== e.pointerId) return;
    const i = rowAt(e.clientY);
    if (i !== active) setActive(i);
  };
  const onListUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrub.current || scrub.current.id !== e.pointerId) return;
    const i = e.type === 'pointerup' ? rowAt(e.clientY) : null;
    scrub.current = null;
    if (i !== null) pick(i, false);
    else if (!rememberPosition) setActive(null);
  };
  const onListOver = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || scrub.current) return;
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-index]');
    if (!row) return;
    const i = Number(row.dataset.index);
    if (i !== active) setActive(i);
  };

  const origin = `${side === 'bottom' ? 'top' : 'bottom'} ${align}`;
  return (
    <div
      ref={rootRef}
      className={`group relative inline-block data-[disabled]:opacity-50 ${className}`}
      data-size={size}
      data-disabled={disabled ? '' : undefined}
      style={
        {
          '--gs-accent': accentColor,
          '--gs-surface': surfaceColor,
          '--gs-highlight': highlightColor,
          '--gs-text': textColor,
          '--gs-radius': `${radius}px`,
          '--gs-inner-radius': `${Math.max(3, radius - 4)}px`,
          '--gs-chip': `${S.chip}px`,
          '--gs-row': `${S.row}px`,
          '--gs-font': `${S.font}px`,
          '--gs-menu-w': `${menuWidth}px`,
          '--gs-pop': `${popDuration}ms`,
          '--gs-pop-out': `${popOut}ms`,
          '--gs-glide': `${glideDuration}ms`,
          '--gs-origin': origin
        } as CSSProperties
      }
      onAnimationEnd={e => {
        if (e.animationName === 'gs-swap' && rootRef.current) delete rootRef.current.dataset.swap;
      }}
    >
      <style>{STYLE}</style>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={phase === 'open'}
        aria-controls={`${id}-list`}
        aria-activedescendant={active !== null ? `${id}-${active}` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        {...triggerProps}
        className={`group/trigger relative m-0 inline-flex cursor-pointer touch-manipulation items-center gap-2 border-0 justify-between pr-3 pl-3.5 min-w-[min(148px,var(--gs-menu-w))] [box-shadow:inset_0_0_0_1px_light-dark(color-mix(in_srgb,var(--gs-text)_8%,transparent),transparent),inset_0_2px_1px_-1px_light-dark(#ffffff12,transparent),0_1px_2px_#00000014,0_3px_8px_#0000000a] focus-visible:outline-offset-[3px] focus-visible:[outline:1.5px_solid_color-mix(in_srgb,var(--gs-text)_45%,transparent)] leading-none font-medium outline-none select-none [-webkit-tap-highlight-color:transparent] [font-family:inherit] [height:var(--gs-chip)] [border-radius:var(--gs-radius)] [background:var(--gs-surface)] [color:var(--gs-text)] [font-size:var(--gs-font)] [transition:background-color_100ms_ease,scale_160ms_cubic-bezier(0.23,1,0.32,1)] disabled:cursor-default enabled:active:scale-[0.97] motion-reduce:enabled:active:scale-100 motion-reduce:[transition:background-color_100ms_ease] aria-expanded:[background:color-mix(in_srgb,var(--gs-highlight)_60%,var(--gs-surface))] [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:[background:color-mix(in_srgb,var(--gs-highlight)_60%,var(--gs-surface))] ${triggerClassName}`}
        onPointerDown={e => {
          triggerProps?.onPointerDown?.(e);
          if (e.defaultPrevented) return;
          if (e.button !== 0 || disabled) return;
          e.currentTarget.focus({ preventScroll: true });
          if (phase === 'open') close('pop');
          else open(false);
        }}
        onClick={e => {
          triggerProps?.onClick?.(e);
          if (e.defaultPrevented) return;
          if (e.detail !== 0) return;
          if (phase === 'open') close('instant');
          else open(true);
        }}
        onKeyDown={onTriggerKey}
      >
        <span
          className="data-[empty]:opacity-75 group-data-[swap]:animate-[gs-swap_160ms_ease] motion-reduce:group-data-[swap]:animate-none"
          key={current}
          data-empty={selected < 0 ? '' : undefined}
        >
          {triggerLabel ?? (selected >= 0 ? items[selected].label : placeholder)}
        </span>
        <span
          className="inline-flex [color:color-mix(in_srgb,var(--gs-text)_68%,transparent)] [transition:transform_200ms_cubic-bezier(0.23,1,0.32,1)] group-aria-expanded/trigger:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        >
          <RiArrowDownSLine size={15} />
        </span>
      </button>
      {phase !== 'closed' ? (
        <div
          ref={menuRef}
          className="absolute z-20 min-w-full overflow-hidden scale-95 p-1 opacity-0 [width:var(--gs-menu-w)] [border-radius:var(--gs-radius)] [background:var(--gs-surface)] [box-shadow:inset_0_0_0_1px_light-dark(color-mix(in_srgb,var(--gs-text)_8%,transparent),transparent),inset_0_2px_1px_-1px_light-dark(#ffffff12,transparent),0_2px_4px_#0000000f,0_8px_24px_-6px_#00000030] [transform-origin:var(--gs-origin)] [transition:opacity_var(--gs-pop)_cubic-bezier(0.23,1,0.32,1),scale_var(--gs-pop)_cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100! data-[state=open]:scale-100 data-[state=open]:opacity-100 data-[state=closed]:pointer-events-none data-[state=closed]:[transition-duration:var(--gs-pop-out)] data-[side=bottom]:top-[calc(100%+6px)] data-[side=top]:bottom-[calc(100%+6px)] data-[align=left]:left-0 data-[align=right]:right-0 motion-reduce:[transform:none]! motion-reduce:[transition:opacity_var(--gs-pop)_ease] motion-reduce:data-[state=closed]:[transition-duration:var(--gs-pop-out)]"
          data-state="open"
          data-side={side}
          data-align={align}
        >
          <div ref={scrollList} className={menuClassName}>
          <div
            id={`${id}-list`}
            role="listbox"
            aria-label={ariaLabel}
            className="group/list relative grid gap-px [@media(pointer:fine)]:touch-none"
            data-live={active !== null ? '' : undefined}
            onPointerOver={onListOver}
            onPointerLeave={() => {
              if (!scrub.current && !rememberPosition) setActive(null);
            }}
            onPointerDown={onListDown}
            onPointerMove={onListMove}
            onPointerUp={onListUp}
            onPointerCancel={onListUp}
            onLostPointerCapture={onListUp}
          >
            <span
              ref={pillRef}
              className="pointer-events-none absolute top-0 right-0 left-0 opacity-0 [height:var(--gs-row)] [border-radius:var(--gs-inner-radius)] [background:var(--gs-highlight)] [transition:transform_var(--gs-glide)_cubic-bezier(0.23,1,0.32,1),opacity_150ms_ease] motion-reduce:[transition:opacity_150ms_ease]"
              aria-hidden="true"
            />
            {items.map((it, i) => (
              <div
                key={it.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === selected}
                onClick={e => {
                  if (e.detail === 0) pick(i, true);
                  else if (touchTap.current) pick(i, false);
                }}
                data-index={i}
                className="relative z-[1] flex cursor-pointer items-center gap-2 pr-2 pl-2.5 select-none [-webkit-tap-highlight-color:transparent] [height:var(--gs-row)] [border-radius:var(--gs-inner-radius)] [color:var(--gs-text)] [font-size:var(--gs-font)] [transition:background-color_150ms_ease] aria-selected:[background:color-mix(in_srgb,var(--gs-highlight)_60%,transparent)] group-data-[live]/list:aria-selected:bg-transparent"
              >
                <span className="min-w-0 flex-1 truncate font-medium">{it.label}</span>
                {showTags && it.tag ? (
                  <span className="shrink-0 [background:color-mix(in_srgb,var(--gs-text)_6%,transparent)] rounded-[5px] px-[5px] py-[3px] leading-[1.2] [color:color-mix(in_srgb,var(--gs-text)_68%,transparent)] [font-size:calc(var(--gs-font)_-_2px)]">
                    {it.tag}
                  </span>
                ) : null}
                <span
                  className="inline-flex shrink-0 invisible [color:var(--gs-accent)] data-[on]:visible"
                  data-on={i === selected ? '' : undefined}
                  aria-hidden="true"
                >
                  <RiCheckLine size={15} />
                </span>
              </div>
            ))}
          </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default GlideSelect;
