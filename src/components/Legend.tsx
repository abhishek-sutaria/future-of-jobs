import React, { useEffect, useRef, useState } from 'react';
import { useIsMobile, useIsShort } from '../hooks/useIsMobile';
import { Z } from '../config/layers';
import { SCORE_COUNTS, UNSCORED_LABEL } from '../utils/blsScores';

/** The exposure ramp, left (lower) to right (higher), from the same tokens the map's colours use. */
const RAMP = 'linear-gradient(to right, var(--color-exposure-low), var(--color-exposure-mid), var(--color-exposure-high))';

const n = (v: number) => v.toLocaleString('en-US');

/** "783 of 830 scored · ranked in thirds": counted from the data, never typed in. */
export const LEGEND_COVERAGE = `${n(SCORE_COUNTS.scored)} of ${n(SCORE_COUNTS.total)} scored · ranked in thirds`;

/**
 * Publishes an element's height as a CSS variable on <html> while it is mounted, so
 * the year slider can stand clear of it (YearSlider reads --legend-h on a tablet and
 * --legend-strip-h on a phone).
 */
function usePublishedHeight(ref: React.RefObject<HTMLElement | null>, name: string) {
    useEffect(() => {
        const el = ref.current;
        const root = document.documentElement;
        if (!el) return;
        const publish = () => root.style.setProperty(name, `${Math.ceil(el.getBoundingClientRect().height)}px`);
        publish();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
        observer?.observe(el);
        return () => {
            observer?.disconnect();
            root.style.removeProperty(name);
        };
    }, [ref, name]);
}

/**
 * The key itself, the same on every screen (iteration 2): one colour bar, its three
 * levels under it, then the coverage and the slate dot for jobs with no score. Every
 * line starts on the bar's left edge; text is 12px. The band colours are the tokens
 * the peaks use (RISK_BAND_COLORS in config/theme holds the same values).
 */
const LegendBody: React.FC = () => (
    <>
        <div aria-hidden="true" className="h-1.5 w-full rounded-full" style={{ backgroundImage: RAMP }} />
        <div className="flex justify-between gap-3 text-xs font-medium leading-4">
            <span className="text-exposure-low">Human-Centric</span>
            <span className="text-exposure-mid">Hybrid</span>
            <span className="text-exposure-high">High AI Exposure</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs leading-4 text-ink-muted">
            <span data-testid="legend-coverage">{LEGEND_COVERAGE}</span>
            <span className="flex items-center gap-1.5" data-testid="legend-unscored">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-exposure-unscored" />
                {UNSCORED_LABEL.title}
            </span>
        </div>
    </>
);

const CARD = 'flex flex-col gap-1.5 select-none px-3 py-2.5 rounded-2xl border border-glass-edge-accent bg-glass-fill backdrop-blur-xl shadow-glass';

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

    if (strip) return <LegendStrip />;
    if (!short) return <LegendCard />;
    return (
        <div ref={root}>
            {open && <LegendCard short />}
            <button
                type="button"
                data-testid="legend-toggle"
                aria-expanded={open}
                aria-label="AI Exposure key"
                title="AI Exposure key"
                onClick={() => setOpen((v) => !v)}
                className="absolute bottom-[calc(0.5rem+var(--safe-bottom))] right-[calc(0.5rem+var(--safe-right))] flex items-center gap-2 h-11 px-3 rounded-xl border border-glass-edge-accent bg-glass-fill backdrop-blur-xl text-xs font-medium text-ink-secondary hover:text-ink transition-colors motion-reduce:transition-none pointer-events-auto"
                style={{ zIndex: Z.base }}
            >
                <span aria-hidden="true" className="h-1.5 w-5 rounded-full" style={{ backgroundImage: RAMP }} />
                Key
            </button>
        </div>
    );
};

/**
 * Bottom right beside the year slider: 276px wide (its three levels on one line),
 * 340px from 1440px, where the coverage and "Not scored" share a line, so the card
 * stays under the map's near edge at 1470x801. It publishes its height (--legend-h)
 * for a tablet, where the slider takes the row above it.
 */
const LegendCard: React.FC<{ short?: boolean }> = ({ short = false }) => {
    const ref = useRef<HTMLDivElement>(null);
    usePublishedHeight(ref, '--legend-h');
    return (
        <div
            ref={ref}
            className={`absolute ${short
                ? 'bottom-[calc(3.5rem+var(--safe-bottom))] right-[calc(0.5rem+var(--safe-right))] pointer-events-auto'
                : 'bottom-[calc(1.5rem+var(--safe-bottom))] right-[calc(1.5rem+var(--safe-right))] pointer-events-none'} ${CARD} w-[276px] min-[1440px]:w-[340px]`}
            style={{ zIndex: Z.base }}
            role="complementary"
            data-legend
            aria-label="AI Exposure legend"
            // On a short landscape phone it reaches up beside the fields bar,
            // whose breadcrumb stops short of it.
            data-bar-obstacle
        >
            <LegendBody />
        </div>
    );
};

/**
 * The same key on a phone held upright, as a full-width strip. Its height is
 * published as --legend-strip-h for the year slider, which sits right above it.
 */
const LegendStrip: React.FC = () => {
    const ref = useRef<HTMLDivElement>(null);
    usePublishedHeight(ref, '--legend-strip-h');
    return (
        <div
            ref={ref}
            className={`absolute left-[calc(1rem+var(--safe-left))] right-[calc(1rem+var(--safe-right))] bottom-[calc(0.75rem+var(--safe-bottom))] pointer-events-none ${CARD}`}
            style={{ zIndex: Z.base }}
            role="complementary"
            data-legend
            aria-label="AI Exposure legend"
        >
            <LegendBody />
        </div>
    );
};
