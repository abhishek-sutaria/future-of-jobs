/**
 * Paths mode's bar and card (docs/plans/map-paths.md). Loaded lazily through
 * PathsHosts, so careerPaths and careerPathsView stay out of the main bundle.
 * No Claude call: only "Open job" can lead to one, through the role panel.
 */

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../store';
import { useWorldStore } from '../../worldStore';
import { Z } from '../../config/layers';
import { useIsMobile, useIsShort } from '../../hooks/useIsMobile';
import { pinNumber } from '../../utils/mapPathsPins';
import { PATH_COLORS, PATH_GROUP_LABEL, PATHS_TEXT, TOP_COUNT, type PathsSelection, type PathsTarget, type StepGroup } from '../../utils/mapPaths';
import { aiExposureFor, JOB_ZONE_NAMES } from '../../utils/careerPaths';
import { aiView, payView, titleOf } from '../../utils/careerPathsView';
import { roleScaleFor } from '../../utils/allRoleScale';
import { getRoleEntries } from '../../utils/roles';
import { pathsScreen, setCardOpener } from '../world/pathsScreen';
import { IconInfo, IconX } from '../ui/Icons';
import { SegmentedControl, SegmentedControlItem } from '../kit/SegmentedControl';

/** The card's hop button. Here, not in PATHS_TEXT: see audit T72. */
export const PATHS_FROM_HERE = 'Paths from here';

const STEPS: readonly StepGroup[] = ['up', 'same', 'down'];
/** How long an unpinned card outlives the pointer, so the pointer can reach it. */
export const CARD_LINGER_MS = 250;
const CARD_WIDTH = 280;
/** Rows of the open jobs list a phone shows before it scrolls inside the box. */
export const PHONE_LIST_ROWS = 3;
const EDGE = 8;

const BUTTON = 'inline-flex items-center justify-center gap-1.5 px-3 min-h-8 [@media(pointer:coarse)]:min-h-[44px] rounded-lg border text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300';
const PLAIN = `${BUTTON} border-white/[0.12] bg-white/[0.04] text-gray-100 hover:bg-white/[0.1]`;

const Dot: React.FC<{ color: string }> = ({ color }) => (
    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
);

/** A sheet along the bottom of a phone screen, above the year slider and the safe area. */
const SHEET = 'pointer-events-auto fixed left-0 right-0 bottom-0 overflow-y-auto overscroll-contain custom-scrollbar rounded-t-2xl border-t border-cyan-400/30 bg-gray-900/95 backdrop-blur-xl shadow-2xl shadow-black/50 text-gray-300 pl-[calc(12px+var(--safe-left))] pr-[calc(12px+var(--safe-right))]';
const CLOSE = 'shrink-0 inline-flex items-center justify-center w-7 h-7 [@media(pointer:coarse)]:w-11 [@media(pointer:coarse)]:h-11 rounded-md text-gray-400 hover:text-white hover:bg-white/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300';

/**
 * A sheet stops under the paths bar, so it never hides it, and never takes more
 * than half the screen. On a short screen (a phone on its side) there is no room
 * under the box: the sheet stands beside it instead, up to 70% of the height,
 * and scrolls inside itself, so its buttons are always reachable.
 */
function fitSheet(el: HTMLElement, short = false): void {
    const bar = document.querySelector('[data-testid="paths-bar"]')?.getBoundingClientRect();
    if (short) {
        const beside = bar && bar.height > 0 && bar.right < window.innerWidth * 0.55 ? Math.ceil(bar.right) + 8 : 0;
        el.style.left = beside ? `${beside}px` : '';
        el.style.maxHeight = `${Math.floor(window.innerHeight * 0.7)}px`;
        return;
    }
    el.style.left = '';
    const under = bar && bar.height > 0 ? window.innerHeight - bar.bottom - 4 : Infinity;
    el.style.maxHeight = `${Math.min(window.innerHeight / 2, under)}px`;
}

/**
 * The bar's notes on a short screen, behind its "i" button: the bar has no
 * height to spare there. The close button is also what Esc presses (WorldBar).
 */
const NotesSheet: React.FC<{ onClose: () => void; children: React.ReactNode }> = ({ onClose, children }) => {
    const box = useRef<HTMLDivElement>(null);
    const close = useRef<HTMLButtonElement>(null);
    const short = useIsShort();
    useLayoutEffect(() => {
        if (box.current) fitSheet(box.current, short);
    });
    useEffect(() => {
        close.current?.focus();
        const outside = (e: PointerEvent) => {
            if (!(e.target as Element | null)?.closest?.('[data-paths-notes-sheet], [data-paths-notes-open]')) onClose();
        };
        document.addEventListener('pointerdown', outside, true);
        return () => document.removeEventListener('pointerdown', outside, true);
    }, [onClose]);
    return createPortal(
        <div ref={box} role="dialog" aria-label="About these lines" data-testid="paths-notes-sheet" data-paths-notes-sheet className={`${SHEET} pt-2 pb-[calc(8px+var(--safe-bottom))]`} style={{ zIndex: Z.sidebar }}>
            <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0 self-center flex flex-col gap-1 text-xs leading-snug">{children}</div>
                <button ref={close} type="button" onClick={onClose} aria-label="Close" data-paths-notes-close className={CLOSE}>
                    <IconX size={14} aria-hidden="true" />
                </button>
            </div>
        </div>,
        document.body,
    );
};

