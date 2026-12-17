import React from 'react';
import { useStore } from '../store';
import { useIsShort } from '../hooks/useIsMobile';
import { Z } from '../config/layers';
import { YEAR_MIN, YEAR_MAX, YEAR_RANGE } from '../config/constants';

const CAPTION = 'Peak height = Employment count/projection from the U.S. Bureau of Labor Statistics (BLS)';

export const YearSlider: React.FC = () => {
    const year = useStore((state) => state.year);
    const setYear = useStore((state) => state.setYear);
    const progress = ((year - YEAR_MIN) / YEAR_RANGE) * 100;
    // A short screen (a phone on its side): one slim row, with the caption read
    // as a tooltip and by screen readers, so the map keeps the height.
    const short = useIsShort();

    return (
        // Horizontal placement is width-dependent, in three bands:
        //  • below md  — reserve room on the right for the Legend (160px + 24px margin).
        //  • md–1200px — reserve room on the right so the slider clears the Legend
        //    (210px wide + 24px margin), and on the left so it clears the
        //    Sources | Status pill (UI.tsx, md+ only, left-8, ~170px wide).
        //  • ≥1200px   — enough room for the card (max-w-2xl, 672px) to be truly
        //    centred on the viewport and still clear both, so no reservation.
        //  • a short screen — the Sources pill is in the More sheet and the legend
        //    is a small Key button, so only that button's room is kept on the right.
        <div className="absolute left-[var(--safe-left)] right-[var(--safe-right)] bottom-[calc(1.5rem+var(--safe-bottom))] [@media(max-height:480px)]:!bottom-[calc(0.5rem+var(--safe-bottom))] flex justify-center px-4 pr-[192px] md:max-[1199px]:pr-[264px] md:max-[1199px]:pl-[224px] [@media(max-height:480px)]:!pl-4 [@media(max-height:480px)]:!pr-[88px] pointer-events-none" style={{ zIndex: Z.timeBar }}>
            <div className="w-full max-w-2xl pointer-events-auto">
            <div data-tour="tour-slider" title={short ? `Number of Jobs: ${CAPTION}` : undefined} className="[@media(max-height:480px)]:flex [@media(max-height:480px)]:items-center [@media(max-height:480px)]:gap-x-3 bg-gray-900/60 backdrop-blur-xl border border-cyan-400/25 rounded-2xl px-4 py-3 md:px-5 md:py-2.5 [@media(max-height:480px)]:!py-1.5 shadow-lg shadow-cyan-500/5 overflow-hidden tall:relative tall:flex tall:flex-wrap tall:items-center tall:gap-x-3 tall:gap-y-1.5">
                {/* A tall desktop window: the label and caption run on as one short paragraph, the
                    year at its right, then one row with the range between its two ends: under
                    half the height of the old stacked card, so the map can reach further down. */}
                <div className="mb-2 [@media(max-height:480px)]:sr-only min-w-0 tall:mb-0 tall:basis-full tall:pr-14 tall:leading-snug">
                    <p className="text-[11px] text-gray-400 uppercase tracking-widest font-semibold tall:inline tall:mr-1.5 tall:tracking-wider">
                        Number of Jobs
                    </p>
                    <p className="text-[11px] text-gray-400 leading-snug break-words tall:inline">
                        {CAPTION}
                    </p>
                </div>

                <div className="flex justify-between items-center mb-2 tall:mb-0 tall:contents [@media(max-height:480px)]:!contents text-sm font-medium tracking-widest gap-2 min-w-0">
                    <span className="text-gray-400 text-xs tall:order-1 [@media(max-height:480px)]:order-1">{YEAR_MIN}</span>
                    <span className="text-cyan-400 text-lg font-bold tabular-nums shrink-0 min-w-0 text-center tall:absolute tall:right-5 tall:top-2.5 tall:leading-none [@media(max-height:480px)]:order-4 [@media(max-height:480px)]:!text-sm [@media(max-height:480px)]:leading-none" aria-live="polite">
                        {year.toFixed(0)}
                    </span>
                    <span className="text-gray-400 text-xs tall:order-3 [@media(max-height:480px)]:order-3">{YEAR_MAX}</span>
                </div>

                <div className="relative tall:order-2 tall:flex-1 tall:min-w-0 [@media(max-height:480px)]:order-2 [@media(max-height:480px)]:flex-1 [@media(max-height:480px)]:min-w-0">
                    <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-1.5 bg-white/[0.06] rounded-full pointer-events-none">
                        <div
                            className="h-full bg-cyan-500/80 rounded-full transition-[width] duration-75"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <input
                        type="range"
                        min={YEAR_MIN}
                        max={YEAR_MAX}
                        step="0.1"
                        value={year}
                        onChange={(e) => {
                            const nextYear = parseFloat(e.target.value);
                            setYear(nextYear);
                        }}
                        aria-label={`Year selector, currently ${year.toFixed(0)}`}
                        aria-valuemin={YEAR_MIN}
                        aria-valuemax={YEAR_MAX}
                        aria-valuenow={Math.round(year)}
                        className="relative w-full h-5 appearance-none bg-transparent cursor-pointer z-10 slider-input [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:-my-3"
                    />
                </div>
            </div>
            </div>
        </div>
    );
};
