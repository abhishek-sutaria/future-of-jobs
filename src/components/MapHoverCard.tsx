import type { ReactNode } from 'react';
import { LazyMotion, domAnimation } from 'motion/react';
import { WarmTooltipAt } from './kit/WarmTooltip';

/**
 * The state map's hover card in React Bits' Warm Tooltip (kit, revamp Step 4).
 * Lazy (MapView loads it with the map), so motion stays out of the main bundle.
 * MapView decides when it shows (hover, a tap, Escape, a tap on the ocean) and
 * what it says; this only draws it beside the pointer, on the side with room,
 * gliding from one state to the next.
 */
export default function MapHoverCard({ open, x, y, itemKey, children }: { open: boolean; x: number; y: number; itemKey: string; children: ReactNode }) {
    const side = typeof window !== 'undefined' && x > window.innerWidth - 300 ? 'left' : 'right';
    return (
        <LazyMotion features={domAnimation}>
            <WarmTooltipAt open={open} x={x} y={y} itemKey={itemKey} content={children} side={side} />
        </LazyMotion>
    );
}
