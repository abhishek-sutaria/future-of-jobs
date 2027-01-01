import type { ReactNode } from 'react';
import { LazyMotion, domAnimation } from 'motion/react';
import { WarmTooltipAt } from '../kit/WarmTooltip';

/**
 * Defend / Build on a touch screen (Iteration 2, Step 4, owner's decision): a
 * first tap shows the words the desktop tooltip shows, in React Bits' Warm
 * Tooltip (kit), above the button; the next tap on it opens the window. Lazy,
 * as MapHoverCard is, so motion stays out of the main bundle.
 */
export default function TaskActionTip({ open, x, y, itemKey, children }: { open: boolean; x: number; y: number; itemKey: string; children: ReactNode }) {
    return (
        <LazyMotion features={domAnimation}>
            <WarmTooltipAt open={open} x={x} y={y} itemKey={itemKey} content={children} side="top" size="sm" />
        </LazyMotion>
    );
}
