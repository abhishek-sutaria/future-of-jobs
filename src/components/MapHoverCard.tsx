import type { ReactNode } from 'react';
import { LazyMotion, domAnimation } from 'motion/react';
import { WarmTooltipAt, type WarmTooltipSide } from './kit/WarmTooltip';

/**
 * The state map's hover card in React Bits' Warm Tooltip (kit, revamp Step 4).
 * Lazy (MapView loads it with the map), so motion stays out of the main bundle.
 * MapView decides when it shows (hover, a tap, Escape, a tap on the ocean) and
 * what it says; this only draws it beside the pointer, on the side with room
 * (above or below it on a phone, kept on screen), gliding from one state to the next.
 */
/** The card's width (w-60) plus its padding and gap. */
const ROOM = 290;

/** Right of the point, else left; on a screen too narrow for either (a phone), above or below it, kept on screen. */
function sideFor(x: number, y: number): WarmTooltipSide {
    if (typeof window === 'undefined') return 'right';
    if (x + ROOM <= window.innerWidth) return 'right';
    if (x - ROOM >= 0) return 'left';
    return y > window.innerHeight / 2 ? 'top' : 'bottom';
}

export default function MapHoverCard({ open, x, y, itemKey, children }: { open: boolean; x: number; y: number; itemKey: string; children: ReactNode }) {
    const side = sideFor(x, y);
    return (
        <LazyMotion features={domAnimation}>
            <WarmTooltipAt open={open} x={x} y={y} itemKey={itemKey} content={children} side={side} />
        </LazyMotion>
    );
}
