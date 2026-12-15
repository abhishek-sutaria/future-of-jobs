/**
 * Paths mode's bar and card (docs/plans/map-paths.md). Loaded lazily through
 * PathsHosts, so careerPaths and careerPathsView stay out of the main bundle.
 * No Claude call: only "Open job" can lead to one, through the role panel.
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import { useWorldStore } from '../../worldStore';
import { Z } from '../../config/layers';
import { useIsMobile } from '../../hooks/useIsMobile';
import { PATH_COLORS, PATH_GROUP_LABEL, PATHS_TEXT, TOP_COUNT, type PathsSelection, type PathsTarget, type StepGroup } from '../../utils/mapPaths';
import { aiExposureFor, JOB_ZONE_NAMES } from '../../utils/careerPaths';
import { aiView, payView, titleOf } from '../../utils/careerPathsView';
import { roleScaleFor } from '../../utils/allRoleScale';
import { getRoleEntries } from '../../utils/roles';
import { pathsScreen } from '../world/pathsScreen';
import { IconX } from '../ui/Icons';

/** The card's hop button. Here, not in PATHS_TEXT: see audit T72. */
export const PATHS_FROM_HERE = 'Paths from here';

const STEPS: readonly StepGroup[] = ['up', 'same', 'down'];
/** How long an unpinned card outlives the pointer, so the pointer can reach it. */
export const CARD_LINGER_MS = 250;
const CARD_WIDTH = 280;
const EDGE = 8;

const BUTTON = 'inline-flex items-center justify-center gap-1.5 px-3 min-h-8 [@media(pointer:coarse)]:min-h-[44px] rounded-lg border text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300';
const PLAIN = `${BUTTON} border-white/[0.12] bg-white/[0.04] text-gray-100 hover:bg-white/[0.1]`;

const Dot: React.FC<{ color: string }> = ({ color }) => (
    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
);

export const PathsBar: React.FC = () => {
    const from = useWorldStore((s) => s.pathsFrom);
    const trail = useWorldStore((s) => s.pathsTrail);
    const status = useWorldStore((s) => s.pathsStatus);
    const selection = useWorldStore((s) => s.pathsSelection);
    const filters = useWorldStore((s) => s.pathsFilters);
    const showAll = useWorldStore((s) => s.pathsShowAll);
    const jobs = useStore((s) => s.jobs);
    if (!from) return null;

    const world = useWorldStore.getState();
    // While the links load there is no selection yet: the origin's own title.
    const key = trail[trail.length - 1]?.key;
    const title = selection?.originTitle ?? getRoleEntries(jobs).find((e) => e.key === key)?.title ?? titleOf(from);
    const ready = status === 'ready' && selection ? selection : null;

    return (
        <section
            aria-label="Paths on the map"
            data-testid="paths-bar"
            className="pointer-events-auto w-[34rem] max-w-full flex flex-col gap-1.5 rounded-xl border border-cyan-400/25 bg-gray-900/80 backdrop-blur-sm p-2"
        >
            <div className="flex items-start gap-2">
                <h2 className="flex-1 min-w-0 self-center text-sm font-bold text-white leading-snug break-words" data-testid="paths-title">
                    {PATHS_TEXT.barTitle(title)}
                </h2>
                {trail.length > 1 && (
                    <button type="button" onClick={world.backPaths} className={`${PLAIN} shrink-0`} data-testid="paths-back">
                        ← {PATHS_TEXT.back}
                    </button>
                )}
                <button type="button" onClick={() => world.exitPaths()} aria-label="Exit paths" className={`${PLAIN} shrink-0`} data-testid="paths-exit">
                    {PATHS_TEXT.exit}
                </button>
            </div>

            {status === 'loading' && <p className="text-[11px] text-gray-400" role="status">{PATHS_TEXT.loading}</p>}
            {status === 'empty' && <p className="text-[11px] text-gray-400" role="status">{PATHS_TEXT.noLinks}</p>}
            {status === 'error' && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-rose-200" role="status">
                    {PATHS_TEXT.failed}
                    <button type="button" onClick={world.retryPaths} className={PLAIN}>{PATHS_TEXT.retry}</button>
                </div>
            )}

            {ready && (
                <div className="flex flex-wrap items-center gap-1.5" data-testid="paths-chips">
                    {ready.originHasLevel && STEPS.map((g) => {
                        const count = ready.counts[g];
                        const on = filters[g];
                        return (
                            <button
                                key={g}
                                type="button"
                                aria-pressed={on}
                                disabled={count === 0}
                                onClick={() => world.setPathsFilter(g, !on)}
                                data-testid={`paths-chip-${g}`}
                                className={`${BUTTON} disabled:opacity-50 ${on ? 'text-white' : 'text-gray-400 border-white/20 bg-transparent'}`}
                                style={on ? { backgroundColor: `${PATH_COLORS[g]}33`, borderColor: `${PATH_COLORS[g]}99` } : undefined}
                            >
                                <Dot color={PATH_COLORS[g]} />
                                {PATH_GROUP_LABEL[g]} ({count})
                            </button>
                        );
                    })}
                    {ready.total > TOP_COUNT && (
                        <button type="button" onClick={() => world.setPathsShowAll(!showAll)} className={PLAIN} data-testid="paths-show-all">
                            {showAll ? PATHS_TEXT.topFive : PATHS_TEXT.showAll(ready.total)}
                        </button>
                    )}
                </div>
            )}

            <div className="flex flex-col gap-0.5 text-[10px] leading-snug text-gray-400" data-testid="paths-notes">
                <p>{PATHS_TEXT.meaning}</p>
                {ready && ready.originHasLevel && ready.counts.none > 0 && <p>{PATHS_TEXT.noLevelNote}</p>}
                {ready && !ready.originHasLevel && <p>{PATHS_TEXT.originNoLevel}</p>}
                {ready && ready.notOnMap > 0 && <p>{PATHS_TEXT.notOnMap(ready.notOnMap)}</p>}
            </div>

            <p className="sr-only" aria-live="polite">
                {ready ? `Paths from ${title}: ${ready.shown.length} similar jobs shown.` : ''}
            </p>
        </section>
    );
};