/** What a row says after the title: the line's step, as the card and the chips word it. */
const rowStep = (target: PathsTarget): string => PATH_GROUP_LABEL[target.group];

/** The pin number in its colour, the same circle as on the map (a dashed outline when the level is not available). */
const PinNumber: React.FC<{ n: number; target: PathsTarget }> = ({ n, target }) => (
    <span
        className="shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold leading-none text-white box-border"
        style={{
            backgroundColor: target.color,
            border: `1px ${target.group === 'none' ? 'dashed' : 'solid'} rgba(15,23,42,0.9)`,
            textShadow: '0 0 2px rgba(0,0,0,0.65)',
        }}
        aria-hidden="true"
    >
        {n}
    </span>
);

/**
 * One row per shown target, in the pins' order: its number, title and step.
 * Hover or focus lights the line and pin; a click opens the card at the pin.
 */
const PathsList = React.forwardRef<HTMLUListElement, { shown: readonly PathsTarget[] }>(({ shown }, ref) => {
    const hover = useWorldStore((s) => s.pathsHover);
    const cardKey = useWorldStore((s) => s.pathsCard?.key ?? null);
    const open = (target: PathsTarget, button: HTMLButtonElement) => {
        // At the pin on the map; a pin that is not drawn yet falls back to the row.
        const pin = [...document.querySelectorAll<HTMLElement>('[data-path-pin]')].find((el) => el.dataset.pathPin === target.key);
        const at = (pin ?? button).getBoundingClientRect();
        setCardOpener(button);
        useWorldStore.getState().setPathsCard({ key: target.key, soc: target.soc, x: at.left + at.width / 2, y: at.top + at.height / 2, pinned: true });
    };
    return (
        <ul ref={ref} className="flex flex-col gap-0.5 overflow-y-auto custom-scrollbar -mr-1 pr-1" data-testid="paths-list" aria-label="Similar jobs shown on the map">
            {shown.map((target, i) => {
                const lit = hover === target.key || cardKey === target.key;
                return (
                    <li key={target.key}>
                        <button
                            type="button"
                            data-testid="paths-row"
                            data-key={target.key}
                            data-lit={lit}
                            onClick={(e) => open(target, e.currentTarget)}
                            onMouseEnter={() => useWorldStore.getState().setPathsHover(target.key)}
                            onMouseLeave={() => useWorldStore.getState().setPathsHover(null)}
                            onFocus={() => useWorldStore.getState().setPathsHover(target.key)}
                            onBlur={() => useWorldStore.getState().setPathsHover(null)}
                            className={`w-full flex items-start gap-2 px-1.5 py-1 min-h-8 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:items-center rounded-md text-left text-[11px] leading-snug text-gray-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${lit ? 'bg-white/[0.14]' : 'hover:bg-white/[0.08]'}`}
                        >
                            <span className="mt-px"><PinNumber n={pinNumber(i)} target={target} /></span>
                            <span className="min-w-0 break-words">
                                {target.title}<span className="text-gray-400"> · {rowStep(target)}</span>
                            </span>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
});
PathsList.displayName = 'PathsList';

export const PathsBar: React.FC = () => {
    const from = useWorldStore((s) => s.pathsFrom);
    const trail = useWorldStore((s) => s.pathsTrail);
    const status = useWorldStore((s) => s.pathsStatus);
    const selection = useWorldStore((s) => s.pathsSelection);
    const filters = useWorldStore((s) => s.pathsFilters);
    const showAll = useWorldStore((s) => s.pathsShowAll);
    const jobs = useStore((s) => s.jobs);
    // A short screen (a phone on its side): tighter, with the notes behind "i".
    const short = useIsShort();
    const [notesOpen, setNotesOpen] = useState(false);
    // The list of jobs: always open on a desktop, behind a "Jobs (N)" button on a phone.
    const narrow = useIsMobile();
    const phone = narrow || short;
    const phoneRef = useRef(phone);
    phoneRef.current = phone;
    const [listOpen, setListOpen] = useState(false);
    const bar = useRef<HTMLElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const info = useRef<HTMLButtonElement>(null);
    // The list scrolls inside the box, which never reaches the year slider.
    const fitList = useCallback(() => {
        const box = bar.current;
        const ul = list.current;
        if (!box || !ul) return;
        const slider = document.querySelector('[data-tour="tour-slider"]')?.getBoundingClientRect();
        const bottom = slider && slider.height > 0 ? slider.top : window.innerHeight;
        const room = bottom - box.getBoundingClientRect().top - 12;
        let cap = Math.max(72, Math.floor(room - (box.offsetHeight - ul.offsetHeight)));
        // A phone's open list shows PHONE_LIST_ROWS rows at most and scrolls inside, so the
        // map, the pins and the lines stay visible below the box.
        if (phoneRef.current) {
            const rows = [...ul.children].slice(0, PHONE_LIST_ROWS);
            const last = rows[rows.length - 1] as HTMLElement | undefined;
            if (last && rows.length === PHONE_LIST_ROWS) cap = Math.min(cap, last.offsetTop + last.offsetHeight - (rows[0] as HTMLElement).offsetTop);
        }
        ul.style.maxHeight = `${cap}px`;
    }, []);
    useLayoutEffect(fitList);
    useEffect(() => {
        window.addEventListener('resize', fitList);
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fitList) : null;
        for (const el of [document.querySelector('header'), document.querySelector('[data-tour="tour-slider"]'), bar.current]) if (el) observer?.observe(el);
        return () => {
            window.removeEventListener('resize', fitList);
            observer?.disconnect();
        };
    }, [fitList]);
    const closeNotes = useCallback(() => {
        setNotesOpen(false);
        if (document.activeElement?.closest('[data-paths-notes-sheet]')) info.current?.focus();
    }, []);
    // A card takes the sheet's place.
    useEffect(() => useWorldStore.subscribe((s, prev) => {
        if (s.pathsCard && s.pathsCard !== prev.pathsCard) setNotesOpen(false);
    }), []);
    if (!from) return null;

    const world = useWorldStore.getState();
    // While the links load there is no selection yet: the origin's own title.
    const key = trail[trail.length - 1]?.key;
    const title = selection?.originTitle ?? getRoleEntries(jobs).find((e) => e.key === key)?.title ?? titleOf(from);
    const ready = status === 'ready' && selection ? selection : null;
    const chip = short ? `${BUTTON} !px-2` : BUTTON;
    const notes = (
        <>
            <p>{PATHS_TEXT.meaning}</p>
            {ready && ready.originHasLevel && ready.counts.none > 0 && <p>{PATHS_TEXT.noLevelNote}</p>}
            {ready && !ready.originHasLevel && <p>{PATHS_TEXT.originNoLevel}</p>}
            {ready && ready.notOnMap > 0 && <p>{PATHS_TEXT.notOnMap(ready.notOnMap)}</p>}
        </>
    );

    return (
        <section
            aria-label="Paths on the map"
            ref={bar}
            data-testid="paths-bar"
            // A desktop's box has one fixed width, pinned under the header; a phone's takes the width it has.
            className={`pointer-events-auto w-full md:w-[340px] max-w-full flex flex-col gap-1.5 rounded-xl border border-cyan-400/25 bg-gray-900/80 backdrop-blur-sm ${short ? 'p-1.5' : 'p-2'}`}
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
                {short && (
                    <button
                        ref={info}
                        type="button"
                        onClick={() => {
                            if (!notesOpen) world.setPathsCard(null);
                            setNotesOpen(!notesOpen);
                        }}
                        aria-label="About these lines"
                        aria-expanded={notesOpen}
                        className={`${PLAIN} shrink-0 min-w-8 [@media(pointer:coarse)]:min-w-[44px]`}
                        data-testid="paths-info"
                        data-paths-notes-open
                    >
                        <IconInfo size={14} aria-hidden="true" />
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
                    {ready.originHasLevel && (
                        // BoardUI Segmented Control (kit), three independent toggles as before: each step on or off.
                        <SegmentedControl
                            selectionMode="multiple"
                            variant="plain"
                            className="bg-segmented-control-background p-0.5 rounded-full flex-wrap"
                            selectedKeys={new Set(STEPS.filter((g) => filters[g] && ready.counts[g] > 0))}
                            onSelectionChange={(keys) => {
                                for (const g of STEPS) {
                                    if (ready.counts[g] === 0) continue;
                                    const on = keys.has(g);
                                    if (on !== filters[g]) world.setPathsFilter(g, on);
                                }
                            }}
                        >
                            {STEPS.map((g) => {
                                const count = ready.counts[g];
                                // A step with no jobs is not a filter: no fill, dashed, quiet, nothing to press.
                                const empty = count === 0;
                                const on = filters[g] && !empty;
                                return (
                                    <SegmentedControlItem
                                        key={g}
                                        id={g}
                                        isDisabled={empty}
                                        data-testid={`paths-chip-${g}`}
                                        className={`${chip} !rounded-full ${empty
                                            ? '!cursor-default !opacity-60 border-dashed border-white/15 bg-transparent text-gray-400'
                                            : on ? 'text-white' : 'text-gray-400 border-transparent bg-transparent'}`}
                                        style={on ? { backgroundColor: `${PATH_COLORS[g]}33`, borderColor: `${PATH_COLORS[g]}99` } : undefined}
                                    >
                                        <span className="flex"><Dot color={PATH_COLORS[g]} /></span>
                                        {PATH_GROUP_LABEL[g]} ({count})
                                    </SegmentedControlItem>
                                );
                            })}
                        </SegmentedControl>
                    )}
                    {phone && ready.shown.length > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                if (listOpen) world.setPathsHover(null);
                                setListOpen(!listOpen);
                            }}
                            aria-expanded={listOpen}
                            aria-controls="paths-list-box"
                            className={`${PLAIN}${short ? ' !px-2' : ''}`}
                            data-testid="paths-jobs-toggle"
                        >
                            Jobs ({ready.shown.length})
                        </button>
                    )}
                    {ready.total > TOP_COUNT && (
                        <button type="button" onClick={() => world.setPathsShowAll(!showAll)} className={`${PLAIN}${short ? ' !px-2' : ''}`} data-testid="paths-show-all">
                            {showAll ? PATHS_TEXT.topFive : PATHS_TEXT.showAll(ready.total)}
                        </button>
                    )}
                </div>
            )}

            {ready && ready.shown.length > 0 && (!phone || listOpen) && (
                <div id="paths-list-box" className="flex flex-col" data-testid="paths-list-box">
                    <PathsList ref={list} shown={ready.shown} />
                </div>
            )}

            {short ? notesOpen && <NotesSheet onClose={closeNotes}>{notes}</NotesSheet> : (
                <div className="flex flex-col gap-0.5 text-[11px] leading-snug text-gray-400" data-testid="paths-notes">{notes}</div>
            )}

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
    const narrow = useIsMobile();
    const short = useIsShort();
    // A phone, upright or on its side: the card is a bottom sheet.
    const phone = narrow || short;
    const box = useRef<HTMLDivElement>(null);
    const first = useRef<HTMLButtonElement>(null);
    /** A press that began on this card. */
    const pressed = useRef(false);

    const target = card ? selection?.shown.find((t) => t.key === card.key) : undefined;
    const open = !!(card && target && selection && from);

    useLayoutEffect(() => {
        pressed.current = false;
    }, [card?.key]);

    // A sheet stops under the bar. Desktop: beside the pointer, inside the window and above the year slider.
    useLayoutEffect(() => {
        const el = box.current;
        if (!el || !card) return;
        if (phone) {
            el.style.top = '';
            fitSheet(el, short);
            return;
        }
        const slider = document.querySelector('[data-tour="tour-slider"]')?.getBoundingClientRect();
        const bottom = (slider && slider.height > 0 ? slider.top : window.innerHeight) - EDGE;
        el.style.maxHeight = `${bottom - EDGE}px`;
        el.style.left = `${Math.max(EDGE, Math.min(card.x + 12, window.innerWidth - CARD_WIDTH - EDGE))}px`;
        el.style.top = `${Math.max(EDGE, Math.min(card.y + 12, bottom - el.offsetHeight))}px`;
    });

    // Opened from a list row: focus goes into the card, and back on close.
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

    const close = (place: string) => (
        <button type="button" onClick={() => world.setPathsCard(null)} aria-label="Close" className={`${CLOSE} ${place}`}>
            <IconX size={14} aria-hidden="true" />
        </button>
    );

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
            className={phone
                ? `${SHEET} ${short ? 'pt-2 pb-[calc(8px+var(--safe-bottom))] flex items-start gap-3' : 'pt-3 pb-[calc(12px+var(--safe-bottom))]'}`
                : 'pointer-events-auto fixed overflow-y-auto custom-scrollbar w-[280px] rounded-xl border border-cyan-400/30 bg-gray-900/95 backdrop-blur-xl shadow-2xl shadow-black/50 text-gray-300 p-3'}
            style={{ zIndex: Z.sidebar }}
        >
            <div className={short ? 'flex-1 min-w-0 self-center' : undefined}>
                <div className="flex items-start gap-2">
                    <h3 className="flex-1 min-w-0 text-sm font-semibold text-white leading-snug break-words" data-testid="paths-card-title">{target.title}</h3>
                    {!short && close('order-last -mt-1 -mr-1')}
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
            </div>
            <div className={short ? 'w-44 shrink-0 flex flex-col gap-1.5' : `mt-2.5 flex gap-1.5 ${phone ? 'flex-col' : ''}`}>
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
            {short && close('')}
        </div>
    );
};
