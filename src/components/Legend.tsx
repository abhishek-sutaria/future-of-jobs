import React, { useEffect, useRef, useState } from 'react';
import { useIsMobile, useIsShort } from '../hooks/useIsMobile';
import { Z } from '../config/layers';
import { RISK_BAND_COLORS, RISK_UNSCORED_HEX } from '../config/theme';
import { SCORE_COUNTS, UNSCORED_LABEL } from '../utils/blsScores';

// Now visible on all viewports. The year slider width is scaled on mobile
// to leave room for the legend. Padding/radius match YearSlider's card so
// the two bottom bars share a height when only the title + three colour
// levels are shown.
export const Legend: React.FC = () => {
    // A short screen (a phone on its side) has no room for the card beside the
    // slider: it is a small "Key" button, and the card opens above it on a tap.
    const short = useIsShort();
    // A phone held upright: a full-width strip under the year slider, which takes the
    // full-width row above it (YearSlider reads the strip's height, --legend-strip-h).
    const strip = useIsMobile() && !short;
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!short || !open) return;
        const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
        document.addEventListener('pointerdown', onDown);
        window.addEventListener('keydown', onKey, true);
        return () => { document.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey, true); };
    }, [short, open]);

    const card = (
        <div
            className={`absolute ${short
                ? 'bottom-[calc(3.5rem+var(--safe-bottom))] right-[calc(0.5rem+var(--safe-right))] pointer-events-auto'
                : 'bottom-[calc(1.5rem+var(--safe-bottom))] right-[calc(1.5rem+var(--safe-right))] pointer-events-none'} flex flex-col justify-center gap-2 select-none px-3 py-2 md:px-5 md:py-4 rounded-2xl border border-glass-edge-accent bg-glass-fill backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] max-w-[160px] md:max-w-[210px]`}
            style={{ zIndex: Z.base }}
            role="complementary"
            data-legend
            aria-label="AI Exposure legend"
            // On a short landscape phone it reaches up beside the fields bar,
            // whose breadcrumb stops short of it.
            data-bar-obstacle
        >
            <h3 className="text-[11px] md:text-[11px] uppercase text-ink-muted font-semibold tracking-wider text-right">
                AI Exposure
            </h3>

            {/* Label colours are pulled from the same constants the map dots use, so the
                legend keys both the discrete dots and the continuous terrain ramp. */}
            <div className="flex flex-row items-center gap-2 md:gap-3">
                {/* h-[77px] sized so the card matches YearSlider's measured outer height
                    (title + subtitle + year row + range) at md+ padding. */}
                <div className="flex flex-col justify-between h-[60px] md:h-[77px] text-[11px] md:text-[11px] font-medium text-right py-0.5">
                    <span style={{ color: RISK_BAND_COLORS.safe }}>Safe / Human-Centric</span>
                    <span style={{ color: RISK_BAND_COLORS.hybrid }}>Hybrid / Augmented</span>
                    <span style={{ color: RISK_BAND_COLORS.high }}>High AI Exposure</span>
                </div>

                <div
                    className="h-[60px] md:h-[77px] w-1.5 rounded-full"
                    style={{
                        backgroundImage: `linear-gradient(to bottom, ${RISK_BAND_COLORS.safe}, ${RISK_BAND_COLORS.hybrid}, ${RISK_BAND_COLORS.high})`,
                    }}
                />
            </div>

            {/* Which roles carry a score, then every occupation without one: no
                score, so no risk colour. The slate matches RISK_UNSCORED_RGB on the peaks. */}
            <p className="text-[11px] md:text-[11px] text-right text-ink-muted leading-tight" data-testid="legend-coverage">
                Scored: {SCORE_COUNTS.scored.toLocaleString('en-US')} of {SCORE_COUNTS.total.toLocaleString('en-US')} jobs
                <span className="max-md:hidden [@media(max-height:480px)]:hidden" data-testid="legend-scale"> · colours rank all {SCORE_COUNTS.ranked.toLocaleString('en-US')} scored jobs, a third each</span>
            </p>
            <div className="flex flex-row items-center justify-end gap-2 md:gap-3 border-t border-glass-edge pt-1.5">
                <span className="text-[11px] md:text-[11px] font-medium text-right text-ink-muted leading-tight">
                    {UNSCORED_LABEL.title}<span className="max-md:hidden [@media(max-height:480px)]:hidden"> · {UNSCORED_LABEL.detail}</span>
                </span>
                <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full shrink-0" style={{ backgroundColor: RISK_UNSCORED_HEX }} />
            </div>
        </div>
    );

    if (strip) return <LegendStrip />;
    if (!short) return card;
    return (
        <div ref={root}>
            {open && card}
            <button
                type="button"
                data-testid="legend-toggle"
                aria-expanded={open}
                aria-label="AI Exposure key"
                title="AI Exposure key"
                onClick={() => setOpen((v) => !v)}
                className="absolute bottom-[calc(0.5rem+var(--safe-bottom))] right-[calc(0.5rem+var(--safe-right))] flex items-center gap-2 h-11 px-3 rounded-xl border border-glass-edge-accent bg-glass-fill backdrop-blur-xl text-[11px] font-semibold uppercase tracking-wider text-ink-secondary hover:text-ink transition-colors motion-reduce:transition-none pointer-events-auto"
                style={{ zIndex: Z.base }}
            >
                <span
                    aria-hidden="true"
                    className="w-1.5 h-5 rounded-full"
                    style={{ backgroundImage: `linear-gradient(to bottom, ${RISK_BAND_COLORS.safe}, ${RISK_BAND_COLORS.hybrid}, ${RISK_BAND_COLORS.high})` }}
                />
                Key
            </button>
        </div>
    );
};