type Card = NonNullable<ReturnType<typeof useWorldStore.getState>['pathsCard']>;

const zoneName = (zone: number) => JOB_ZONE_NAMES[String(zone)]?.replace(/^Job Zone \w+: /, '') ?? '';

function stepLine(selection: PathsSelection, target: PathsTarget): string {
    const { originZone } = selection;
    if (target.group === 'none' || originZone == null || target.jobZone == null) return PATH_GROUP_LABEL.none;
    return `${PATH_GROUP_LABEL[target.group]}: Job Zone ${originZone} (${zoneName(originZone)}) → Job Zone ${target.jobZone} (${zoneName(target.jobZone)})`;
}

/**
 * The card on screen: the store's, or for CARD_LINGER_MS the unpinned one the
 * pointer just left (WorldMarkers marks that with pathsScreen.hoverOut; every
 * other close is at once).
 */
function useCardOnScreen(): Card | null {
    const card = useWorldStore((s) => s.pathsCard);
    const [held, setHeld] = useState<Card | null>(null);
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const stop = useWorldStore.subscribe((s, prev) => {
            if (s.pathsCard === prev.pathsCard) return;
            clearTimeout(timer);
            const lingers = !s.pathsCard && prev.pathsCard && !prev.pathsCard.pinned && pathsScreen.hoverOut;
            pathsScreen.hoverOut = false;
            setHeld(lingers ? prev.pathsCard : null);
            if (lingers) timer = setTimeout(() => setHeld(null), CARD_LINGER_MS);
        });
        return () => {
            clearTimeout(timer);
            stop();
        };
    }, []);
    return card ?? held;
}

