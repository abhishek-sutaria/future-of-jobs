import React, { useId } from 'react';
import { useStore } from '../store';
import { useIsCompact, useIsShort } from '../hooks/useIsMobile';
import { Z } from '../config/layers';
import { YEAR_MIN, YEAR_MAX } from '../config/constants';
import { Scrub } from './kit/TimeScrubber';
import Counter from './kit/Counter';

/** The ruler runs in tenths of a year, so the peaks change smoothly under the hand; it settles on whole years (step). */
const TENTHS = 10;

/**
 * The year for a place on the ruler: the nearest tenth, but not up to a half before the mark is there.
 * At 2029.47 the nearest is 2029.5 and the number would say 2030, while the mark settles on 2029.
 */
const yearAt = (u: number) => {
    const tenth = Math.round(u);
    return (tenth > u && tenth % TENTHS === TENTHS / 2 ? tenth - 1 : tenth) / TENTHS;
};

/** The slider's one line (iteration 2, B9): what peak height is, and its source. */
const CAPTION = 'Peak height = number of jobs (BLS)';

export const YearSlider: React.FC = () => {
    const year = useStore((state) => state.year);
    const setYear = useStore((state) => state.setYear);
    // A short screen (a phone on its side): the ruler has no labels, so its two ends stand beside it.
    const short = useIsShort();
    // Phone chrome: the card is the ruler and the year only; the caption is its
    // tooltip and what screen readers hear, so the map keeps the height.
    const compact = useIsCompact();
    const captionId = useId();

    return (
        // Centred on the viewport at every width (iteration 2): the side padding is the
        // same on both sides, wide enough to clear the Sources | Status pill on the left
        // and the legend on the right (276px + 24px + 12px from 1024px, 340px from 1440px);
        // a tablet (768 to 1023px) has no room for both on one row, so the slider takes the
        // row above the legend (--legend-h, set by Legend); a phone gives the slider a
        // full-width row above the legend strip (--legend-strip-h); a short screen keeps
        // the legend's Key button clear on both sides.
        <div className="absolute left-[var(--safe-left)] right-[var(--safe-right)] bottom-[calc(1.5rem+var(--safe-bottom))] max-md:bottom-[calc(1rem+var(--safe-bottom)+var(--legend-strip-h,62px))] md:max-lg:bottom-[calc(2.25rem+var(--safe-bottom)+var(--legend-h,92px))] [@media(max-height:480px)]:!bottom-[calc(0.5rem+var(--safe-bottom))] flex justify-center px-4 md:px-6 lg:px-[312px] min-[1440px]:px-[376px] [@media(max-height:480px)]:!px-[88px] pointer-events-none" style={{ zIndex: Z.timeBar }}>
            {/* data-tour="tour-slider" is the whole of it, caption included: the tour's spotlight and
                everything that keeps clear of the slider (3D framing, labels, paths) read this box. */}
            <div
                data-tour="tour-slider"
                data-year-slider
                title={compact ? CAPTION : undefined}
                className="w-full max-w-2xl min-[1280px]:max-w-[688px] flex flex-col items-center gap-1.5"
            >
                {/* The caption, out of the card: one line above it on a desktop. */}
                <p id={captionId} className={compact ? 'sr-only' : 'max-w-full px-2 text-center text-xs leading-snug text-ink-muted [text-shadow:0_1px_8px_color-mix(in_srgb,var(--color-ground)_90%,transparent)]'}>
                    {CAPTION}
                </p>
                <div
                    data-year-card
                    aria-describedby={captionId}
                    className="pointer-events-auto w-full flex items-center gap-3 bg-glass-fill backdrop-blur-xl border border-glass-edge-accent rounded-2xl pl-4 pr-5 py-1 [@media(max-height:480px)]:!py-1.5 shadow-glass overflow-hidden"
                >
                    {short && <span className="text-ink-muted text-xs tabular-nums">{YEAR_MIN}</span>}
                    <div className="relative flex-1 min-w-0">
                        <Scrub
                            value={year * TENTHS}
                            onChange={(u) => setYear(yearAt(u))}
                            min={YEAR_MIN * TENTHS}
                            max={YEAR_MAX * TENTHS}
                            step={TENTHS}
                            fit
                            tickEvery={TENTHS}
                            majorEvery={TENTHS}
                            formatTick={(u) => String(u / TENTHS)}
                            ariaLabel={`Timeline Slider, currently ${year.toFixed(0)}`}
                            ariaValueText={(u) => String(Math.round(u / TENTHS))}
                            className="year-scrub"
                        />
                    </div>
                    {short && <span className="text-ink-muted text-xs tabular-nums">{YEAR_MAX}</span>}
                    <span className="shrink-0 text-accent-ink text-lg [@media(max-height:480px)]:!text-sm font-bold tabular-nums leading-none tracking-wide" aria-live="polite">
                        <Counter value={Math.round(year)} format={{ useGrouping: false }} fontSize="1em" fontWeight={700} duration={0.45} />
                    </span>
                </div>
            </div>
        </div>
    );
};