/**
 * The same key in one strip, on a phone held upright: the title and the coverage
 * line, the colour ramp left to right, then its three levels under it. Its height
 * is published as --legend-strip-h for the year slider, which sits right above it.
 */
const LegendStrip: React.FC = () => {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current;
        const root = document.documentElement;
        if (!el) return;
        const publish = () => root.style.setProperty('--legend-strip-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
        publish();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
        observer?.observe(el);
        return () => {
            observer?.disconnect();
            root.style.removeProperty('--legend-strip-h');
        };
    }, []);
    return (
        <div
            ref={ref}
            className="absolute left-[calc(1rem+var(--safe-left))] right-[calc(1rem+var(--safe-right))] bottom-[calc(0.75rem+var(--safe-bottom))] flex flex-col gap-1.5 select-none px-3 py-2 rounded-2xl border border-glass-edge-accent bg-glass-fill backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] pointer-events-none"
            style={{ zIndex: Z.base }}
            role="complementary"
            data-legend
            aria-label="AI Exposure legend"
        >
            <div className="flex items-center justify-between gap-x-3 gap-y-0.5 flex-wrap text-[11px] leading-tight">
                <div className="flex items-baseline gap-x-2 flex-wrap">
                    <h3 className="text-[11px] uppercase text-ink-muted font-semibold tracking-wider">AI Exposure</h3>
                    <span className="text-ink-muted" data-testid="legend-coverage">
                        Scored: {SCORE_COUNTS.scored.toLocaleString('en-US')} of {SCORE_COUNTS.total.toLocaleString('en-US')} jobs
                    </span>
                </div>
                <span className="flex items-center gap-1.5 font-medium text-ink-muted">
                    {UNSCORED_LABEL.title}
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: RISK_UNSCORED_HEX }} />
                </span>
            </div>
            <div
                className="h-1.5 w-full rounded-full"
                style={{ backgroundImage: `linear-gradient(to right, ${RISK_BAND_COLORS.safe}, ${RISK_BAND_COLORS.hybrid}, ${RISK_BAND_COLORS.high})` }}
            />
            <div className="flex justify-between gap-2 text-[11px] font-medium leading-tight">
                <span style={{ color: RISK_BAND_COLORS.safe }}>Safe / Human-Centric</span>
                <span style={{ color: RISK_BAND_COLORS.hybrid }} className="text-center">Hybrid / Augmented</span>
                <span style={{ color: RISK_BAND_COLORS.high }} className="text-right">High AI Exposure</span>
            </div>
        </div>
    );
};