export const PathsCard: React.FC = () => {
    const card = useCardOnScreen();
    const from = useWorldStore((s) => s.pathsFrom);
    const selection = useWorldStore((s) => s.pathsSelection);
    const jobs = useStore((s) => s.jobs);
    const phone = useIsMobile();
    const box = useRef<HTMLDivElement>(null);
    const first = useRef<HTMLButtonElement>(null);
    /** A press that began on this card. */
    const pressed = useRef(false);

    const target = card ? selection?.shown.find((t) => t.key === card.key) : undefined;
    const open = !!(card && target && selection && from);

    useLayoutEffect(() => {
        pressed.current = false;
    }, [card?.key]);

    // Desktop: beside the pointer, inside the window and above the year slider.
    useLayoutEffect(() => {
        const el = box.current;
        if (!el || !card || phone) return;
        const slider = document.querySelector('[data-tour="tour-slider"]')?.getBoundingClientRect();
        const bottom = (slider && slider.height > 0 ? slider.top : window.innerHeight) - EDGE;
        el.style.maxHeight = `${bottom - EDGE}px`;
        el.style.left = `${Math.max(EDGE, Math.min(card.x + 12, window.innerWidth - CARD_WIDTH - EDGE))}px`;
        el.style.top = `${Math.max(EDGE, Math.min(card.y + 12, bottom - el.offsetHeight))}px`;
    });

    // Opened from a label button: focus goes into the card, and back on close.
    const wasOpen = useRef(false);
    useEffect(() => {
        if (open && card?.pinned && pathsScreen.opener) first.current?.focus();
        else if (!open && wasOpen.current) {
            const opener = pathsScreen.opener;
            pathsScreen.opener = null;
            if (opener?.isConnected) opener.focus();
        }
        wasOpen.current = open;
    }, [open, card?.key, card?.pinned]);

    if (!card || !target || !selection || !from) return null;

    const world = useWorldStore.getState();
    const pay = payView(from, target.soc, target.title, selection.originTitle);
    const ai = aiView(aiExposureFor(target.soc, roleScaleFor(jobs)));
    const openJob = () => {
        const entry = getRoleEntries(jobs).find((e) => e.key === target.key);
        if (!entry) return;
        world.exitPaths({ restoreLevel: false });
        world.openRole(entry);
    };

    return (
        <div
            ref={box}
            role="dialog"
            aria-label={target.title}
            data-testid="paths-card"
            data-paths-card
            data-key={target.key}
            data-pinned={card.pinned}
            onPointerEnter={(e) => {
                if (!phone && e.pointerType !== 'touch' && !card.pinned) world.setPathsCard(card);
            }}
            onPointerLeave={(e) => {
                const now = useWorldStore.getState().pathsCard;
                if (phone || e.pointerType === 'touch' || !now || now.pinned) return;
                pathsScreen.hoverOut = true;
                world.setPathsCard(null);
            }}
            // The tap that opened the card can fire its click on the card itself, where the finger
            // was: only a press that began here (or a keyboard click) reaches a button.
            onPointerDownCapture={() => { pressed.current = true; }}
            onClickCapture={(e) => {
                if (e.detail !== 0 && !pressed.current) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}
            className={`pointer-events-auto fixed overflow-y-auto custom-scrollbar border-cyan-400/30 bg-gray-900/95 backdrop-blur-xl shadow-2xl shadow-black/50 text-gray-300 ${
                phone
                    ? 'left-0 right-0 bottom-0 max-h-[50vh] rounded-t-2xl border-t pt-3 pl-[calc(12px+var(--safe-left))] pr-[calc(12px+var(--safe-right))] pb-[calc(12px+var(--safe-bottom))]'
                    : 'w-[280px] rounded-xl border p-3'
            }`}
            style={{ zIndex: Z.sidebar }}
        >
            <div className="flex items-start gap-2">
                <h3 className="flex-1 min-w-0 text-sm font-semibold text-white leading-snug break-words" data-testid="paths-card-title">{target.title}</h3>
                <button
                    type="button"
                    onClick={() => world.setPathsCard(null)}
                    aria-label="Close"
                    className="order-last shrink-0 inline-flex items-center justify-center w-7 h-7 [@media(pointer:coarse)]:w-11 [@media(pointer:coarse)]:h-11 -mt-1 -mr-1 rounded-md text-gray-400 hover:text-white hover:bg-white/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                    <IconX size={14} aria-hidden="true" />
                </button>
            </div>
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug" data-testid="paths-card-step">
                <span className="mt-[2px] flex"><Dot color={target.color} /></span>
                <span>{stepLine(selection, target)}</span>
            </p>
            <p className="mt-1.5 text-[11px] leading-snug tabular-nums" title={pay.title} data-testid="paths-card-pay">
                {pay.change?.kind === 'change' ? `Pay: ${pay.exact} a year (median, BLS May 2025)` : `Pay: ${pay.exact}`}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] leading-snug tabular-nums" data-testid="paths-card-ai">
                <Dot color={ai.color} />
                {ai.band === 'not scored' ? 'AI Exposure: not scored' : `AI Exposure ${ai.percentText}`}
            </p>
            <div className={`mt-2.5 flex gap-1.5 ${phone ? 'flex-col' : ''}`}>
                <button
                    ref={first}
                    type="button"
                    onClick={() => world.hopPaths(target.soc, target.key)}
                    className={`${BUTTON} ${phone ? 'w-full min-h-[44px]' : 'flex-1'} border-cyan-400/40 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25`}
                >
                    {PATHS_FROM_HERE}
                </button>
                <button type="button" onClick={openJob} className={`${PLAIN} ${phone ? 'w-full min-h-[44px]' : 'flex-1'}`}>
                    {PATHS_TEXT.openJob}
                </button>
            </div>
        </div>
    );
};
