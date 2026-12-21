import React from 'react';
import { useStore } from '../store';
import { useIsShort } from '../hooks/useIsMobile';
import { Z } from '../config/layers';
import { YEAR_MIN, YEAR_MAX } from '../config/constants';
import { Scrub } from './kit/TimeScrubber';
import Counter from './kit/Counter';

/** The ruler runs in tenths of a year: the old range input's 0.1 step, on whole units. */
const TENTHS = 10;

const CAPTION = 'Peak height = Employment count/projection from the U.S. Bureau of Labor Statistics (BLS)';

export const YearSlider: React.FC = () => {
    const year = useStore((state) => state.year);
    const setYear = useStore((state) => state.setYear);
    // A short screen (a phone on its side): one slim row, with the caption read
    // as a tooltip and by screen readers, so the map keeps the height.
    const short = useIsShort();

    return (
        // Horizontal placement is width-dependent, in three bands:
        //  • below md  — a full-width row of its own, just above the Legend, which is a
        //    full-width strip under it there (its height is --legend-strip-h, set by Legend).
        //  • md–1200px — reserve room on the right so the slider clears the Legend
        //    (220px wide + 24px margin), and on the left so it clears the
        //    Sources | Status pill (UI.tsx, md+ only, left-8, ~170px wide).
        //  • ≥1200px   — enough room for the card (max-w-2xl, 672px) to be truly
        //    centred on the viewport and still clear both, so no reservation.
        //  • a short screen — the Sources pill is in the More sheet and the legend
        //    is a small Key button, so only that button's room is kept on the right.
        <div className="absolute left-[var(--safe-left)] right-[var(--safe-right)] bottom-[calc(1.5rem+var(--safe-bottom))] max-md:bottom-[calc(1.25rem+var(--safe-bottom)+var(--legend-strip-h,62px))] [@media(max-height:480px)]:!bottom-[calc(0.5rem+var(--safe-bottom))] flex justify-center px-4 md:pr-[192px] md:max-[1199px]:pr-[264px] md:max-[1199px]:pl-[224px] [@media(max-height:480px)]:!pl-4 [@media(max-height:480px)]:!pr-[88px] pointer-events-none" style={{ zIndex: Z.timeBar }}>
            {/* 688px from 1280px up: with Inter loaded, the label and caption need a few px more than 672 to stay one line. */}
            <div className="w-full max-w-2xl min-[1280px]:max-w-[688px] pointer-events-auto">
            <div data-tour="tour-slider" title={short ? `Number of Jobs: ${CAPTION}` : undefined} className="[@media(max-height:480px)]:flex [@media(max-height:480px)]:items-center [@media(max-height:480px)]:gap-x-3 bg-glass-fill backdrop-blur-xl border border-glass-edge-accent rounded-2xl px-4 py-3 md:px-5 md:py-2.5 [@media(max-height:480px)]:!py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_30px_-12px_rgba(0,0,0,0.6)] overflow-hidden tall:relative tall:flex tall:flex-wrap tall:items-center tall:gap-x-3 tall:gap-y-1.5">
                {/* A tall desktop window: the label and caption run on as one short paragraph, the
                    year at its right, then one row with the range between its two ends: under
                    half the height of the old stacked card, so the map can reach further down. */}
                <div className="mb-2 [@media(max-height:480px)]:sr-only min-w-0 tall:mb-0 tall:basis-full tall:pr-14 tall:leading-snug">
                    <p className="text-[11px] text-ink-muted uppercase tracking-widest font-semibold tall:inline tall:mr-1 tall:tracking-wide">
                        Number of Jobs
                    </p>
                    <p className="text-[11px] text-ink-muted leading-snug break-words tall:inline">
                        {CAPTION}
                    </p>
                </div>

                {/* The ruler shows 2025 to 2035 itself; on a short screen, where it has no labels, the two ends stand beside it. */}
                <div className="flex justify-center items-center mb-2 tall:mb-0 tall:contents [@media(max-height:480px)]:!contents text-sm font-medium tracking-widest gap-2 min-w-0">
                    <span className="hidden [@media(max-height:480px)]:inline text-ink-muted text-xs [@media(max-height:480px)]:order-1">{YEAR_MIN}</span>
                    <span className="text-accent-ink text-lg font-bold tabular-nums shrink-0 min-w-0 text-center tall:absolute tall:right-5 tall:top-2.5 tall:leading-none [@media(max-height:480px)]:order-4 [@media(max-height:480px)]:!text-sm [@media(max-height:480px)]:leading-none" aria-live="polite">
                        <Counter value={Math.round(year)} format={{ useGrouping: false }} fontSize="1em" fontWeight={700} duration={0.45} />
                    </span>
                    <span className="hidden [@media(max-height:480px)]:inline text-ink-muted text-xs [@media(max-height:480px)]:order-3">{YEAR_MAX}</span>
                </div>

                <div className="relative tall:order-2 tall:flex-1 tall:min-w-0 [@media(max-height:480px)]:order-2 [@media(max-height:480px)]:flex-1 [@media(max-height:480px)]:min-w-0">
                    <Scrub
                        value={year * TENTHS}
                        onChange={(u) => setYear(Math.round(u) / TENTHS)}
                        min={YEAR_MIN * TENTHS}
                        max={YEAR_MAX * TENTHS}
                        step={1}
                        fit
                        tickEvery={1}
                        majorEvery={TENTHS}
                        formatTick={(u) => String(u / TENTHS)}
                        ariaLabel={`Year selector, currently ${year.toFixed(0)}`}
                        ariaValueText={(u) => String(Math.round(u / TENTHS))}
                        className="year-scrub"
                    />
                </div>
            </div>
            </div>
        </div>
    );
};
