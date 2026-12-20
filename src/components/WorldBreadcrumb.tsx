import React, { useLayoutEffect, useRef, useState } from 'react';
import type { Crumb, WorldLevel } from '../utils/worldLevel';
import { Breadcrumb as KitBreadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from './kit/Breadcrumb';
import { barRight, CHROME_BUTTON } from './worldBarFit';

/**
 * Where you are and the way back up: Back, then each level above this one as a
 * button and the current one as plain text. When the whole trail does not fit
 * (a long family name on a phone) it is Back and the current name. Whether it
 * fits is measured on an invisible copy, so the answer holds at any width.
 *
 * `fitWithin` is the box the trail may run to the right edge of. In the bar the
 * trail sits after the field picker in a row that is only as wide as what it
 * holds, so the trail's own width says nothing about the room: the room is from
 * where the trail starts to that box's right edge, or to the left edge of
 * anything marked `data-bar-obstacle` beside it (the legend reaches up there on
 * a short landscape phone). Without it, the trail's own width is the room.
 */
export const WorldBreadcrumb: React.FC<{
    crumbs: Crumb[];
    onGo: (level: WorldLevel) => void;
    onBack: () => void;
    fitWithin?: React.RefObject<HTMLElement | null>;
}> = ({ crumbs, onGo, onBack, fitWithin }) => {
    const navRef = useRef<HTMLElement>(null);
    const backRef = useRef<HTMLButtonElement>(null);
    const fullRef = useRef<HTMLSpanElement>(null);
    const [compact, setCompact] = useState(false);
    const trail = crumbs.map((c) => c.label).join('|');

    useLayoutEffect(() => {
        const nav = navRef.current;
        if (!nav) return;
        const measure = () => {
            const frame = fitWithin?.current;
            let width = nav.clientWidth;
            if (frame) {
                const row = nav.getBoundingClientRect();
                width = barRight(frame.getBoundingClientRect().right, row.left, row.top, row.bottom) - row.left;
            }
            const room = width - (backRef.current?.offsetWidth ?? 0) - 8;
            // No width at all means it is not laid out, which says nothing about the fit.
            setCompact(width > 0 && (fullRef.current?.offsetWidth ?? 0) > room);
        };
        measure();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        observer?.observe(nav);
        if (fitWithin?.current) observer?.observe(fitWithin.current);
        document.querySelectorAll('[data-bar-obstacle]').forEach((el) => observer?.observe(el));
        return () => observer?.disconnect();
    }, [trail, fitWithin]);

    const current = crumbs[crumbs.length - 1];
    return (
        <KitBreadcrumb ref={navRef} data-breadcrumb aria-label="Map level" className="relative pointer-events-auto flex items-center gap-2 min-w-0">
            <button
                ref={backRef}
                type="button"
                data-world-back
                onClick={onBack}
                className={`${CHROME_BUTTON} shrink-0 px-3 border-glass-edge text-ink hover:bg-surface-hover`}
            >
                ← Back
            </button>
            {/* Laid out like the trail below, padding and bold included, so its width is the trail's. */}
            <span ref={fullRef} aria-hidden="true" className="absolute invisible flex whitespace-nowrap text-xs">
                {crumbs.map((c, i) => (
                    <span key={c.key} className="flex">
                        {i > 0 && <span className="px-1">›</span>}
                        <span className={`px-2 ${c.current ? 'font-semibold' : 'font-medium'}`}>{c.label}</span>
                    </span>
                ))}
            </span>
            {compact ? (
                <BreadcrumbPage aria-current="location" className="min-h-0 px-1 text-xs font-semibold leading-tight text-accent-ink">{current.label}</BreadcrumbPage>
            ) : (
                <BreadcrumbList maxItems={Infinity} className="flex-nowrap gap-x-0 min-w-0 whitespace-nowrap text-xs">
                    {crumbs.map((c, i) => (
                        <BreadcrumbItem key={c.key} className="flex items-center">
                            {i > 0 && <BreadcrumbSeparator />}
                            {c.current ? (
                                <BreadcrumbPage aria-current="location" className="min-h-8 px-2 font-semibold text-accent-ink">{c.label}</BreadcrumbPage>
                            ) : (
                                <BreadcrumbLink
                                    className="px-2 [@media(pointer:coarse)]:min-h-11"
                                    render={(p) => (
                                        <button {...(p as unknown as React.ButtonHTMLAttributes<HTMLButtonElement>)} type="button" onClick={() => onGo(c.level)}>
                                            {c.label}
                                        </button>
                                    )}
                                />
                            )}
                        </BreadcrumbItem>
                    ))}
                </BreadcrumbList>
            )}
        </KitBreadcrumb>
    );
};


export default WorldBreadcrumb;
